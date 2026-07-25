"use client";

import { Plus, RefreshCw, Trash2 } from "lucide-react";

import { AsyncRegion } from "@/components/ui/async-region";
import { Button } from "@/components/ui/button";
import { ChangeValue } from "@/features/market-data/change-value";
import { ExtendedSession } from "@/features/market-data/extended-session";
import { MoneyValue } from "@/features/market-data/money-value";
import { useMarketWorkspace } from "@/features/market-workspace/market-workspace-context";
import {
  providerStatusFromRegionKinds,
  useProviderStatusReport,
} from "@/features/market-data/presentation-context";
import { usePreferences } from "@/features/preferences/use-preferences";
import type { RefreshSection } from "@/lib/client/contracts/market-data";

import { AnalystTargetsPanel, EarningsPanel } from "./analyst-earnings-panel";
import { FinancialChart } from "./chart/financial-chart";
import { DividendPanel } from "./dividend-panel";
import { FundamentalsPanel } from "./fundamentals-panel";
import { NewsPanel } from "./news-panel";
import styles from "./research-workspace.module.css";
import { useAssetResearch } from "./use-asset-research";

function retry(
  retrySection: (section: RefreshSection) => void | Promise<void>,
  section: RefreshSection,
) {
  return () => void retrySection(section);
}

export function AssetResearchWorkspace({ assetId }: Readonly<{ assetId: string }>) {
  const preferences = usePreferences();
  const research = useAssetResearch(assetId, preferences.data?.selectedRefreshSeconds);
  const { manualWatchlistItems, busyOperation, addToWatchlist, removeFromWatchlist } =
    useMarketWorkspace();
  const states = [
    research.quote,
    research.chart,
    research.fundamentals,
    research.analystTarget,
    research.earnings,
    research.dividends,
    research.news,
  ] as const;
  useProviderStatusReport(
    `research:${assetId}`,
    providerStatusFromRegionKinds(states.map((state) => state.kind)),
  );
  if (research.asset === undefined) {
    const loading = research.quote.kind === "initialLoading";
    return (
      <section className={styles.resourceState} role="region" aria-label="Asset research">
        <h1>{loading ? "Loading asset research…" : "Asset research unavailable"}</h1>
        <p>
          {loading
            ? "Opening the selected asset through the local research boundary."
            : "The selected asset could not be loaded through the local server."}
        </p>
        {loading ? null : (
          <Button onClick={() => void research.retrySection("QUOTE")}>Try again</Button>
        )}
      </section>
    );
  }
  const asset = research.asset;
  const refreshing = research.isRefreshing || states.some((state) => state.kind === "refreshing");
  const membership = manualWatchlistItems.find((item) => item.asset.id === assetId);
  const membershipBusy =
    busyOperation === `addWatchlist:${assetId}` || busyOperation === `removeWatchlist:${assetId}`;

  return (
    <section
      className={styles.workspace}
      role="region"
      aria-label={`${asset.displaySymbol} asset research`}
    >
      <header className={styles.header}>
        <div>
          <div className={styles.classification}>
            <span>{asset.assetType.replaceAll("_", " ")} research</span>
            <strong data-membership={membership === undefined ? "non-member" : "member"}>
              {membership === undefined ? "Not in Watchlist" : "Watchlist member"}
            </strong>
          </div>
          <h1>{asset.displaySymbol}</h1>
          <span>
            {asset.name ?? asset.providerSymbol} · {asset.exchangeName ?? "Exchange unavailable"} ·{" "}
            {asset.nativeCurrency}
          </span>
        </div>
        <div className={styles.headerActions}>
          {membership === undefined ? (
            <Button
              variant="primary"
              disabled={busyOperation !== null}
              onClick={() => void addToWatchlist(assetId, asset.displaySymbol)}
            >
              <Plus size={16} aria-hidden="true" />
              {membershipBusy ? "Adding…" : "Add to Watchlist"}
            </Button>
          ) : (
            <Button
              variant="quiet"
              disabled={busyOperation !== null}
              onClick={() => void removeFromWatchlist(membership)}
            >
              <Trash2 size={16} aria-hidden="true" />
              {membershipBusy ? "Removing…" : "Remove"}
            </Button>
          )}
          <Button
            aria-label="Refresh research"
            disabled={refreshing || busyOperation !== null}
            onClick={() => void research.refresh()}
          >
            <RefreshCw size={16} aria-hidden="true" />
            {refreshing ? "Refreshing…" : "Refresh research"}
          </Button>
        </div>
      </header>

      <AsyncRegion
        label="Quote and provenance"
        state={research.quote}
        emptyMessage="No quote is available for this asset."
        onRetry={retry(research.retrySection, "QUOTE")}
      >
        {({ data }) => (
          <div className={styles.quoteStrip}>
            <div>
              <span className={styles.quoteLabel}>Last available price</span>
              <strong>
                <MoneyValue
                  value={data.regularMarketPrice}
                  currency={data.currency}
                  kind="price"
                  assetType={asset.assetType}
                />
              </strong>
            </div>
            <div>
              <span className={styles.quoteLabel}>Regular move</span>
              <strong>
                <ChangeValue
                  value={data.regularMarketChange}
                  percent={data.regularMarketChangePercent}
                  currency={data.currency}
                  kind="price"
                  assetType={asset.assetType}
                />
              </strong>
            </div>
            <div>
              <span className={styles.quoteLabel}>Extended session</span>
              <ExtendedSession
                extended={data.extended}
                assetType={asset.assetType}
                currency={data.currency}
                compact
              />
            </div>
          </div>
        )}
      </AsyncRegion>

      <section className={styles.primary} aria-label="Primary research">
        <AsyncRegion
          label="Price chart"
          state={research.chart}
          emptyMessage="No chart history is available."
          onRetry={retry(research.retrySection, "CHART")}
        >
          {({ data }) => (
            <div className={styles.chartPanel}>
              <div className={styles.panelHeading}>
                <div>
                  <p>Raw price basis</p>
                  <h2>Price &amp; technicals</h2>
                </div>
                <span>
                  {data.bars.length} bars · {data.interval}
                </span>
              </div>
              <FinancialChart
                chart={data}
                assetType={asset.assetType}
                range={research.range}
                interval={research.interval}
                active={research.active}
                onRange={research.setRange}
                onInterval={research.setInterval}
                onToggle={research.toggleIndicator}
                height={420}
              />
            </div>
          )}
        </AsyncRegion>

        <aside className={styles.facts} aria-label="Research facts">
          <FundamentalsPanel
            state={research.fundamentals}
            assetType={asset.assetType}
            onRetry={retry(research.retrySection, "FUNDAMENTALS")}
          />
        </aside>
      </section>

      <section className={styles.evidence} aria-label="Research evidence">
        <div className={styles.evidenceColumn}>
          <AnalystTargetsPanel
            state={research.analystTarget}
            assetType={asset.assetType}
            onRetry={retry(research.retrySection, "ANALYST_TARGETS")}
          />
          <DividendPanel
            state={research.dividends}
            onRetry={retry(research.retrySection, "DIVIDENDS")}
          />
        </div>
        <div className={styles.evidenceColumn}>
          <EarningsPanel
            state={research.earnings}
            onRetry={retry(research.retrySection, "EARNINGS")}
          />
          <NewsPanel state={research.news} onRetry={retry(research.retrySection, "NEWS")} />
        </div>
      </section>
    </section>
  );
}
