"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatMoney } from "@/lib/presentation/numbers";

import type { ImportWorkflowController } from "./use-import-workflow";
import styles from "./import-workspace.module.css";

export function ImportResult({ workflow }: Readonly<{ workflow: ImportWorkflowController }>) {
  const result = workflow.result;
  if (result === null) return null;

  return (
    <section className={styles.stagePanel} aria-label="Import result">
      <header className={styles.stageHeader}>
        <div>
          <p className={styles.eyebrow}>Result</p>
          <h2>Import completed locally</h2>
        </div>
        <StatusBadge tone="positive">Succeeded</StatusBadge>
      </header>

      <div className={styles.resultSummary} role="status" aria-live="polite">
        <strong>One atomic transaction completed.</strong>
        <p>
          {result.snapshotCount} snapshots · {result.watchlistMembershipCount} watchlist memberships
          · {result.skippedCount} skipped · {result.resetCount} reset.
        </p>
        <p>
          Position snapshots establish inventory baselines. Snapshots do not record realized
          results; recorded sell results remain unchanged.
        </p>
      </div>

      <dl className={styles.resultFacts}>
        <div>
          <dt>Accepted rows</dt>
          <dd>{result.acceptedCount}</dd>
        </div>
        <div>
          <dt>Data rows</dt>
          <dd>{result.dataRowCount}</dd>
        </div>
        <div>
          <dt>Buy events</dt>
          <dd>{result.buyCount}</dd>
        </div>
        <div>
          <dt>Sell events</dt>
          <dd>{result.sellCount}</dd>
        </div>
      </dl>

      <section className={styles.nativeBasis} aria-labelledby="import-native-basis-title">
        <h3 id="import-native-basis-title">Authoritative native cost basis</h3>
        {result.nativeCostBasisByCurrency.length === 0 ? (
          <p>No new native cost basis was recorded.</p>
        ) : (
          <ul>
            {result.nativeCostBasisByCurrency.map((entry) => (
              <li key={entry.currency}>
                <strong>{entry.currency}</strong>
                <span title={entry.amount}>{formatMoney(entry.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={styles.stickyActions}>
        <Button onClick={workflow.reset}>Import another source</Button>
        <span>The source and confirmation authority are discarded when this workflow resets.</span>
        <Link className={styles.portfolioLink} href="/portfolio">
          Return to Portfolio
        </Link>
      </div>
    </section>
  );
}
