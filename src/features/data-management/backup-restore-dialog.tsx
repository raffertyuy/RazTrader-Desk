"use client";

import { DatabaseBackup, Download, Upload } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

import styles from "./backup-restore-dialog.module.css";
import { useBackupRestore } from "./use-backup-restore";

function countText(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function BackupRestoreDialog({
  onRestored,
}: Readonly<{ onRestored: () => void | Promise<void> }>) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const previewButtonRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const controller = useBackupRestore();
  const busy = controller.activity !== null;
  const preview = controller.preview;

  const changeOpen = (next: boolean) => {
    if (!next && busy) return;
    setOpen(next);
    if (!next) controller.clear();
  };

  const confirm = async () => {
    const result = await controller.confirmRestore();
    if (result !== null) await onRestored();
  };

  return (
    <>
      <Button ref={triggerRef} className={styles.trigger} onClick={() => setOpen(true)}>
        <DatabaseBackup size={16} aria-hidden="true" />
        Backup
      </Button>
      <Dialog
        open={open}
        onOpenChange={changeOpen}
        title="Local backup & restore"
        description="Export portable local records or validate a bounded whole-dataset restore."
        kind="wide"
        allowOutsideClose={!busy}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          previewButtonRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          triggerRef.current?.focus();
        }}
        footer={
          preview === null ? undefined : (
            <div className={styles.footer}>
              <Button
                variant="primary"
                disabled={
                  busy ||
                  controller.result !== null ||
                  (preview.replacementConfirmationRequired && !controller.replacementAcknowledged)
                }
                onClick={() => void confirm()}
              >
                {controller.activity === "restoring" ? "Restoring…" : "Restore validated backup"}
              </Button>
            </div>
          )
        }
      >
        <div className={styles.actions}>
          <a className={styles.exportLink} href="/api/v1/backups/export" download>
            <Download size={16} aria-hidden="true" />
            Export backup
          </a>
          <input
            ref={fileInputRef}
            className={styles.fileInput}
            type="file"
            accept=".json,application/json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file !== undefined) void controller.previewFile(file);
              event.target.value = "";
            }}
          />
          <Button
            ref={previewButtonRef}
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} aria-hidden="true" />
            {controller.activity === "previewing" ? "Validating…" : "Preview restore file"}
          </Button>
        </div>

        <p className={styles.warning}>
          Portable local data is self-contained; provider cache is not included. Restore validates
          the document before any change. A validated local safety copy is created before
          replacement begins; the replacement itself is atomic, and invalid input never changes
          local data.
        </p>

        {controller.error === null ? null : (
          <p className={styles.error} role="alert">
            {controller.error}
          </p>
        )}

        {preview === null ? null : (
          <section className={styles.preview} aria-labelledby="restore-preview-title">
            <h3 id="restore-preview-title">Validated restore preview</h3>
            <dl className={styles.metadata}>
              <dt>Version</dt>
              <dd>Backup schema {preview.schemaVersion}</dd>
              <dt>SHA-256 checksum</dt>
              <dd>
                <code className={styles.checksum}>{preview.checksumSha256}</code>
              </dd>
              <dt>Replacement impact</dt>
              <dd>
                {preview.targetHasData
                  ? "This restore will replace the whole existing local user dataset."
                  : "The current local user dataset is empty."}
              </dd>
            </dl>
            <ul className={styles.counts} aria-label="Validated backup record counts">
              <li>{countText(preview.counts.assets, "asset")}</li>
              <li>{countText(preview.counts.watchlistItems, "watchlist item")}</li>
              <li>{countText(preview.counts.ledgerEvents, "ledger event")}</li>
              <li>{countText(preview.counts.theses, "thesis", "theses")}</li>
              <li>{countText(preview.counts.personalTargets, "personal target")}</li>
              <li>{countText(preview.counts.importBatches, "import batch", "import batches")}</li>
            </ul>
            {preview.replacementConfirmationRequired ? (
              <label className={styles.acknowledgment}>
                <input
                  type="checkbox"
                  checked={controller.replacementAcknowledged}
                  disabled={busy || controller.result !== null}
                  onChange={(event) => controller.setReplacementAcknowledged(event.target.checked)}
                />
                <span>
                  I understand this will replace existing user data with the validated backup as one
                  whole-dataset operation.
                </span>
              </label>
            ) : null}
          </section>
        )}

        {controller.result === null ? null : (
          <p className={styles.result} role="status" aria-live="polite">
            Backup restored atomically. A local safety copy was created first.
          </p>
        )}
      </Dialog>
    </>
  );
}
