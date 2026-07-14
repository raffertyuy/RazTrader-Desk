import { afterEach, describe, expect, it } from "vitest";

import { parseBackupDocument, type BackupDocument } from "../../../src/domain/backup/backup-schema";
import { withBackupChecksum } from "../../../src/domain/backup/checksum";
import { AssetRepository } from "../../../src/infrastructure/repositories/asset-repository";
import { BackupRepository } from "../../../src/infrastructure/repositories/backup-repository";
import { LedgerRepository } from "../../../src/infrastructure/repositories/ledger-repository";
import { PlanningRepository } from "../../../src/infrastructure/repositories/planning-repository";
import { PreferencesRepository } from "../../../src/infrastructure/repositories/preferences-repository";
import { WatchlistRepository } from "../../../src/infrastructure/repositories/watchlist-repository";
import { createTestDatabase, type TestDatabase } from "../db/test-database";

const ASSET_ID = "11111111-1111-4111-8111-111111111111";
const NOW = "2024-01-01T00:00:00.000Z";

describe("portable backup repository", () => {
  const databases: TestDatabase[] = [];

  afterEach(() => {
    for (const database of databases.splice(0)) database.cleanup();
  });

  function createDatabase(): TestDatabase {
    const database = createTestDatabase();
    databases.push(database);
    return database;
  }

  function seedUserData(database: TestDatabase): void {
    new AssetRepository(database.client).upsertCanonical({
      id: ASSET_ID,
      displaySymbol: "MSFT",
      providerSymbol: "MSFT",
      name: "Microsoft",
      assetType: "US_STOCK",
      exchangeCode: "NMS",
      exchangeName: "NasdaqGS",
      exchangeTimezone: "America/New_York",
      nativeCurrency: "USD",
      provider: "YAHOO",
      providerId: "provider-msft",
      metadataSource: "PROVIDER",
      enrichmentStatus: "RESOLVED",
      enrichmentErrorCode: null,
      createdAt: NOW,
      updatedAt: NOW,
    });
    new WatchlistRepository(database.client).ensureMembership({
      id: "21111111-1111-4111-8111-111111111111",
      assetId: ASSET_ID,
      createdAt: NOW,
    });
    new LedgerRepository(database.client).create({
      id: "31111111-1111-4111-8111-111111111111",
      assetId: ASSET_ID,
      eventType: "POSITION_SNAPSHOT",
      effectiveAt: NOW,
      quantity: "10.00",
      unitPrice: "100.0000",
      currency: "USD",
      fees: "0",
      notesMarkdown: "Portable note",
      source: "MANUAL",
      importBatchId: null,
      createdAt: NOW,
      updatedAt: NOW,
      watchlistMembershipId: "22222222-2222-4222-8222-222222222222",
    });
    const planning = new PlanningRepository(database.client);
    planning.saveThesis({
      id: "41111111-1111-4111-8111-111111111111",
      assetId: ASSET_ID,
      entryRationaleMarkdown: "Portable thesis",
      fundamentalThesisMarkdown: null,
      technicalSetupMarkdown: null,
      risksMarkdown: null,
      intendedHoldingPeriod: null,
      exitConditionsMarkdown: null,
      invalidationConditionsMarkdown: null,
      reviewAt: null,
      createdAt: NOW,
      updatedAt: NOW,
      expectedUpdatedAt: null,
    });
    planning.createTarget({
      id: "51111111-1111-4111-8111-111111111111",
      assetId: ASSET_ID,
      value: "150.00",
      currency: "USD",
      targetAt: null,
      horizon: "One year",
      status: "ACTIVE",
      notesMarkdown: null,
      createdAt: NOW,
      updatedAt: NOW,
    });
    new PreferencesRepository(database.client).update({
      baseCurrency: "USD",
      theme: "DARK",
      timezone: "Asia/Singapore",
      selectedRefreshSeconds: 120,
      watchlistRefreshSeconds: 600,
      expectedUpdatedAt: "1970-01-01T00:00:00.000Z",
      updatedAt: NOW,
    });
  }

  it("exports a consistent portable view and replaces another database in FK-safe order", async () => {
    const source = createDatabase();
    seedUserData(source);
    const sourceRepository = new BackupRepository(source.client);
    const portable = await sourceRepository.exportPortableData();

    expect(await sourceRepository.hasUserData()).toBe(true);
    expect(portable).toMatchObject({
      assets: [{ id: ASSET_ID, providerSymbol: "MSFT" }],
      watchlist: [{ assetId: ASSET_ID, sortOrder: 0 }],
      ledgerEvents: [{ quantity: "10.00", pricePerUnit: "100.0000" }],
      theses: [{ entryRationale: "Portable thesis" }],
      personalTargets: [{ value: "150.00" }],
      preferences: { baseCurrency: "USD", theme: "DARK" },
    });

    const document = parseBackupDocument(
      withBackupChecksum({
        schema: "raz-trader-watchlist-backup" as const,
        schemaVersion: "1.0" as const,
        exportedAt: "2024-02-01T00:00:00.000Z",
        appVersion: "0.1.0",
        ...portable,
      }),
    );

    const target = createDatabase();
    target.client.sqlite
      .prepare(
        `INSERT INTO idempotency_records (
          scope, key_hash, request_hash, state, created_at_ms, expires_at_ms
        ) VALUES ('restore:test', ?, ?, 'PENDING', 1, 2)`,
      )
      .run("a".repeat(64), "b".repeat(64));
    const targetRepository = new BackupRepository(target.client);
    const counts = await targetRepository.replacePortableData(document);

    expect(counts).toEqual({
      assets: 1,
      watchlistItems: 1,
      ledgerEvents: 1,
      theses: 1,
      personalTargets: 1,
      importBatches: 0,
    });
    expect(await targetRepository.exportPortableData()).toEqual(portable);
    expect(target.client.sqlite.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(
      target.client.sqlite.prepare("SELECT COUNT(*) AS count FROM idempotency_records").get(),
    ).toEqual({ count: 0 });
  });

  it("rolls back the whole replacement when a relationship is invalid", async () => {
    const source = createDatabase();
    seedUserData(source);
    const repository = new BackupRepository(source.client);
    const portable = await repository.exportPortableData();
    const valid = parseBackupDocument(
      withBackupChecksum({
        schema: "raz-trader-watchlist-backup" as const,
        schemaVersion: "1.0" as const,
        exportedAt: "2024-02-01T00:00:00.000Z",
        appVersion: "0.1.0",
        ...portable,
      }),
    );
    const broken = {
      ...valid,
      ledgerEvents: [
        {
          ...valid.ledgerEvents[0]!,
          assetId: "99999999-9999-4999-8999-999999999999",
        },
      ],
    } as BackupDocument;

    await expect(repository.replacePortableData(broken)).rejects.toThrow();
    expect((await repository.exportPortableData()).assets).toHaveLength(1);
    expect((await repository.exportPortableData()).assets[0]?.id).toBe(ASSET_ID);
  });
});
