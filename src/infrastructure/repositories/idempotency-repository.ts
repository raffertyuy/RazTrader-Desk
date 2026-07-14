import { createHash } from "node:crypto";

import { DatabaseRepository, assertSynchronous } from "./database-repository";
import type { DatabaseClient } from "../db/client";

const MAX_TTL_MS = 24 * 60 * 60 * 1_000;
const MAX_RESPONSE_BYTES = 256 * 1_024;
const MAX_CANONICAL_REQUEST_BYTES = 1 * 1_024 * 1_024;
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{16,128}$/u;
const SCOPE_PATTERN = /^[A-Za-z0-9._:-]{1,100}$/u;

interface StoredIdempotencyRecord {
  readonly request_hash: string;
  readonly response_json: string | null;
  readonly state: "PENDING" | "COMPLETED";
  readonly status_code: number | null;
}

export interface IdempotencyExecutionRequest {
  readonly scope: string;
  readonly key: string;
  readonly canonicalRequest: string;
  readonly nowMs: number;
  readonly ttlMs?: number;
}

export interface IdempotencyOperationResult<TResponse> {
  readonly statusCode: number;
  readonly response: TResponse;
}

export interface IdempotencyExecutionResult<
  TResponse,
> extends IdempotencyOperationResult<TResponse> {
  readonly replayed: boolean;
}

export class IdempotencyConflictError extends Error {
  readonly code = "IDEMPOTENCY_KEY_REUSED";

  constructor() {
    super("The idempotency key was already used with a different request");
    this.name = "IdempotencyConflictError";
  }
}

export class IdempotencyInProgressError extends Error {
  readonly code = "IDEMPOTENCY_REQUEST_IN_PROGRESS";

  constructor() {
    super("A request with this idempotency key is already in progress");
    this.name = "IdempotencyInProgressError";
  }
}

export class IdempotencyResponseTooLargeError extends Error {
  readonly code = "IDEMPOTENCY_RESPONSE_TOO_LARGE";

  constructor() {
    super("The mutation response is too large to retain for replay");
    this.name = "IdempotencyResponseTooLargeError";
  }
}

function digest(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function validateExecutionRequest(request: IdempotencyExecutionRequest): number {
  if (!SCOPE_PATTERN.test(request.scope)) {
    throw new TypeError("Idempotency scope must be a bounded stable operation name");
  }
  if (!IDEMPOTENCY_KEY_PATTERN.test(request.key)) {
    throw new TypeError("Idempotency key must contain 16 to 128 safe opaque characters");
  }
  if (
    request.canonicalRequest.length === 0 ||
    Buffer.byteLength(request.canonicalRequest, "utf8") > MAX_CANONICAL_REQUEST_BYTES
  ) {
    throw new TypeError("Canonical idempotency request is empty or too large");
  }
  if (!Number.isSafeInteger(request.nowMs) || request.nowMs < 0) {
    throw new TypeError("Idempotency timestamp must be a non-negative epoch millisecond integer");
  }

  const ttlMs = request.ttlMs ?? MAX_TTL_MS;
  if (!Number.isSafeInteger(ttlMs) || ttlMs < 1 || ttlMs > MAX_TTL_MS) {
    throw new TypeError("Idempotency TTL must be between one millisecond and 24 hours");
  }
  if (!Number.isSafeInteger(request.nowMs + ttlMs)) {
    throw new TypeError("Idempotency expiry is outside the safe integer range");
  }
  return ttlMs;
}

function validateOperationResult<TResponse>(result: IdempotencyOperationResult<TResponse>): string {
  if (!Number.isInteger(result.statusCode) || result.statusCode < 200 || result.statusCode > 299) {
    throw new TypeError("Only successful mutation responses can be retained for idempotent replay");
  }

  const responseJson = JSON.stringify(result.response);
  if (responseJson === undefined) {
    throw new TypeError("Idempotent mutation responses must be JSON serializable");
  }
  if (Buffer.byteLength(responseJson, "utf8") > MAX_RESPONSE_BYTES) {
    throw new IdempotencyResponseTooLargeError();
  }
  return responseJson;
}

export class IdempotencyRepository extends DatabaseRepository {
  constructor(client: DatabaseClient) {
    super(client);
  }

  hashKey(key: string): string {
    return digest(key);
  }

  hashRequest(canonicalRequest: string): string {
    return digest(canonicalRequest);
  }

  pruneExpired(nowMs: number): number {
    if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
      throw new TypeError("Prune timestamp must be a non-negative epoch millisecond integer");
    }

    return this.immediate(
      () =>
        this.client.sqlite
          .prepare("DELETE FROM idempotency_records WHERE expires_at_ms <= ?")
          .run(nowMs).changes,
    );
  }

  execute<TResponse>(
    request: IdempotencyExecutionRequest,
    operation: () => IdempotencyOperationResult<TResponse>,
  ): IdempotencyExecutionResult<TResponse> {
    const ttlMs = validateExecutionRequest(request);
    const keyHash = this.hashKey(request.key);
    const requestHash = this.hashRequest(request.canonicalRequest);

    return this.immediate(() => {
      this.client.sqlite
        .prepare("DELETE FROM idempotency_records WHERE expires_at_ms <= ?")
        .run(request.nowMs);

      const stored = this.client.sqlite
        .prepare(
          `SELECT request_hash, state, status_code, response_json
           FROM idempotency_records
           WHERE scope = ? AND key_hash = ?`,
        )
        .get(request.scope, keyHash) as StoredIdempotencyRecord | undefined;

      if (stored !== undefined) {
        if (stored.request_hash !== requestHash) {
          throw new IdempotencyConflictError();
        }
        if (stored.state === "PENDING") {
          throw new IdempotencyInProgressError();
        }
        if (stored.status_code === null || stored.response_json === null) {
          throw new Error("Completed idempotency record is missing its replay response");
        }

        return {
          replayed: true,
          statusCode: stored.status_code,
          response: JSON.parse(stored.response_json) as TResponse,
        };
      }

      this.client.sqlite
        .prepare(
          `INSERT INTO idempotency_records (
             scope, key_hash, request_hash, state, status_code, response_json,
             created_at_ms, expires_at_ms
           ) VALUES (?, ?, ?, 'PENDING', NULL, NULL, ?, ?)`,
        )
        .run(request.scope, keyHash, requestHash, request.nowMs, request.nowMs + ttlMs);

      const result = assertSynchronous(operation());
      const responseJson = validateOperationResult(result);
      const update = this.client.sqlite
        .prepare(
          `UPDATE idempotency_records
           SET state = 'COMPLETED', status_code = ?, response_json = ?
           WHERE scope = ? AND key_hash = ? AND state = 'PENDING'`,
        )
        .run(result.statusCode, responseJson, request.scope, keyHash);

      if (update.changes !== 1) {
        throw new Error("Idempotency claim was lost before completion");
      }

      return {
        replayed: false,
        statusCode: result.statusCode,
        response: result.response,
      };
    });
  }

  async executeAsync<TResponse>(
    request: IdempotencyExecutionRequest,
    operation: () => Promise<IdempotencyOperationResult<TResponse>>,
  ): Promise<IdempotencyExecutionResult<TResponse>> {
    const ttlMs = validateExecutionRequest(request);
    const keyHash = this.hashKey(request.key);
    const requestHash = this.hashRequest(request.canonicalRequest);
    const replay = this.immediate(() => {
      this.client.sqlite
        .prepare("DELETE FROM idempotency_records WHERE expires_at_ms <= ?")
        .run(request.nowMs);
      const stored = this.client.sqlite
        .prepare(
          `SELECT request_hash, state, status_code, response_json
             FROM idempotency_records
            WHERE scope = ? AND key_hash = ?`,
        )
        .get(request.scope, keyHash) as StoredIdempotencyRecord | undefined;
      if (stored !== undefined) {
        if (stored.request_hash !== requestHash) throw new IdempotencyConflictError();
        if (stored.state === "PENDING") throw new IdempotencyInProgressError();
        if (stored.status_code === null || stored.response_json === null) {
          throw new Error("Completed idempotency record is missing its replay response");
        }
        return {
          replayed: true,
          statusCode: stored.status_code,
          response: JSON.parse(stored.response_json) as TResponse,
        };
      }
      this.client.sqlite
        .prepare(
          `INSERT INTO idempotency_records (
             scope, key_hash, request_hash, state, status_code, response_json,
             created_at_ms, expires_at_ms
           ) VALUES (?, ?, ?, 'PENDING', NULL, NULL, ?, ?)`,
        )
        .run(request.scope, keyHash, requestHash, request.nowMs, request.nowMs + ttlMs);
      return null;
    });
    if (replay !== null) return replay;

    let operationCompleted = false;
    try {
      const result = await operation();
      operationCompleted = true;
      const responseJson = validateOperationResult(result);
      this.immediate(() => {
        const update = this.client.sqlite
          .prepare(
            `UPDATE idempotency_records
                SET state = 'COMPLETED', status_code = ?, response_json = ?
              WHERE scope = ? AND key_hash = ? AND state = 'PENDING'`,
          )
          .run(result.statusCode, responseJson, request.scope, keyHash);
        if (update.changes !== 1) {
          throw new Error("Idempotency claim was lost before completion");
        }
      });
      return { ...result, replayed: false };
    } catch (error) {
      if (!operationCompleted) {
        this.immediate(() => {
          this.client.sqlite
            .prepare(
              "DELETE FROM idempotency_records WHERE scope = ? AND key_hash = ? AND state = 'PENDING'",
            )
            .run(request.scope, keyHash);
        });
      }
      throw error;
    }
  }
}
