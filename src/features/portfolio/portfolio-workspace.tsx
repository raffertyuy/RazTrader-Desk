"use client";

import Link from "next/link";
import { useSWRConfig } from "swr";

import { BackupRestoreDialog } from "@/features/data-management/backup-restore-dialog";
import {
  providerStatusFromCaches,
  useProviderStatusReport,
} from "@/features/market-data/presentation-context";

import { CurrencyBreakdown } from "./currency-breakdown";
import styles from "./portfolio-workspace.module.css";
import { PortfolioSummaryStrip } from "./portfolio-summary-strip";
import { PositionsTable } from "./positions-table";
import { usePortfolio } from "./use-portfolio";

export function PortfolioWorkspace() {
  const portfolio = usePortfolio();
  const { mutate: mutateCache } = useSWRConfig();
  const snapshot = portfolio.data;
  const providerStatus = providerStatusFromCaches([
    ...(snapshot?.positions.map((position) => position.quote.cache) ?? []),
    ...(snapshot?.baseAggregate.conversions.map((conversion) => conversion.cache) ?? []),
  ]);
  useProviderStatusReport("portfolio", providerStatus);

  const invalidateAfterRestore = async () => {
    await mutateCache((key) => typeof key === "string" && key.startsWith("/api/v1/"), undefined, {
      revalidate: true,
    });
  };

  const status = portfolio.isLoading
    ? ({ kind: "loading", label: "Projecting your exact local portfolio…" } as const)
    : portfolio.error === undefined
      ? undefined
      : ({
          kind: "error",
          message: "The local portfolio could not be projected.",
          onRetry: () => void portfolio.mutate(),
        } as const);

  return (
    <section className={styles.workspace} aria-labelledby="portfolio-title">
      <header className={styles.heading}>
        <div>
          <p>Exact local ledger</p>
          <h1 id="portfolio-title">Portfolio</h1>
          <span>Ordered ledger projection with native-currency authority.</span>
        </div>
        <div className={styles.headingActions}>
          <BackupRestoreDialog onRestored={invalidateAfterRestore} />
          <Link className={styles.importLink} href="/portfolio/import">
            Import positions
          </Link>
        </div>
      </header>
      {snapshot === undefined ? null : (
        <>
          <PortfolioSummaryStrip aggregate={snapshot.baseAggregate} />
          <CurrencyBreakdown
            subtotals={snapshot.nativeSubtotals}
            conversions={snapshot.baseAggregate.conversions}
          />
        </>
      )}
      <PositionsTable positions={snapshot?.positions ?? []} status={status} />
    </section>
  );
}
