import { afterEach, describe, expect, it } from "vitest";

import type { ImportCommitCommand } from "../../../src/application/services/import-confirmation-service";
import { computeImportDecisionDigest } from "../../../src/domain/imports/import-preview";
import { ImportRepository } from "../../../src/infrastructure/repositories/import-repository";
import { createTestDatabase, type TestDatabase } from "../db/test-database";

const NOW = "2024-01-01T00:00:00.000Z";
const IDS = [
  "11111111-1111-4111-8111-111111111111",
  "21111111-1111-4111-8111-111111111111",
  "31111111-1111-4111-8111-111111111111",
  "41111111-1111-4111-8111-111111111111",
  "51111111-1111-4111-8111-111111111111",
] as const;

function createCommand(shares = "10.00", averageCost = "100.0000"): ImportCommitCommand {
  return {
    contentSha256: "a".repeat(64),
    expectedDecisionSha256: computeImportDecisionDigest([
      { rowNumber: 2, providerSymbol: "MSFT", decision: "CREATE", assetId: null },
    ]),
    safeFileName: "initial-positions.csv",
    mode: "ADD_NEW_ONLY",
    timezone: "Asia/Singapore",
    startedAt: NOW,
    sharedBlankDateEffectiveAt: NOW,
    rows: [
      {
        rowNumber: 2,
        originalSymbol: "MSFT",
        displaySymbol: "MSFT",
        providerSymbol: "MSFT",
        shares,
        averageCost,
        effectiveAt: NOW,
        effectiveAtOrigin: "INPUT",
        currency: "USD",
        currencyOrigin: "INFERRED",
        assetTypeHint: "us_stock",
        assetType: "US_STOCK",
        notesMarkdown: "Imported exactly",
        enrichmentStatus: "PENDING",
        assetId: null,
        decision: "CREATE",
      },
    ],
  };
}

describe("atomic import repository", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  function createRepository(): ImportRepository {
    database = createTestDatabase();
    let index = 0;
    return new ImportRepository(database.client, {
      idGenerator: () =>
        IDS[index++] ??
        (() => {
          throw new Error("ID fixture exhausted");
        })(),
      now: () => new Date("2024-01-01T00:00:01.000Z"),
    });
  }

  it("rechecks decisions and commits batch, asset, membership, snapshot, and thesis together", async () => {
    const repository = createRepository();
    const result = await repository.commitSuccessfulImport(createCommand());

    expect(result).toMatchObject({
      id: IDS[0],
      status: "SUCCEEDED",
      acceptedCount: 1,
      skippedCount: 0,
      snapshotCount: 1,
      watchlistMembershipCount: 1,
      createdAssetIds: [IDS[1]],
      createdLedgerEventIds: [IDS[3]],
      nativeCostBasisByCurrency: [{ currency: "USD", amount: "1000" }],
    });
    expect(
      database!.client.sqlite
        .prepare(
          "SELECT quantity_text, unit_price_text, notes_markdown, source, import_batch_id FROM ledger_events",
        )
        .get(),
    ).toEqual({
      quantity_text: "10.00",
      unit_price_text: "100.0000",
      notes_markdown: "Imported exactly",
      source: "CSV_IMPORT",
      import_batch_id: IDS[0],
    });
    expect(
      database!.client.sqlite.prepare("SELECT entry_rationale_md FROM position_theses").get(),
    ).toEqual({ entry_rationale_md: "Imported exactly" });
  });

  it("rolls back every import-domain write when a snapshot cannot be projected", async () => {
    const repository = createRepository();
    await expect(repository.commitSuccessfulImport(createCommand("0", "100"))).rejects.toThrow();

    for (const table of [
      "assets",
      "watchlist_memberships",
      "ledger_events",
      "position_theses",
      "import_batches",
    ]) {
      expect(
        database!.client.sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get(),
      ).toEqual({ count: 0 });
    }
  });

  it("rejects confirmation when current state no longer matches the preview digest", async () => {
    const repository = createRepository();
    const command = createCommand();
    await repository.commitSuccessfulImport(command);

    await expect(repository.commitSuccessfulImport(command)).rejects.toThrow(
      /changed after preview/i,
    );
    expect(
      database!.client.sqlite.prepare("SELECT COUNT(*) AS count FROM import_batches").get(),
    ).toEqual({ count: 1 });
  });
});
