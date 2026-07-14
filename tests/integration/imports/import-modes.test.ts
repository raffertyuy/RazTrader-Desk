import { afterEach, describe, expect, it } from "vitest";

import { LedgerRepository } from "@/infrastructure/repositories/ledger-repository";

import {
  createImportTestHarness,
  importDomainCounts,
  type ImportTestHarness,
  previewAndConfirm,
  SAMPLE_IMPORT_CSV,
} from "./import-test-harness";

describe("sample import re-import, reset, and rollback modes", () => {
  let harness: ImportTestHarness | undefined;

  afterEach(() => {
    harness?.database.cleanup();
    harness = undefined;
  });

  it("safe re-import skips all rows without duplicating holdings, snapshots, theses, or memberships", async () => {
    harness = createImportTestHarness();
    await previewAndConfirm(harness);
    const before = importDomainCounts(harness.database);
    harness.clock.advance(60_000);

    const { preview, result } = await previewAndConfirm(harness);

    expect(preview).toMatchObject({
      dataRowCount: 14,
      createCount: 0,
      skipCount: 14,
      resetCount: 0,
      invalidCount: 0,
      canConfirm: true,
    });
    expect(new Set(preview.rows.map((row) => row.decision))).toEqual(new Set(["SKIP_EXISTING"]));
    expect(result).toMatchObject({
      acceptedCount: 0,
      skippedCount: 14,
      resetCount: 0,
      snapshotCount: 0,
      buyCount: 0,
      sellCount: 0,
      watchlistMembershipCount: 14,
      createdAssetIds: [],
      createdLedgerEventIds: [],
      nativeCostBasisByCurrency: [],
    });
    expect(importDomainCounts(harness.database)).toEqual({
      ...before,
      batches: before.batches + 1,
    });
  });

  it("reset-mode re-import adds snapshots with normal reset semantics while preserving history", async () => {
    harness = createImportTestHarness();
    await previewAndConfirm(harness);
    const originalEventIds = (
      harness.database.client.sqlite.prepare("SELECT id FROM ledger_events ORDER BY id").all() as {
        id: string;
      }[]
    ).map((row) => row.id);
    harness.clock.advance(60_000);

    const { preview, result } = await previewAndConfirm(harness, {
      mode: "RESET_MATCHING",
      resetConfirmed: true,
    });

    expect(preview).toMatchObject({
      dataRowCount: 14,
      createCount: 0,
      skipCount: 0,
      resetCount: 14,
      invalidCount: 0,
      canConfirm: true,
    });
    expect(new Set(preview.rows.map((row) => row.decision))).toEqual(new Set(["RESET"]));
    expect(result).toMatchObject({
      acceptedCount: 14,
      skippedCount: 0,
      resetCount: 14,
      snapshotCount: 14,
      buyCount: 0,
      sellCount: 0,
      watchlistMembershipCount: 14,
    });
    expect(importDomainCounts(harness.database)).toEqual({
      assets: 14,
      watchlist: 14,
      ledger: 28,
      theses: 14,
      batches: 2,
    });
    const allEventIds = (
      harness.database.client.sqlite.prepare("SELECT id FROM ledger_events").all() as {
        id: string;
      }[]
    ).map((row) => row.id);
    expect(allEventIds).toEqual(expect.arrayContaining(originalEventIds));
    expect(
      harness.database.client.sqlite
        .prepare("SELECT event_type, COUNT(*) AS count FROM ledger_events GROUP BY event_type")
        .all(),
    ).toEqual([{ event_type: "POSITION_SNAPSHOT", count: 28 }]);
    const ledger = new LedgerRepository(harness.database.client);
    for (const projection of ledger.listProjectedPositions()) {
      expect(projection.realizedProfitLoss).toBe("0");
      expect(projection.orderedEvents).toHaveLength(2);
    }
  });

  it("rejects one invalid sample row before mutation and leaves every prior domain count unchanged", async () => {
    harness = createImportTestHarness();
    await previewAndConfirm(harness);
    const before = importDomainCounts(harness.database);
    const invalidCsv = SAMPLE_IMPORT_CSV.replace("ES3,100,5.432", "ES3,0,5.432");

    const preview = await harness.preview.preview({
      csv: invalidCsv,
      mode: "RESET_MATCHING",
      timezone: "Asia/Singapore",
      fileName: "invalid-initial-positions.csv",
    });

    expect(preview).toMatchObject({
      dataRowCount: 14,
      invalidCount: 1,
      canConfirm: false,
    });
    expect(preview.issues).toEqual([
      expect.objectContaining({ row: 15, field: "shares", code: "INVALID_DECIMAL" }),
    ]);
    await expect(
      harness.confirm.confirm({
        previewToken: preview.previewToken,
        contentSha256: preview.contentSha256,
        csvText: invalidCsv,
        mode: "RESET_MATCHING",
        timezone: "Asia/Singapore",
        fileName: "invalid-initial-positions.csv",
        resetConfirmed: true,
      }),
    ).rejects.toMatchObject({ code: "IMPORT_VALIDATION_FAILED", status: 422 });
    expect(importDomainCounts(harness.database)).toEqual(before);
  });
});
