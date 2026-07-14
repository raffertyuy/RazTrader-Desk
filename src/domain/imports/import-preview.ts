import { createHash } from "node:crypto";

import type { ImportIssue, NormalizedImportRow } from "@/domain/imports/import-row";

export type ImportMode = "ADD_NEW_ONLY" | "RESET_MATCHING";
export type ImportDecision = "CREATE" | "SKIP_EXISTING" | "RESET" | "INVALID";

export interface CurrentImportPosition {
  readonly assetId: string;
  readonly providerSymbol: string;
  readonly quantity: string;
}

export interface ImportPreviewDecisionRow extends NormalizedImportRow {
  readonly assetId: string | null;
  readonly decision: ImportDecision;
  readonly notesPreview: string | null;
  readonly issues: readonly ImportIssue[];
}

export interface ImportPreviewPlan {
  readonly mode: ImportMode;
  readonly dataRowCount: number;
  readonly createCount: number;
  readonly skipCount: number;
  readonly resetCount: number;
  readonly invalidCount: number;
  readonly canConfirm: boolean;
  readonly rows: readonly ImportPreviewDecisionRow[];
  readonly issues: readonly ImportIssue[];
}

export interface PlanImportPreviewOptions {
  readonly mode: ImportMode;
  readonly currentPositions: readonly CurrentImportPosition[];
}

export interface ImportDecisionDigestEntry {
  readonly rowNumber: number;
  readonly providerSymbol: string;
  readonly decision: ImportDecision;
  readonly assetId: string | null;
}

function isZeroDecimal(value: string): boolean {
  return /^0(?:\.0+)?$/.test(value);
}

function duplicateIssue(rowNumber: number): ImportIssue {
  return {
    row: rowNumber,
    field: "symbol",
    code: "DUPLICATE_SYMBOL",
    message: "The same canonical asset appears more than once in this import.",
    severity: "ERROR",
  };
}

export function planImportPreview(
  rows: readonly NormalizedImportRow[],
  options: PlanImportPreviewOptions,
): ImportPreviewPlan {
  const currentBySymbol = new Map(
    options.currentPositions.map((position) => [position.providerSymbol.toUpperCase(), position]),
  );
  const symbolCounts = new Map<string, number>();
  for (const row of rows) {
    symbolCounts.set(row.providerSymbol, (symbolCounts.get(row.providerSymbol) ?? 0) + 1);
  }

  const plannedRows = rows.map((row): ImportPreviewDecisionRow => {
    if ((symbolCounts.get(row.providerSymbol) ?? 0) > 1) {
      return {
        ...row,
        assetId: currentBySymbol.get(row.providerSymbol)?.assetId ?? null,
        decision: "INVALID",
        notesPreview: row.notesMarkdown === "" ? null : row.notesMarkdown.slice(0, 500),
        issues: [duplicateIssue(row.rowNumber)],
      };
    }

    const current = currentBySymbol.get(row.providerSymbol);
    const hasOpenPosition = current !== undefined && !isZeroDecimal(current.quantity);
    const decision: ImportDecision =
      options.mode === "RESET_MATCHING" && hasOpenPosition
        ? "RESET"
        : options.mode === "ADD_NEW_ONLY" && hasOpenPosition
          ? "SKIP_EXISTING"
          : "CREATE";
    return {
      ...row,
      assetId: current?.assetId ?? null,
      decision,
      notesPreview: row.notesMarkdown === "" ? null : row.notesMarkdown.slice(0, 500),
      issues: [],
    };
  });

  const allIssues = plannedRows.flatMap((row) => row.issues);
  const count = (decision: ImportDecision): number =>
    plannedRows.filter((row) => row.decision === decision).length;
  const invalidCount = count("INVALID");
  return {
    mode: options.mode,
    dataRowCount: plannedRows.length,
    createCount: count("CREATE"),
    skipCount: count("SKIP_EXISTING"),
    resetCount: count("RESET"),
    invalidCount,
    canConfirm: invalidCount === 0,
    rows: plannedRows,
    issues: allIssues,
  };
}

export function computeImportDecisionDigest(
  decisions: readonly ImportDecisionDigestEntry[],
): string {
  const canonical = [...decisions]
    .sort(
      (left, right) =>
        left.rowNumber - right.rowNumber || left.providerSymbol.localeCompare(right.providerSymbol),
    )
    .map(({ rowNumber, providerSymbol, decision, assetId }) => ({
      rowNumber,
      providerSymbol,
      decision,
      assetId,
    }));
  return createHash("sha256").update(JSON.stringify(canonical), "utf8").digest("hex");
}
