import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { createDatabaseClient, type DatabaseClient } from "../../../src/infrastructure/db/client";
import { runMigrations } from "../../../src/infrastructure/db/migrations";
import { migrateDatabaseFromEnvironment } from "../../../scripts/migrate";
import { createTestDatabase, migrationsFolder, type TestDatabase } from "./test-database";

const expectedTables = [
  "asset_provider_bindings",
  "assets",
  "idempotency_records",
  "import_batches",
  "ledger_events",
  "market_cache_entries",
  "personal_targets",
  "position_theses",
  "user_preferences",
  "watchlist_memberships",
];

const LEGACY_ASSET_ID = "11111111-1111-4111-8111-111111111111";

describe("SQLite migrations", () => {
  let database: TestDatabase | undefined;
  let additionalClient: DatabaseClient | undefined;
  let scriptDirectory: string | undefined;

  afterEach(() => {
    additionalClient?.close();
    additionalClient = undefined;
    database?.cleanup();
    database = undefined;
    if (scriptDirectory !== undefined) rmSync(scriptDirectory, { recursive: true, force: true });
    scriptDirectory = undefined;
  });

  it("migrates an empty database to the complete schema", () => {
    database = createTestDatabase();

    const tables = database.client.sqlite
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle_%' ORDER BY name",
      )
      .all()
      .map((row: unknown) => (row as { name: string }).name);

    expect(tables).toEqual(expectedTables);
    expect(database.client.sqlite.prepare("SELECT * FROM user_preferences").all()).toEqual([
      {
        id: 1,
        base_currency: "SGD",
        theme: "SYSTEM",
        timezone: "UTC",
        selected_refresh_seconds: 60,
        watchlist_refresh_seconds: 300,
        updated_at_ms: 0,
      },
    ]);
    expect(tables).not.toContain("positions");
  });

  it("is repeatable and applies no migration twice", () => {
    database = createTestDatabase();
    const before = database.client.sqlite
      .prepare("SELECT COUNT(*) AS count FROM __drizzle_migrations")
      .get() as { count: number };

    runMigrations(database.client.orm, migrationsFolder);

    const after = database.client.sqlite
      .prepare("SELECT COUNT(*) AS count FROM __drizzle_migrations")
      .get() as { count: number };
    expect(after.count).toBe(before.count);
    expect(after.count).toBeGreaterThan(0);
  });

  it("upgrades a legacy database and seeds one provider binding per existing asset", () => {
    database = createTestDatabase({ migrate: false });
    const priorFolder = join(database.directory, "prior-migrations");
    const priorMeta = join(priorFolder, "meta");
    mkdirSync(priorMeta, { recursive: true });
    copyFileSync(join(migrationsFolder, "0000_initial.sql"), join(priorFolder, "0000_initial.sql"));

    const journal = JSON.parse(
      readFileSync(join(migrationsFolder, "meta", "_journal.json"), "utf8"),
    ) as { entries: Array<Record<string, unknown>> };
    writeFileSync(
      join(priorMeta, "_journal.json"),
      `${JSON.stringify({ ...journal, entries: journal.entries.slice(0, 1) }, null, 2)}\n`,
    );

    runMigrations(database.client.orm, priorFolder);
    expect(
      database.client.sqlite
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'idempotency_records'",
        )
        .get(),
    ).toBeUndefined();

    database.client.sqlite
      .prepare(
        `INSERT INTO assets (
           id, display_symbol, provider_symbol, name, asset_type, exchange_code,
           exchange_name, exchange_timezone, native_currency, provider, provider_id,
           metadata_source, enrichment_status, enrichment_error_code, created_at_ms, updated_at_ms
         ) VALUES (?, 'AAPL', 'AAPL', 'Apple Inc.', 'US_STOCK', 'NMS', 'NasdaqGS',
                   'America/New_York', 'USD', 'YAHOO', NULL, 'PROVIDER', 'RESOLVED', NULL, 1, 1)`,
      )
      .run(LEGACY_ASSET_ID);

    runMigrations(database.client.orm, migrationsFolder);
    expect(
      database.client.sqlite
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'idempotency_records'",
        )
        .get(),
    ).toEqual({ name: "idempotency_records" });
    expect(
      database.client.sqlite
        .prepare(
          `SELECT asset_id, provider, provider_symbol, provider_external_id, currency, status,
                  identity_confidence
             FROM asset_provider_bindings
            WHERE asset_id = ?`,
        )
        .get(LEGACY_ASSET_ID),
    ).toEqual({
      asset_id: LEGACY_ASSET_ID,
      provider: "YAHOO",
      provider_symbol: "AAPL",
      provider_external_id: null,
      currency: "USD",
      status: "RESOLVED",
      identity_confidence: "CONFIRMED",
    });
  });

  it("enforces foreign keys, WAL, synchronous FULL, and a five-second busy timeout", () => {
    database = createTestDatabase();

    expect(database.client.sqlite.pragma("foreign_keys", { simple: true })).toBe(1);
    expect(database.client.sqlite.pragma("journal_mode", { simple: true })).toBe("wal");
    expect(database.client.sqlite.pragma("synchronous", { simple: true })).toBe(2);
    expect(database.client.sqlite.pragma("busy_timeout", { simple: true })).toBe(5_000);

    database.client.close();
    additionalClient = createDatabaseClient({
      filePath: database.filePath,
      migrationsFolder,
      migrate: true,
    });
    expect(additionalClient.sqlite.pragma("foreign_keys", { simple: true })).toBe(1);

    additionalClient.close();
    additionalClient = createDatabaseClient({
      filePath: database.filePath,
      migrate: false,
      readonly: true,
    });
    expect(additionalClient.sqlite.pragma("journal_mode", { simple: true })).toBe("wal");
    expect(additionalClient.sqlite.pragma("synchronous", { simple: true })).toBe(2);
  });

  it("honors RAZ_DATA_DIR when the migration CLI has no explicit DATABASE_URL", () => {
    scriptDirectory = mkdtempSync(join(tmpdir(), "raz-migrate-cli-"));
    additionalClient = migrateDatabaseFromEnvironment({
      NODE_ENV: "test",
      RAZ_DATA_DIR: scriptDirectory,
    });

    expect(additionalClient.filePath).toBe(resolve(scriptDirectory, "raz-trader.sqlite"));
    expect(
      additionalClient.sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'ledger_events'")
        .get(),
    ).toEqual({ name: "ledger_events" });
  });
});
