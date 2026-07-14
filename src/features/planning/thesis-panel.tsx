"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { SafeMarkdown } from "@/components/ui/safe-markdown";

import { ThesisEditorDrawer } from "./planning-editors";
import styles from "./planning.module.css";
import type { PositionPlanController } from "./use-position-plan";

function MarkdownField({ title, value }: Readonly<{ title: string; value: string | null }>) {
  if (value === null) return null;
  return (
    <div>
      <h3>{title}</h3>
      <SafeMarkdown markdown={value} />
    </div>
  );
}

export function ThesisPanel({ plan }: Readonly<{ plan: PositionPlanController }>) {
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const thesis = plan.thesis;

  return (
    <section className={styles.panel} role="region" aria-label="Investor thesis">
      <header className={styles.header}>
        <div>
          <p className={styles.sourceLabel}>User-entered</p>
          <h2>Investor thesis</h2>
        </div>
        <Button
          ref={openerRef}
          type="button"
          disabled={thesis === undefined}
          onClick={() => setOpen(true)}
        >
          {thesis === null ? "Create investor thesis" : "Edit investor thesis"}
        </Button>
      </header>

      {plan.thesisLoading && thesis === undefined ? (
        <p className={styles.empty} role="status">
          Loading investor thesis…
        </p>
      ) : plan.thesisError !== undefined && thesis === undefined ? (
        <div className={styles.error} role="alert">
          The investor thesis could not be read.
          <Button type="button" onClick={() => void plan.reloadThesis()}>
            Try again
          </Button>
        </div>
      ) : thesis === null || thesis === undefined ? (
        <p className={styles.empty}>No investor thesis recorded.</p>
      ) : (
        <div className={styles.thesisSections}>
          <MarkdownField title="Entry rationale" value={thesis.entryRationaleMarkdown} />
          <MarkdownField title="Fundamental thesis" value={thesis.fundamentalThesisMarkdown} />
          <MarkdownField title="Technical setup" value={thesis.technicalSetupMarkdown} />
          <MarkdownField title="Risks" value={thesis.risksMarkdown} />
          <MarkdownField title="Exit conditions" value={thesis.exitConditionsMarkdown} />
          <MarkdownField
            title="Invalidation conditions"
            value={thesis.invalidationConditionsMarkdown}
          />
          <p className={styles.metadata}>
            {thesis.intendedHoldingPeriod ?? "Holding period not recorded"} · Review{" "}
            {thesis.reviewDate ?? "not scheduled"}
          </p>
        </div>
      )}

      {open && thesis !== undefined ? (
        <ThesisEditorDrawer
          open
          thesis={thesis}
          returnFocusRef={openerRef}
          onOpenChange={setOpen}
          onSave={plan.saveThesis}
          onReloadLatest={plan.reloadThesis}
        />
      ) : null}
    </section>
  );
}
