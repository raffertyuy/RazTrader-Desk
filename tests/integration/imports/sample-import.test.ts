import { afterEach, describe, expect, it } from "vitest";

import { decimal } from "@/domain/shared/decimal";
import { LedgerRepository } from "@/infrastructure/repositories/ledger-repository";

import {
  createImportTestHarness,
  EXPECTED_SAMPLE_ROWS,
  importDomainCounts,
  type ImportTestHarness,
  previewAndConfirm,
  SAMPLE_IMPORT_BYTES,
  SAMPLE_IMPORT_SHA256,
  sha256,
} from "./import-test-harness";

interface ImportedRow {
  readonly asset_id: string;
  readonly display_symbol: string;
  readonly provider_symbol: string;
  readonly native_currency: string;
  readonly metadata_source: string;
  readonly enrichment_status: string;
  readonly event_type: string;
  readonly quantity_text: string;
  readonly unit_price_text: string;
  readonly fees_text: string;
  readonly notes_markdown: string | null;
  readonly source: string;
  readonly effective_at_ms: number;
  readonly entry_rationale_md: string | null;
}

const EXPECTED_SAMPLE_IMPORT_SHA256 =
  "03b85d4f46dcb41c9fe0da8b525a1c5d3db78f12ef48158beb0df870a14cad58";

describe("exact 14-row sample import", () => {
  let harness: ImportTestHarness | undefined;

  afterEach(() => {
    harness?.database.cleanup();
    harness = undefined;
  });

  it("guards the checked-in fixture bytes with the approved SHA-256", () => {
    expect(SAMPLE_IMPORT_SHA256).toBe(EXPECTED_SAMPLE_IMPORT_SHA256);
    expect(sha256(SAMPLE_IMPORT_BYTES)).toBe(EXPECTED_SAMPLE_IMPORT_SHA256);
  });

  it("previews and atomically commits every exact sample position through the real services and repositories", async () => {
    harness = createImportTestHarness();
    expect(sha256(SAMPLE_IMPORT_BYTES)).toBe(EXPECTED_SAMPLE_IMPORT_SHA256);

    const { preview, result } = await previewAndConfirm(harness);

    expect(preview).toMatchObject({
      safeFileName: "initial-positions.csv",
      contentSha256: SAMPLE_IMPORT_SHA256,
      dataRowCount: 14,
      createCount: 14,
      skipCount: 0,
      resetCount: 0,
      invalidCount: 0,
      canConfirm: true,
    });
    expect(
      preview.rows.map((row) => ({
        displaySymbol: row.originalSymbol,
        providerSymbol: row.canonicalSymbol,
        shares: row.shares,
        averageCost: row.averageCost,
        currency: row.currency,
        notes: row.notesPreview,
        decision: row.decision,
      })),
    ).toEqual(
      EXPECTED_SAMPLE_ROWS.map((row) => ({
        ...row,
        decision: "CREATE",
      })),
    );

    expect(result).toMatchObject({
      safeFileName: "initial-positions.csv",
      contentSha256: SAMPLE_IMPORT_SHA256,
      mode: "ADD_NEW_ONLY",
      status: "SUCCEEDED",
      dataRowCount: 14,
      acceptedCount: 14,
      skippedCount: 0,
      resetCount: 0,
      snapshotCount: 14,
      buyCount: 0,
      sellCount: 0,
      watchlistMembershipCount: 14,
    });
    expect(result.createdAssetIds).toHaveLength(14);
    expect(result.createdLedgerEventIds).toHaveLength(14);
    expect(result.sharedBlankDateEffectiveAt).toBe("2026-07-14T01:00:00.000Z");
    expect(result.nativeCostBasisByCurrency).toHaveLength(2);
    const responseBasis = Object.fromEntries(
      result.nativeCostBasisByCurrency.map((entry) => [entry.currency, entry.amount]),
    );
    expect(decimal(responseBasis.USD ?? "0").equals("137413.15")).toBe(true);
    expect(decimal(responseBasis.SGD ?? "0").equals("543.20")).toBe(true);
    expect(result).not.toHaveProperty("combinedCostBasis");

    expect(importDomainCounts(harness.database)).toEqual({
      assets: 14,
      watchlist: 14,
      ledger: 14,
      theses: 14,
      batches: 1,
    });

    const importedRows = harness.database.client.sqlite
      .prepare(
        `SELECT a.id AS asset_id, a.display_symbol, a.provider_symbol, a.native_currency,
                a.metadata_source, a.enrichment_status, e.event_type, e.quantity_text,
                e.unit_price_text, e.fees_text, e.notes_markdown, e.source,
                e.effective_at_ms, t.entry_rationale_md
         FROM assets a
         JOIN ledger_events e ON e.asset_id = a.id
         JOIN position_theses t ON t.asset_id = a.id
         ORDER BY e.event_order, a.provider_symbol`,
      )
      .all() as ImportedRow[];
    const byProviderSymbol = new Map(importedRows.map((row) => [row.provider_symbol, row]));
    const ledger = new LedgerRepository(harness.database.client);
    let usdBasis = decimal(0);
    let sgdBasis = decimal(0);

    for (const expected of EXPECTED_SAMPLE_ROWS) {
      const row = byProviderSymbol.get(expected.providerSymbol);
      expect(row, `missing imported asset ${expected.providerSymbol}`).toBeDefined();
      if (row === undefined) continue;
      expect(row).toMatchObject({
        display_symbol: expected.displaySymbol,
        provider_symbol: expected.providerSymbol,
        native_currency: expected.currency,
        metadata_source: "INFERRED",
        enrichment_status: "PENDING",
        event_type: "POSITION_SNAPSHOT",
        quantity_text: expected.shares,
        unit_price_text: expected.averageCost,
        fees_text: "0",
        notes_markdown: expected.notes,
        entry_rationale_md: expected.notes,
        source: "CSV_IMPORT",
      });
      expect(new Date(row.effective_at_ms).toISOString()).toBe(result.sharedBlankDateEffectiveAt);

      const expectedBasis = decimal(expected.shares).times(expected.averageCost);
      const projection = ledger.projectForAsset(row.asset_id);
      expect(decimal(projection.quantity).equals(expected.shares)).toBe(true);
      expect(decimal(projection.averageCost).equals(expected.averageCost)).toBe(true);
      expect(decimal(projection.totalCostBasis).equals(expectedBasis)).toBe(true);
      expect(projection.realizedProfitLoss).toBe("0");
      if (expected.currency === "USD") usdBasis = usdBasis.plus(expectedBasis);
      else sgdBasis = sgdBasis.plus(expectedBasis);
    }

    expect(usdBasis.equals("137413.15")).toBe(true);
    expect(sgdBasis.equals("543.20")).toBe(true);
    expect(new Set(importedRows.map((row) => row.effective_at_ms))).toHaveLength(1);
    expect(
      harness.database.client.sqlite
        .prepare("SELECT event_type, COUNT(*) AS count FROM ledger_events GROUP BY event_type")
        .all(),
    ).toEqual([{ event_type: "POSITION_SNAPSHOT", count: 14 }]);
    expect(
      harness.database.client.sqlite
        .prepare("SELECT native_cost_basis_json FROM import_batches")
        .get(),
    ).toEqual({ native_cost_basis_json: '{"SGD":"543.2","USD":"137413.15"}' });
  });
});
