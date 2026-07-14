"use client";

import { useRef, useState, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import type { ImportMode } from "@/lib/client/contracts/imports";

import type { ImportWorkflowController } from "./use-import-workflow";
import styles from "./import-workspace.module.css";

const MAX_CSV_BYTES = 1_048_576;

export function ImportSourcePanel({
  workflow,
  sourceRef,
}: Readonly<{
  workflow: ImportWorkflowController;
  sourceRef: RefObject<HTMLTextAreaElement | null>;
}>) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const previewing = workflow.busy === "PREVIEW";

  const chooseFile = async (file: File | undefined) => {
    if (file === undefined) return;
    setFileError(null);
    try {
      if (file.size > MAX_CSV_BYTES) throw new TypeError("CSV files are limited to 1 MiB.");
      const bytes = await file.arrayBuffer();
      const csvText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      workflow.setCsvSource(csvText, file.name);
    } catch (caught) {
      setFileError(
        caught instanceof TypeError
          ? caught.message
          : "The selected file could not be read as a bounded UTF-8 CSV.",
      );
    }
  };

  return (
    <section className={styles.stagePanel} aria-label="Import source">
      <header className={styles.stageHeader}>
        <div>
          <p className={styles.eyebrow}>Source</p>
          <h2>Choose the exact CSV source</h2>
        </div>
        <span>Preview is non-mutating</span>
      </header>
      <p className={styles.helpText}>
        Upload or paste UTF-8 CSV content. The exact in-memory text is reused at confirmation and is
        never written to the URL or browser storage.
      </p>

      <form
        className={styles.sourceForm}
        onSubmit={(event) => {
          event.preventDefault();
          void workflow.requestPreview();
        }}
      >
        <div className={styles.sourceToolbar}>
          <input
            ref={fileInput}
            className="sr-only"
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => void chooseFile(event.target.files?.[0])}
          />
          <Button disabled={previewing} onClick={() => fileInput.current?.click()}>
            Choose CSV file
          </Button>
          <span>{workflow.source.fileName ?? "No file selected — paste CSV below"}</span>
        </div>

        {fileError === null ? null : <p role="alert">{fileError}</p>}

        <Field
          label="CSV content"
          htmlFor="desktop-import-csv"
          hint="Required header: symbol,shares,avg_cost,date,notes,asset_type"
        >
          <Textarea
            ref={sourceRef}
            id="desktop-import-csv"
            autoFocus
            rows={14}
            maxLength={MAX_CSV_BYTES}
            spellCheck={false}
            value={workflow.source.csvText}
            disabled={previewing}
            placeholder="symbol,shares,avg_cost,date,notes,asset_type"
            onChange={(event) => workflow.setCsvSource(event.target.value, null)}
            onPaste={(event) => {
              const pastedText = event.clipboardData.getData("text");
              if (pastedText.length === 0) return;
              event.preventDefault();
              workflow.setCsvSource(pastedText, null);
            }}
          />
        </Field>

        <div className={styles.sourceOptions}>
          <Field label="Import mode" htmlFor="desktop-import-mode">
            <Select
              id="desktop-import-mode"
              value={workflow.source.mode}
              disabled={previewing}
              onChange={(event) => workflow.setMode(event.target.value as ImportMode)}
            >
              <option value="ADD_NEW_ONLY">Add new positions; skip existing positions</option>
              <option value="RESET_MATCHING">Reset matching positions with snapshots</option>
            </Select>
          </Field>
          <Field
            label="Date interpretation timezone"
            htmlFor="desktop-import-timezone"
            hint="Blank dates receive one shared confirmation timestamp."
          >
            <Input
              id="desktop-import-timezone"
              required
              maxLength={100}
              value={workflow.source.timezone}
              disabled={previewing}
              onChange={(event) => workflow.setTimezone(event.target.value)}
            />
          </Field>
        </div>

        {workflow.error === null ? null : (
          <p className={styles.error} role="alert">
            {workflow.error}
          </p>
        )}

        <div className={styles.stickyActions}>
          <span>Nothing is written until the final confirmation succeeds atomically.</span>
          <Button
            variant="primary"
            type="submit"
            disabled={previewing || workflow.source.csvText.length === 0}
          >
            {previewing ? "Previewing…" : "Preview import"}
          </Button>
        </div>
      </form>
    </section>
  );
}
