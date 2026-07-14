"use client";

import Link from "next/link";
import { useRef, useSyncExternalStore } from "react";

import { DirtyNavigationProvider } from "@/components/workspace/dirty-navigation-provider";

import { ImportConfirmation } from "./import-confirmation";
import { ImportPreviewTable } from "./import-preview-table";
import { ImportResult } from "./import-result";
import { ImportSourcePanel } from "./import-source-panel";
import styles from "./import-workspace.module.css";
import { useImportWorkflow, type ImportStage } from "./use-import-workflow";

const stages: ReadonlyArray<{ readonly value: ImportStage; readonly label: string }> = [
  { value: "SOURCE", label: "Source" },
  { value: "PREVIEW", label: "Preview" },
  { value: "CONFIRM", label: "Confirm" },
  { value: "RESULT", label: "Result" },
];

function subscribeNavigationType(): () => void {
  return () => undefined;
}

function navigationWasReloaded(): boolean {
  const navigation = performance.getEntriesByType("navigation").at(-1) as
    PerformanceNavigationTiming | undefined;
  return navigation?.type === "reload";
}

export function ImportWorkspace() {
  const workflow = useImportWorkflow();
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const showReloadNotice = useSyncExternalStore(
    subscribeNavigationType,
    navigationWasReloaded,
    () => false,
  );
  const currentStageIndex = stages.findIndex((stage) => stage.value === workflow.stage);

  return (
    <DirtyNavigationProvider
      dirty={workflow.dirty}
      draftKind="importSource"
      focusTargetRef={sourceRef}
      onDiscard={workflow.reset}
      onNavigate={(href) => window.location.assign(href)}
    >
      <section className={styles.workspace} aria-labelledby="portfolio-import-title">
        <header className={styles.workspaceHeader}>
          <div>
            <p className={styles.eyebrow}>Portfolio data workflow</p>
            <h1 id="portfolio-import-title">Import positions</h1>
            <span>Preview exact snapshots before one bounded local transaction.</span>
          </div>
          <Link className={styles.portfolioLink} href="/portfolio">
            Return to Portfolio
          </Link>
        </header>

        {showReloadNotice ? (
          <div className={styles.reloadNotice} role="status">
            <p>The previous import preview could not be restored safely.</p>
            <p>Choose the source again.</p>
          </div>
        ) : null}

        <div className={styles.workflowLayout}>
          <nav className={styles.stageRail} aria-label="Import stages">
            <ol>
              {stages.map((stage, index) => (
                <li
                  key={stage.value}
                  className={
                    index === currentStageIndex
                      ? styles.currentStage
                      : index < currentStageIndex
                        ? styles.completedStage
                        : undefined
                  }
                >
                  <span className={styles.stageNumber} aria-hidden="true">
                    {index + 1}
                  </span>
                  <span aria-current={index === currentStageIndex ? "step" : undefined}>
                    {stage.label}
                  </span>
                </li>
              ))}
            </ol>
            <p>
              Only Source is reloadable. CSV text, preview claims, decisions, and confirmation
              authority remain in memory.
            </p>
          </nav>

          <div className={styles.stageCanvas}>
            {workflow.stage === "SOURCE" ? (
              <ImportSourcePanel workflow={workflow} sourceRef={sourceRef} />
            ) : null}
            {workflow.stage === "PREVIEW" ? <ImportPreviewTable workflow={workflow} /> : null}
            {workflow.stage === "CONFIRM" ? <ImportConfirmation workflow={workflow} /> : null}
            {workflow.stage === "RESULT" ? <ImportResult workflow={workflow} /> : null}
          </div>
        </div>
      </section>
    </DirtyNavigationProvider>
  );
}
