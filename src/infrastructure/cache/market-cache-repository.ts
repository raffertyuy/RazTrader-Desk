import type {
  MarketCacheFailureWrite,
  MarketCacheRecord,
  MarketCacheRepository as MarketCacheRepositoryPort,
  MarketCacheSuccessWrite,
  MarketDataCacheKey,
} from "../../application/ports/cache";
import type { ProviderFailure, ProviderFailureCode } from "../../domain/market-data/types";
import type { DatabaseClient } from "../db/client";
import { DatabaseRepository } from "../repositories/database-repository";

interface CacheDatabaseRow {
  readonly cache_key: string;
  readonly provider: MarketDataCacheKey["provider"];
  readonly data_kind: MarketDataCacheKey["kind"];
  readonly provider_symbol: string;
  readonly request_signature: string;
  readonly schema_version: number;
  readonly asset_id: string | null;
  readonly payload_json: string | null;
  readonly source_at_ms: number | null;
  readonly fetched_at_ms: number | null;
  readonly last_success_at_ms: number | null;
  readonly fresh_until_ms: number | null;
  readonly last_attempt_at_ms: number | null;
  readonly stale_since_ms: number | null;
  readonly failure_count: number;
  readonly next_retry_at_ms: number | null;
  readonly last_error_code: string | null;
  readonly last_error_message: string | null;
  readonly updated_at_ms: number;
}

const RETRYABLE_FAILURES = new Set<ProviderFailureCode>([
  "RATE_LIMITED",
  "TIMEOUT",
  "NETWORK",
  "UPSTREAM_UNAVAILABLE",
]);

const SELECT_CACHE = `
  SELECT cache_key, provider, data_kind, provider_symbol, request_signature, schema_version,
         asset_id, payload_json, source_at_ms, fetched_at_ms, last_success_at_ms,
         fresh_until_ms, last_attempt_at_ms, stale_since_ms, failure_count, next_retry_at_ms,
         last_error_code, last_error_message, updated_at_ms
  FROM market_cache_entries`;

function assertTimestamp(value: number | null, field: string): void {
  if (value !== null && (!Number.isSafeInteger(value) || value < 0)) {
    throw new TypeError(`${field} must be a non-negative epoch millisecond integer`);
  }
}

function serializePayload(payload: unknown): string {
  const serialized = JSON.stringify(payload);
  if (serialized === undefined) {
    throw new TypeError("Normalized cache payload must be JSON serializable");
  }
  return serialized;
}

function reconstructFailure(row: CacheDatabaseRow): ProviderFailure | null {
  if (
    row.last_error_code === null ||
    row.last_error_message === null ||
    row.last_attempt_at_ms === null
  ) {
    return null;
  }
  const code = row.last_error_code as ProviderFailureCode;
  return {
    provider: row.provider,
    code,
    retryable: RETRYABLE_FAILURES.has(code),
    retryAfterSeconds: null,
    safeMessage: row.last_error_message,
    occurredAt: new Date(row.last_attempt_at_ms).toISOString(),
  };
}

function mapCacheRow(row: CacheDatabaseRow): MarketCacheRecord {
  return {
    key: {
      cacheKey: row.cache_key,
      provider: row.provider,
      kind: row.data_kind,
      canonicalSymbol: row.provider_symbol,
      requestSignature: row.request_signature,
      schemaVersion: row.schema_version,
    },
    assetId: row.asset_id,
    payload: row.payload_json === null ? null : (JSON.parse(row.payload_json) as unknown),
    sourceAtMs: row.source_at_ms,
    fetchedAtMs: row.fetched_at_ms,
    lastSuccessAtMs: row.last_success_at_ms,
    freshUntilMs: row.fresh_until_ms,
    lastAttemptAtMs: row.last_attempt_at_ms,
    staleSinceMs: row.stale_since_ms,
    failureCount: row.failure_count,
    nextRetryAtMs: row.next_retry_at_ms,
    lastFailure: reconstructFailure(row),
    updatedAtMs: row.updated_at_ms,
  };
}

export class MarketCacheRepository extends DatabaseRepository implements MarketCacheRepositoryPort {
  constructor(client: DatabaseClient) {
    super(client);
  }

  async get(key: MarketDataCacheKey): Promise<MarketCacheRecord | null> {
    return this.getSync(key);
  }

  async putSuccess(write: MarketCacheSuccessWrite): Promise<MarketCacheRecord> {
    assertTimestamp(write.sourceAtMs ?? null, "sourceAtMs");
    assertTimestamp(write.fetchedAtMs, "fetchedAtMs");
    assertTimestamp(write.freshUntilMs, "freshUntilMs");
    if (write.freshUntilMs < write.fetchedAtMs) {
      throw new TypeError("freshUntilMs must not precede fetchedAtMs");
    }
    const payloadJson = serializePayload(write.payload);

    return this.immediate(() => {
      const existing = this.getSync(write.key);
      const assetId = write.assetId === undefined ? (existing?.assetId ?? null) : write.assetId;
      this.client.sqlite
        .prepare(
          `INSERT INTO market_cache_entries (
            cache_key, provider, data_kind, provider_symbol, request_signature, schema_version,
            asset_id, payload_json, source_at_ms, fetched_at_ms, last_success_at_ms,
            fresh_until_ms, last_attempt_at_ms, stale_since_ms, failure_count, next_retry_at_ms,
            last_error_code, last_error_message, updated_at_ms
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, NULL, NULL, NULL, ?)
          ON CONFLICT(cache_key) DO UPDATE SET
            asset_id = excluded.asset_id,
            payload_json = excluded.payload_json,
            source_at_ms = excluded.source_at_ms,
            fetched_at_ms = excluded.fetched_at_ms,
            last_success_at_ms = excluded.last_success_at_ms,
            fresh_until_ms = excluded.fresh_until_ms,
            last_attempt_at_ms = excluded.last_attempt_at_ms,
            stale_since_ms = NULL,
            failure_count = 0,
            next_retry_at_ms = NULL,
            last_error_code = NULL,
            last_error_message = NULL,
            updated_at_ms = excluded.updated_at_ms`,
        )
        .run(
          write.key.cacheKey,
          write.key.provider,
          write.key.kind,
          write.key.canonicalSymbol,
          write.key.requestSignature,
          write.key.schemaVersion,
          assetId,
          payloadJson,
          write.sourceAtMs ?? null,
          write.fetchedAtMs,
          write.fetchedAtMs,
          write.freshUntilMs,
          write.fetchedAtMs,
          write.fetchedAtMs,
        );
      return this.getSync(write.key)!;
    });
  }

  async putFailure(write: MarketCacheFailureWrite): Promise<MarketCacheRecord> {
    assertTimestamp(write.attemptedAtMs, "attemptedAtMs");
    assertTimestamp(write.nextRetryAtMs, "nextRetryAtMs");
    if (write.failure.provider !== write.key.provider) {
      throw new TypeError("Provider failure must match the cache key provider");
    }

    return this.immediate(() => {
      const existing = this.getSync(write.key);
      if (existing === null) {
        this.client.sqlite
          .prepare(
            `INSERT INTO market_cache_entries (
              cache_key, provider, data_kind, provider_symbol, request_signature, schema_version,
              asset_id, payload_json, source_at_ms, fetched_at_ms, last_success_at_ms,
              fresh_until_ms, last_attempt_at_ms, stale_since_ms, failure_count, next_retry_at_ms,
              last_error_code, last_error_message, updated_at_ms
            ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, ?, ?, 1, ?, ?, ?, ?)`,
          )
          .run(
            write.key.cacheKey,
            write.key.provider,
            write.key.kind,
            write.key.canonicalSymbol,
            write.key.requestSignature,
            write.key.schemaVersion,
            write.attemptedAtMs,
            write.attemptedAtMs,
            write.nextRetryAtMs,
            write.failure.code,
            write.failure.safeMessage,
            write.attemptedAtMs,
          );
      } else {
        const staleSinceMs =
          existing.staleSinceMs ??
          (existing.freshUntilMs === null || write.attemptedAtMs >= existing.freshUntilMs
            ? write.attemptedAtMs
            : null);
        this.client.sqlite
          .prepare(
            `UPDATE market_cache_entries SET
               last_attempt_at_ms = ?, stale_since_ms = ?, failure_count = failure_count + 1,
               next_retry_at_ms = ?, last_error_code = ?, last_error_message = ?, updated_at_ms = ?
             WHERE cache_key = ?`,
          )
          .run(
            write.attemptedAtMs,
            staleSinceMs,
            write.nextRetryAtMs,
            write.failure.code,
            write.failure.safeMessage,
            write.attemptedAtMs,
            write.key.cacheKey,
          );
      }
      return this.getSync(write.key)!;
    });
  }

  async delete(key: MarketDataCacheKey): Promise<void> {
    this.immediate(() => {
      this.client.sqlite
        .prepare("DELETE FROM market_cache_entries WHERE cache_key = ?")
        .run(key.cacheKey);
    });
  }

  async prune(beforeMs: number): Promise<number> {
    assertTimestamp(beforeMs, "beforeMs");
    return this.immediate(
      () =>
        this.client.sqlite
          .prepare("DELETE FROM market_cache_entries WHERE updated_at_ms < ?")
          .run(beforeMs).changes,
    );
  }

  private getSync(key: MarketDataCacheKey): MarketCacheRecord | null {
    const row = this.client.sqlite
      .prepare(`${SELECT_CACHE} WHERE cache_key = ?`)
      .get(key.cacheKey) as CacheDatabaseRow | undefined;
    return row === undefined ? null : mapCacheRow(row);
  }
}
