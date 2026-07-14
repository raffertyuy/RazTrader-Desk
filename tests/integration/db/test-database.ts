import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import type { DatabaseClient } from "../../../src/infrastructure/db/client";
import { createDatabaseClient } from "../../../src/infrastructure/db/client";

export const migrationsFolder = resolve(process.cwd(), "drizzle");

export interface TestDatabase {
  readonly directory: string;
  readonly filePath: string;
  readonly client: DatabaseClient;
  cleanup(): void;
}

export function createTestDatabase(options: { migrate?: boolean } = {}): TestDatabase {
  const directory = mkdtempSync(join(tmpdir(), "raz-trader-db-"));
  const filePath = join(directory, "test.sqlite");
  const client = createDatabaseClient({
    filePath,
    migrationsFolder,
    migrate: options.migrate ?? true,
  });

  return {
    directory,
    filePath,
    client,
    cleanup() {
      client.close();
      rmSync(directory, { force: true, recursive: true });
    },
  };
}

export function insertValidAsset(
  client: DatabaseClient,
  overrides: Record<string, unknown> = {},
): void {
  const values = {
    id: "11111111-1111-4111-8111-111111111111",
    display_symbol: "MSFT",
    provider_symbol: "MSFT",
    name: "Microsoft Corporation",
    asset_type: "US_STOCK",
    exchange_code: "NMS",
    exchange_name: "NasdaqGS",
    exchange_timezone: "America/New_York",
    native_currency: "USD",
    provider: "YAHOO",
    provider_id: null,
    metadata_source: "PROVIDER",
    enrichment_status: "RESOLVED",
    enrichment_error_code: null,
    created_at_ms: 1_700_000_000_000,
    updated_at_ms: 1_700_000_000_000,
    ...overrides,
  };

  client.sqlite
    .prepare(
      `INSERT INTO assets (
        id, display_symbol, provider_symbol, name, asset_type, exchange_code,
        exchange_name, exchange_timezone, native_currency, provider, provider_id,
        metadata_source, enrichment_status, enrichment_error_code, created_at_ms, updated_at_ms
      ) VALUES (
        @id, @display_symbol, @provider_symbol, @name, @asset_type, @exchange_code,
        @exchange_name, @exchange_timezone, @native_currency, @provider, @provider_id,
        @metadata_source, @enrichment_status, @enrichment_error_code, @created_at_ms, @updated_at_ms
      )`,
    )
    .run(values);
}
