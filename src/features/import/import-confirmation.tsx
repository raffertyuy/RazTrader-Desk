"use client";

import { Button } from "@/components/ui/button";

import type { ImportWorkflowController } from "./use-import-workflow";
import styles from "./import-workspace.module.css";

function snapshotLabel(count: number): string {
  return `${count} ${count === 1 ? "snapshot" : "snapshots"}`;
}

export function ImportConfirmation({ workflow }: Readonly<{ workflow: ImportWorkflowController }>) {
  const preview = workflow.preview;
  if (preview === null) return null;
  const importing = workflow.busy === "CONFIRM";
  const snapshotCount = preview.createCount + preview.resetCount;

  return (
    <section className={styles.stagePanel} aria-label="Import confirmation">
      <header className={styles.stageHeader}>
        <div>
          <p className={styles.eyebrow}>Confirm</p>
          <h2>Authorize one immediate atomic import</h2>
        </div>
        <span>{preview.dataRowCount} reviewed rows</span>
      </header>

      <div className={styles.confirmationSummary}>
        <strong>Source: {preview.safeFileName ?? "Pasted CSV content"}</strong>
        <p>
          The local server will parse the exact original CSV bytes again, verify their digest and
          signed preview claims, and revalidate current portfolio state.
        </p>
        <dl>
          <div>
            <dt>Snapshots to create</dt>
            <dd>{snapshotCount}</dd>
          </div>
          <div>
            <dt>Existing positions skipped</dt>
            <dd>{preview.skipCount}</dd>
          </div>
          <div>
            <dt>Position resets</dt>
            <dd>{preview.resetCount}</dd>
          </div>
          <div>
            <dt>Invalid rows</dt>
            <dd>{preview.invalidCount}</dd>
          </div>
        </dl>
      </div>

      {preview.resetCount > 0 ? (
        <label className={styles.resetAcknowledgement}>
          <input
            type="checkbox"
            checked={workflow.resetConfirmed}
            disabled={importing}
            onChange={(event) => workflow.setResetConfirmed(event.target.checked)}
          />
          <span>
            I confirm {preview.resetCount} matching position{" "}
            {preview.resetCount === 1 ? "reset" : "resets"}. New position snapshots set inventory
            baselines while preserving all prior ledger history and recorded sell results.
          </span>
        </label>
      ) : null}

      {workflow.error === null ? null : (
        <p className={styles.error} role="alert">
          {workflow.error}
        </p>
      )}

      <div className={styles.confirmationNotice} role="note">
        Any validation or write failure leaves the complete user dataset unchanged. Confirmation
        authority remains in memory and is never placed in history or browser storage.
      </div>

      <div className={styles.stickyActions}>
        <Button disabled={importing} onClick={workflow.changeSource}>
          Change source
        </Button>
        <Button disabled={importing} onClick={workflow.returnToPreview}>
          Back to preview
        </Button>
        <span />
        <Button
          variant="primary"
          disabled={
            importing || !preview.canConfirm || (preview.resetCount > 0 && !workflow.resetConfirmed)
          }
          onClick={() => void workflow.confirm()}
        >
          {importing ? "Importing atomically…" : `Import ${snapshotLabel(snapshotCount)}`}
        </Button>
      </div>
    </section>
  );
}
