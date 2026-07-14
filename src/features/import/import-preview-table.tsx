"use client";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import type {
  ImportAssetTypeHint,
  ImportPreviewRowDto,
  ImportValueOrigin,
} from "@/lib/client/contracts/imports";

import type { ImportWorkflowController } from "./use-import-workflow";
import { formattedTimestamp } from "@/features/market-data/provenance";
import { formatPrice, formatQuantity } from "@/lib/presentation/numbers";
import styles from "./import-workspace.module.css";

function originLabel(origin: ImportValueOrigin): string {
  switch (origin) {
    case "INPUT":
      return "CSV input";
    case "INFERRED":
      return "inferred";
    case "PROVIDER_CONFIRMED":
      return "provider confirmed";
    case "CONFIRMATION_TIME":
      return "confirmation time";
    case "PENDING":
      return "provider pending";
  }
}

function assetTypeLabel(assetType: ImportAssetTypeHint | null): string {
  switch (assetType) {
    case "us_stock":
      return "US stock";
    case "sg_stock":
      return "SG stock";
    case "forex":
      return "Forex";
    case null:
      return "Unavailable";
  }
}

function value(value: string | null): React.ReactNode {
  return value === null ? <span className={styles.unavailable}>Unavailable</span> : value;
}

function issueSummary(row: ImportPreviewRowDto): string | undefined {
  if (row.issues.length === 0) return undefined;
  return row.issues.map((issue) => `${issue.code}: ${issue.message}`).join(" ");
}

export function ImportPreviewTable({ workflow }: Readonly<{ workflow: ImportWorkflowController }>) {
  const preview = workflow.preview;
  if (preview === null) return null;

  return (
    <section className={styles.stagePanel} aria-label="Import preview">
      <header className={styles.stageHeader}>
        <div>
          <p className={styles.eyebrow}>Preview</p>
          <h2>Review every normalized row and decision</h2>
        </div>
        <StatusBadge tone={preview.canConfirm ? "positive" : "negative"}>
          {preview.canConfirm ? "Ready to confirm" : "Confirmation blocked"}
        </StatusBadge>
      </header>

      <div className={styles.previewCounts} aria-label="Import preview counts">
        <span>{preview.dataRowCount} rows</span>
        <span>{preview.createCount} create</span>
        <span>{preview.skipCount} skip</span>
        <span>{preview.resetCount} reset</span>
        <span className={preview.invalidCount > 0 ? styles.invalidCount : undefined}>
          {preview.invalidCount} invalid
        </span>
        <p className={styles.previewScrollHint} id="import-preview-scroll-hint">
          Scroll inside to review all columns and rows. Row numbers and notes stay pinned.
        </p>
      </div>

      <div
        className={styles.previewTableRegion}
        role="region"
        aria-label="Position import preview table"
        aria-describedby="import-preview-scroll-hint"
        tabIndex={0}
      >
        <table className={styles.previewTable}>
          <caption>Position import preview</caption>
          <thead>
            <tr>
              <th scope="col">Row</th>
              <th scope="col">Original symbol</th>
              <th scope="col">Canonical symbol</th>
              <th scope="col">Asset type</th>
              <th scope="col">Shares</th>
              <th scope="col">Average cost</th>
              <th scope="col">Currency</th>
              <th scope="col">Effective timestamp</th>
              <th scope="col">Decision</th>
              <th scope="col">Notes preview</th>
            </tr>
          </thead>
          <tbody>
            {preview.rows.map((row) => (
              <tr
                key={row.rowNumber}
                className={row.decision === "INVALID" ? styles.invalidRow : undefined}
              >
                <th scope="row">{row.rowNumber}</th>
                <td title={issueSummary(row)}>{row.originalSymbol}</td>
                <td>{value(row.canonicalSymbol)}</td>
                <td>{assetTypeLabel(row.assetType)}</td>
                <td>{row.shares === null ? value(null) : formatQuantity(row.shares)}</td>
                <td>
                  {row.averageCost === null
                    ? value(null)
                    : formatPrice(row.averageCost, { currency: row.currency ?? undefined })}
                </td>
                <td>
                  <span className={styles.provenanceValue}>
                    <span>{value(row.currency)}</span>
                    <small>Currency origin: {originLabel(row.currencyOrigin)}</small>
                  </span>
                </td>
                <td>
                  <span className={styles.provenanceValue}>
                    <span>
                      {row.effectiveAt === null
                        ? "Set at confirmation"
                        : formattedTimestamp(row.effectiveAt, workflow.source.timezone)}
                    </span>
                    <small>Date origin: {originLabel(row.effectiveAtOrigin)}</small>
                  </span>
                </td>
                <td>
                  <StatusBadge tone={row.decision === "INVALID" ? "negative" : "info"}>
                    {row.decision.replaceAll("_", " ")}
                  </StatusBadge>
                </td>
                <td title={row.notesPreview ?? undefined}>{value(row.notesPreview)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {preview.issues.length === 0 ? null : (
        <div className={styles.issuePanel}>
          <h3>Import issues</h3>
          <ul aria-label="Import issues">
            {preview.issues.map((issue, index) => (
              <li key={`${issue.code}-${issue.row ?? "file"}-${index}`}>
                <strong>{issue.code}</strong>
                {issue.row === undefined || issue.row === null ? null : ` · row ${issue.row}`}
                {issue.field === undefined || issue.field === null ? null : ` · ${issue.field}`}
                {`: ${issue.message}`}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={styles.stickyActions}>
        <Button disabled={workflow.busy !== null} onClick={workflow.changeSource}>
          Change source
        </Button>
        <span>
          Confirmation revalidates the exact source and current local state before one write.
        </span>
        <Button
          variant="primary"
          disabled={!preview.canConfirm || workflow.busy !== null}
          onClick={workflow.continueToConfirmation}
        >
          Continue to confirmation
        </Button>
      </div>
    </section>
  );
}
