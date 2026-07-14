import { afterEach, describe, expect, it } from "vitest";

import { createDatabaseClient } from "../../../src/infrastructure/db/client";
import {
  IdempotencyConflictError,
  IdempotencyInProgressError,
  IdempotencyRepository,
  IdempotencyResponseTooLargeError,
} from "../../../src/infrastructure/repositories/idempotency-repository";
import {
  createTestDatabase,
  insertValidAsset,
  migrationsFolder,
  type TestDatabase,
} from "./test-database";

describe("durable idempotency", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  it("commits the domain mutation and replay response atomically", () => {
    database = createTestDatabase();
    const repository = new IdempotencyRepository(database.client);
    let calls = 0;

    const execute = () =>
      repository.execute(
        {
          scope: "assets:create",
          key: "opaque-client-key-1234",
          canonicalRequest: '{"symbol":"MSFT"}',
          nowMs: 1_700_000_000_000,
        },
        () => {
          calls += 1;
          insertValidAsset(database!.client);
          return { statusCode: 201, response: { assetId: "11111111-1111-4111-8111-111111111111" } };
        },
      );

    expect(execute()).toMatchObject({ replayed: false, statusCode: 201 });
    expect(execute()).toMatchObject({ replayed: true, statusCode: 201 });
    expect(calls).toBe(1);
    expect(database.client.sqlite.prepare("SELECT COUNT(*) AS count FROM assets").get()).toEqual({
      count: 1,
    });

    const stored = database.client.sqlite
      .prepare("SELECT key_hash, request_hash, state, response_json FROM idempotency_records")
      .get() as Record<string, unknown>;
    expect(stored.key_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored.request_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(stored)).not.toContain("opaque-client-key-1234");
    expect(stored.state).toBe("COMPLETED");
  });

  it("replays after a process restart", () => {
    database = createTestDatabase();
    const first = new IdempotencyRepository(database.client);
    first.execute(
      {
        scope: "ledger:create",
        key: "restart-key-123456",
        canonicalRequest: '{"quantity":"1"}',
        nowMs: 1_700_000_000_000,
      },
      () => ({ statusCode: 201, response: { eventId: "event-1" } }),
    );
    database.client.close();

    const reopened = createDatabaseClient({
      filePath: database.filePath,
      migrationsFolder,
      migrate: true,
    });
    try {
      const replay = new IdempotencyRepository(reopened).execute(
        {
          scope: "ledger:create",
          key: "restart-key-123456",
          canonicalRequest: '{"quantity":"1"}',
          nowMs: 1_700_000_000_001,
        },
        () => {
          throw new Error("must not rerun");
        },
      );
      expect(replay).toEqual({ replayed: true, statusCode: 201, response: { eventId: "event-1" } });
    } finally {
      reopened.close();
    }
  });

  it("rejects hash conflicts and non-expired pending records", () => {
    database = createTestDatabase();
    const repository = new IdempotencyRepository(database.client);
    repository.execute(
      {
        scope: "ledger:create",
        key: "conflict-key-1234",
        canonicalRequest: '{"quantity":"1"}',
        nowMs: 1_700_000_000_000,
      },
      () => ({ statusCode: 201, response: { ok: true } }),
    );

    expect(() =>
      repository.execute(
        {
          scope: "ledger:create",
          key: "conflict-key-1234",
          canonicalRequest: '{"quantity":"2"}',
          nowMs: 1_700_000_000_001,
        },
        () => ({ statusCode: 201, response: { ok: false } }),
      ),
    ).toThrow(IdempotencyConflictError);

    const pendingKey = repository.hashKey("pending-key-1234");
    database.client.sqlite
      .prepare(
        "INSERT INTO idempotency_records (scope, key_hash, request_hash, state, status_code, response_json, created_at_ms, expires_at_ms) VALUES (?, ?, ?, 'PENDING', NULL, NULL, ?, ?)",
      )
      .run(
        "ledger:create",
        pendingKey,
        repository.hashRequest("{}"),
        1_700_000_000_000,
        1_700_000_010_000,
      );
    expect(() =>
      repository.execute(
        {
          scope: "ledger:create",
          key: "pending-key-1234",
          canonicalRequest: "{}",
          nowMs: 1_700_000_000_001,
        },
        () => ({ statusCode: 201, response: {} }),
      ),
    ).toThrow(IdempotencyInProgressError);
  });

  it("rolls back pending replay state and domain writes when the operation fails", () => {
    database = createTestDatabase();
    const repository = new IdempotencyRepository(database.client);

    expect(() =>
      repository.execute(
        {
          scope: "assets:create",
          key: "failing-key-1234",
          canonicalRequest: '{"symbol":"MSFT"}',
          nowMs: 1_700_000_000_000,
        },
        () => {
          insertValidAsset(database!.client);
          throw new Error("domain failure");
        },
      ),
    ).toThrow("domain failure");
    expect(database.client.sqlite.prepare("SELECT COUNT(*) AS count FROM assets").get()).toEqual({
      count: 0,
    });
    expect(
      database.client.sqlite.prepare("SELECT COUNT(*) AS count FROM idempotency_records").get(),
    ).toEqual({ count: 0 });
  });

  it("prunes expired records and permits the key to be claimed again", () => {
    database = createTestDatabase();
    const repository = new IdempotencyRepository(database.client);
    repository.execute(
      {
        scope: "ledger:create",
        key: "expiring-key-1234",
        canonicalRequest: "{}",
        nowMs: 1_700_000_000_000,
        ttlMs: 1,
      },
      () => ({ statusCode: 200, response: { generation: 1 } }),
    );

    expect(repository.pruneExpired(1_700_000_000_001)).toBe(1);
    expect(
      repository.execute(
        {
          scope: "ledger:create",
          key: "expiring-key-1234",
          canonicalRequest: "{}",
          nowMs: 1_700_000_000_002,
        },
        () => ({ statusCode: 200, response: { generation: 2 } }),
      ),
    ).toMatchObject({ replayed: false, response: { generation: 2 } });
  });

  it("rolls back a claim when the replay response exceeds the durable bound", () => {
    database = createTestDatabase();
    const repository = new IdempotencyRepository(database.client);

    expect(() =>
      repository.execute(
        {
          scope: "ledger:create",
          key: "oversized-key-1234",
          canonicalRequest: "{}",
          nowMs: 1_700_000_000_000,
        },
        () => ({ statusCode: 201, response: { payload: "x".repeat(262_144) } }),
      ),
    ).toThrow(IdempotencyResponseTooLargeError);
    expect(
      database.client.sqlite.prepare("SELECT COUNT(*) AS count FROM idempotency_records").get(),
    ).toEqual({ count: 0 });
  });

  it("durably replays a resolved async import-style operation after restart and rejects drift", async () => {
    database = createTestDatabase();
    const first = new IdempotencyRepository(database.client);
    let calls = 0;
    const request = {
      scope: "import:confirm",
      key: "async-import-key-0001",
      canonicalRequest:
        '{"contentSha256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","mode":"ADD_NEW_ONLY"}',
      nowMs: 1_700_000_000_000,
    };

    await expect(
      first.executeAsync(request, async () => {
        calls += 1;
        return {
          statusCode: 200,
          response: { importBatchId: "import-1", acceptedCount: 14, status: "SUCCEEDED" },
        };
      }),
    ).resolves.toMatchObject({ replayed: false, response: { acceptedCount: 14 } });
    database.client.close();

    const reopened = createDatabaseClient({
      filePath: database.filePath,
      migrationsFolder,
      migrate: true,
    });
    try {
      const repository = new IdempotencyRepository(reopened);
      await expect(
        repository.executeAsync({ ...request, nowMs: request.nowMs + 1 }, async () => {
          calls += 1;
          return { statusCode: 200, response: { importBatchId: "duplicate" } };
        }),
      ).resolves.toEqual({
        replayed: true,
        statusCode: 200,
        response: { importBatchId: "import-1", acceptedCount: 14, status: "SUCCEEDED" },
      });
      await expect(
        repository.executeAsync(
          {
            ...request,
            canonicalRequest:
              '{"contentSha256":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","mode":"ADD_NEW_ONLY"}',
            nowMs: request.nowMs + 2,
          },
          async () => ({ statusCode: 200, response: { importBatchId: "must-not-run" } }),
        ),
      ).rejects.toBeInstanceOf(IdempotencyConflictError);
      expect(calls).toBe(1);
    } finally {
      reopened.close();
    }
  });

  it("clears an async claim rejected before resolution so restore-style work can retry", async () => {
    database = createTestDatabase();
    const repository = new IdempotencyRepository(database.client);
    const request = {
      scope: "backup:restore:confirm",
      key: "async-restore-key-001",
      canonicalRequest: '{"restoreToken":"token","replaceExistingConfirmed":true}',
      nowMs: 1_700_000_000_000,
    };

    await expect(
      repository.executeAsync(request, async () => {
        throw new Error("restore rolled back");
      }),
    ).rejects.toThrow("restore rolled back");
    expect(
      database.client.sqlite.prepare("SELECT COUNT(*) AS count FROM idempotency_records").get(),
    ).toEqual({ count: 0 });

    await expect(
      repository.executeAsync({ ...request, nowMs: request.nowMs + 1 }, async () => ({
        statusCode: 200,
        response: { restoredAt: "2026-07-14T00:00:00.000Z" },
      })),
    ).resolves.toMatchObject({ replayed: false });
  });

  it("keeps a fail-closed pending claim when resolved async work cannot retain its response", async () => {
    database = createTestDatabase();
    const repository = new IdempotencyRepository(database.client);
    const request = {
      scope: "backup:restore:confirm",
      key: "async-oversize-key-01",
      canonicalRequest: '{"restoreToken":"token"}',
      nowMs: 1_700_000_000_000,
    };

    await expect(
      repository.executeAsync(request, async () => ({
        statusCode: 200,
        response: { payload: "x".repeat(262_144) },
      })),
    ).rejects.toBeInstanceOf(IdempotencyResponseTooLargeError);
    expect(database.client.sqlite.prepare("SELECT state FROM idempotency_records").get()).toEqual({
      state: "PENDING",
    });
    await expect(
      repository.executeAsync({ ...request, nowMs: request.nowMs + 1 }, async () => ({
        statusCode: 200,
        response: { restoredAt: "must-not-run" },
      })),
    ).rejects.toBeInstanceOf(IdempotencyInProgressError);
  });
});
