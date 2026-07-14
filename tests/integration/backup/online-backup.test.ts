import { basename, dirname, join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { createDatabaseClient } from "../../../src/infrastructure/db/client";
import { createOnlineSafetyBackup } from "../../../src/infrastructure/db/online-backup";
import { AssetRepository } from "../../../src/infrastructure/repositories/asset-repository";
import { createTestDatabase, type TestDatabase } from "../db/test-database";

describe("online SQLite safety backup", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  it("creates a verified point-in-time database with a safe recovery name", async () => {
    database = createTestDatabase();
    const assets = new AssetRepository(database.client);
    assets.upsertCanonical({
      id: "11111111-1111-4111-8111-111111111111",
      displaySymbol: "MSFT",
      providerSymbol: "MSFT",
      name: "Microsoft",
      assetType: "US_STOCK",
      exchangeCode: "NMS",
      exchangeName: "NasdaqGS",
      exchangeTimezone: "America/New_York",
      nativeCurrency: "USD",
      provider: "YAHOO",
      providerId: null,
      metadataSource: "PROVIDER",
      enrichmentStatus: "RESOLVED",
      enrichmentErrorCode: null,
      createdAt: "2024-01-01T00:00:00.000Z",
      updatedAt: "2024-01-01T00:00:00.000Z",
    });
    const safetyDirectory = join(database.directory, "safety-backups");

    const result = await createOnlineSafetyBackup(database.client, {
      directory: safetyDirectory,
      checksumSha256: "a".repeat(64),
      createdAt: "2024-02-03T04:05:06.789Z",
    });

    expect(dirname(result.filePath)).toBe(safetyDirectory);
    expect(basename(result.filePath)).toMatch(
      /^raz-trader-safety-20240203T040506789Z-aaaaaaaaaaaa(?:-\d+)?\.sqlite$/,
    );
    expect(result.totalPages).toBeGreaterThan(0);

    const copied = createDatabaseClient({
      filePath: result.filePath,
      migrate: false,
      readonly: true,
    });
    try {
      expect(copied.sqlite.prepare("SELECT COUNT(*) AS count FROM assets").get()).toEqual({
        count: 1,
      });
      assets.upsertCanonical({
        ...assets.findById("11111111-1111-4111-8111-111111111111")!,
        name: "Changed after backup",
        updatedAt: "2024-02-04T00:00:00.000Z",
      });
      expect(copied.sqlite.prepare("SELECT name FROM assets").get()).toEqual({
        name: "Microsoft",
      });
    } finally {
      copied.close();
    }
  });
});
