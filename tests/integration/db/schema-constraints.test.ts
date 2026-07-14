import { afterEach, describe, expect, it } from "vitest";

import { createTestDatabase, insertValidAsset, type TestDatabase } from "./test-database";

describe("database schema constraints", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  it("enforces canonical asset identity, enums, currency, lengths, and timestamp order", () => {
    database = createTestDatabase();
    insertValidAsset(database.client);

    expect(() =>
      insertValidAsset(database!.client, {
        id: "22222222-2222-4222-8222-222222222222",
        display_symbol: "Microsoft",
      }),
    ).toThrow(/UNIQUE/i);
    expect(() =>
      insertValidAsset(database!.client, {
        id: "33333333-3333-4333-8333-333333333333",
        provider_symbol: "OTHER",
        asset_type: "CRYPTO",
      }),
    ).toThrow(/CHECK/i);
    expect(() =>
      insertValidAsset(database!.client, {
        id: "44444444-4444-4444-8444-444444444444",
        provider_symbol: "OTHER2",
        native_currency: "usd",
      }),
    ).toThrow(/CHECK/i);
    expect(() =>
      insertValidAsset(database!.client, {
        id: "55555555-5555-4555-8555-555555555555",
        provider_symbol: "OTHER3",
        updated_at_ms: 1,
      }),
    ).toThrow(/CHECK/i);
  });

  it("enforces watchlist uniqueness, non-negative order, and asset foreign keys", () => {
    database = createTestDatabase();
    insertValidAsset(database.client);
    const insert = database.client.sqlite.prepare(
      "INSERT INTO watchlist_memberships (id, asset_id, sort_order, created_at_ms) VALUES (?, ?, ?, ?)",
    );
    insert.run(
      "21111111-1111-4111-8111-111111111111",
      "11111111-1111-4111-8111-111111111111",
      0,
      1,
    );

    expect(() =>
      insert.run(
        "22222222-2222-4222-8222-222222222222",
        "11111111-1111-4111-8111-111111111111",
        1,
        1,
      ),
    ).toThrow(/UNIQUE/i);
    expect(() =>
      insert.run(
        "33333333-3333-4333-8333-333333333333",
        "99999999-9999-4999-8999-999999999999",
        2,
        1,
      ),
    ).toThrow(/FOREIGN KEY/i);
    expect(() =>
      database!.client.sqlite.prepare("UPDATE watchlist_memberships SET sort_order = -1").run(),
    ).toThrow(/CHECK/i);
  });

  it("rejects malformed decimal text and invalid event-specific values", () => {
    database = createTestDatabase();
    insertValidAsset(database.client);
    const insert = database.client.sqlite.prepare(
      `INSERT INTO ledger_events (
        id, asset_id, event_type, event_order, effective_at_ms, quantity_text,
        unit_price_text, currency, fees_text, notes_markdown, source,
        import_batch_id, created_at_ms, updated_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'MANUAL', NULL, ?, ?)`,
    );
    const base = ["11111111-1111-4111-8111-111111111111", 1_700_000_000_000] as const;

    expect(() =>
      insert.run(
        "21111111-1111-4111-8111-111111111111",
        base[0],
        "BUY",
        1,
        base[1],
        "1e3",
        "10",
        "USD",
        "0",
        base[1],
        base[1],
      ),
    ).toThrow(/CHECK/i);
    expect(() =>
      insert.run(
        "22222222-2222-4222-8222-222222222222",
        base[0],
        "SELL",
        2,
        base[1],
        "0.00",
        "10",
        "USD",
        "0",
        base[1],
        base[1],
      ),
    ).toThrow(/CHECK/i);
    expect(() =>
      insert.run(
        "23333333-3333-4333-8333-333333333333",
        base[0],
        "POSITION_SNAPSHOT",
        3,
        base[1],
        "1",
        "10",
        "USD",
        "0.01",
        base[1],
        base[1],
      ),
    ).toThrow(/CHECK/i);
    expect(() =>
      insert.run(
        "24444444-4444-4444-8444-444444444444",
        base[0],
        "POSITION_SNAPSHOT",
        4,
        base[1],
        "0",
        "10",
        "USD",
        "0",
        base[1],
        base[1],
      ),
    ).toThrow(/CHECK/i);
    expect(() =>
      insert.run(
        "25555555-5555-4555-8555-555555555555",
        base[0],
        "BUY",
        5,
        base[1],
        "1",
        "123456789012345678901234567890123456789",
        "USD",
        "0",
        base[1],
        base[1],
      ),
    ).toThrow(/CHECK/i);
  });

  it("enforces singleton preferences and configured refresh bounds", () => {
    database = createTestDatabase();
    expect(() =>
      database!.client.sqlite
        .prepare(
          "INSERT INTO user_preferences (id, base_currency, theme, timezone, selected_refresh_seconds, watchlist_refresh_seconds, updated_at_ms) VALUES (2, 'USD', 'DARK', 'UTC', 60, 300, 1)",
        )
        .run(),
    ).toThrow(/CHECK/i);
    expect(() =>
      database!.client.sqlite
        .prepare("UPDATE user_preferences SET selected_refresh_seconds = 59")
        .run(),
    ).toThrow(/CHECK/i);
  });

  it("enforces import counts and idempotency state, hashes, response size, and 24-hour expiry", () => {
    database = createTestDatabase();
    expect(() =>
      database!.client.sqlite
        .prepare(
          `INSERT INTO import_batches (
            id, content_sha256, mode, status, timezone, started_at_ms, completed_at_ms,
            total_rows, accepted_rows, skipped_rows, reset_rows, error_rows, snapshot_count,
            buy_count, sell_count, watchlist_membership_count, warning_count, created_at_ms
          ) VALUES (?, ?, 'ADD_NEW_ONLY', 'SUCCEEDED', 'UTC', 10, 9, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 10)`,
        )
        .run("11111111-1111-4111-8111-111111111111", "a".repeat(64)),
    ).toThrow(/CHECK/i);

    const insertIdempotency = database.client.sqlite.prepare(
      `INSERT INTO idempotency_records (
        scope, key_hash, request_hash, state, status_code, response_json, created_at_ms, expires_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const hash = "a".repeat(64);
    expect(() =>
      insertIdempotency.run("ledger:create", "INVALID", hash, "PENDING", null, null, 1, 2),
    ).toThrow(/CHECK/i);
    expect(() =>
      insertIdempotency.run("ledger:create", hash, hash, "COMPLETED", null, null, 1, 2),
    ).toThrow(/CHECK/i);
    expect(() =>
      insertIdempotency.run("ledger:create", hash, hash, "PENDING", null, null, 1, 86_400_002),
    ).toThrow(/CHECK/i);
    expect(() =>
      insertIdempotency.run(
        "ledger:create",
        hash,
        hash,
        "COMPLETED",
        200,
        JSON.stringify({ payload: "x".repeat(262_144) }),
        1,
        2,
      ),
    ).toThrow(/CHECK/i);
  });
});
