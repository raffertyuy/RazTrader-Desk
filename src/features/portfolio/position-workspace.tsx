"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";

import { AsyncRegion } from "@/components/ui/async-region";
import { Button } from "@/components/ui/button";
import { ChangeValue } from "@/features/market-data/change-value";
import { ExtendedSession } from "@/features/market-data/extended-session";
import { MoneyValue } from "@/features/market-data/money-value";
import {
  providerStatusFromRegionKinds,
  useProviderStatusReport,
} from "@/features/market-data/presentation-context";
import { LedgerTable } from "@/features/ledger/ledger-table";
import { useLedger } from "@/features/ledger/use-ledger";
import { TargetsTable } from "@/features/planning/targets-table";
import { ThesisPanel } from "@/features/planning/thesis-panel";
import { usePositionPlan } from "@/features/planning/use-position-plan";
import { usePreferences } from "@/features/preferences/use-preferences";
import { FinancialChart } from "@/features/research/chart/financial-chart";
import { FundamentalsPanel } from "@/features/research/fundamentals-panel";
import { useAssetResearch } from "@/features/research/use-asset-research";
import type { RefreshSection } from "@/lib/client/contracts/market-data";
import { formatQuantity } from "@/lib/presentation/numbers";

import { PositionRail } from "./position-rail";
import styles from "./position-workspace.module.css";
import { usePosition } from "./use-position";

function retry(
  retrySection: (section: RefreshSection) => void | Promise<void>,
  section: RefreshSection,
) {
  return () => void retrySection(section);
}

export function PositionWorkspace({ assetId }: Readonly<{ assetId: string }>) {
  const router = useRouter();
  const preferences = usePreferences();
  const selectedRefreshSeconds = preferences.data?.selectedRefreshSeconds;
  const position = usePosition(assetId, selectedRefreshSeconds);
  const ledger = useLedger(assetId, { onChanged: position.invalidateProjections });
  const plan = usePositionPlan(assetId);
  const research = useAssetResearch(assetId, selectedRefreshSeconds);
  const researchStates = [
    research.quote,
    research.chart,
    research.fundamentals,
    research.analystTarget,
  ] as const;
  useProviderStatusReport(
    `position:${assetId}`,
    providerStatusFromRegionKinds(researchStates.map((state) => state.kind)),
  );

  if (position.data === undefined) {
    return (
      <section className={styles.resourceState} role="region" aria-label="Position workspace">
        <h1>{position.isLoading ? "Loading position…" : "Position unavailable"}</h1>
        <p>
          {position.isLoading
            ? "Projecting the selected position from its ordered local ledger."
            : "The selected current position could not be projected."}
        </p>
        {position.error === undefined ? null : (
          <Button onClick={() => void position.mutate()}>Try again</Button>
        )}
      </section>
    );
  }

  const current = position.data.position;
  return (
    <section className={styles.workspace} aria-labelledby="position-title">
      <header className={styles.header}>
        <div>
          <p>Native position authority</p>
          <h1 id="position-title">{current.asset.displaySymbol}</h1>
          <span>
            {current.asset.name ?? current.asset.providerSymbol} ·{" "}
            {current.asset.exchangeName ?? "Exchange unavailable"} · {current.currency}
          </span>
        </div>
        <Button
          disabled={research.isRefreshing}
          onClick={() => void research.refresh()}
          aria-label="Refresh position market research"
        >
          <RefreshCw size={16} aria-hidden="true" />
          {research.isRefreshing ? "Refreshing…" : "Refresh research"}
        </Button>
      </header>

      <section className={styles.metrics} role="region" aria-label="Position metrics">
        <div>
          <span>Quantity</span>
          <strong>{formatQuantity(current.quantity)}</strong>
        </div>
        <div>
          <span>Average cost</span>
          <strong>
            <MoneyValue
              value={current.averageUnitCost}
              currency={current.currency}
              kind="price"
              assetType={current.asset.assetType}
            />
          </strong>
        </div>
        <div>
          <span>Cost basis</span>
          <strong>
            <MoneyValue value={current.costBasis} currency={current.currency} />
          </strong>
        </div>
        <div>
          <span>Market value</span>
          <strong>
            <MoneyValue value={current.marketValue} currency={current.currency} />
          </strong>
        </div>
        <div>
          <span>Unrealized result</span>
          <strong className={styles.resultValue}>
            <ChangeValue
              value={current.unrealizedResult}
              percent={current.unrealizedResultPercent}
              currency={current.currency}
            />
          </strong>
        </div>
        <div>
          <span>Realized result</span>
          <strong className={styles.resultValue}>
            <ChangeValue value={current.realizedResult} currency={current.currency} />
          </strong>
        </div>
        <div>
          <span>Daily movement</span>
          <strong className={styles.resultValue}>
            <ChangeValue value={current.dailyMovement} currency={current.currency} />
          </strong>
        </div>
      </section>

      <div
        className={styles.split}
        data-testid="position-ledger-planning-split"
        aria-label="Position audit and intelligence workspace"
      >
        <div className={styles.auditColumn}>
          <LedgerTable
            controller={ledger}
            asset={current.asset}
            position={current}
            onNavigate={(href) => router.push(href)}
          />
        </div>

        <aside className={styles.intelligence} aria-label="Position intelligence">
          <section className={styles.marketEvidence} aria-label="Position market evidence">
            <header className={styles.panelHeading}>
              <div>
                <p>Provider-sourced</p>
                <h2>Market evidence</h2>
              </div>
              <span>{research.isRefreshing ? "Refreshing matching asset…" : "Selected asset"}</span>
            </header>

            <AsyncRegion
              label="Position quote"
              state={research.quote}
              emptyMessage="No quote is available for this position."
              onRetry={retry(research.retrySection, "QUOTE")}
            >
              {({ data }) => (
                <div className={styles.quoteStrip}>
                  <div>
                    <span>Last price</span>
                    <strong>
                      <MoneyValue
                        value={data.regularMarketPrice}
                        currency={data.currency}
                        kind="price"
                        assetType={current.asset.assetType}
                      />
                    </strong>
                  </div>
                  <div>
                    <span>Regular move</span>
                    <strong>
                      <ChangeValue
                        value={data.regularMarketChange}
                        percent={data.regularMarketChangePercent}
                        currency={data.currency}
                        kind="price"
                        assetType={current.asset.assetType}
                      />
                    </strong>
                  </div>
                  <div>
                    <span>Extended session</span>
                    <ExtendedSession
                      extended={data.extended}
                      assetType={current.asset.assetType}
                      currency={data.currency}
                      compact
                    />
                  </div>
                </div>
              )}
            </AsyncRegion>

            <AsyncRegion
              label="Position price chart"
              state={research.chart}
              emptyMessage="No chart history is available for this position."
              onRetry={retry(research.retrySection, "CHART")}
            >
              {({ data }) => (
                <div className={styles.chartPanel}>
                  <div className={styles.chartHeading}>
                    <strong>Price &amp; technicals</strong>
                    <span>
                      {data.bars.length} bars · {data.interval}
                    </span>
                  </div>
                  <FinancialChart
                    chart={data}
                    assetType={current.asset.assetType}
                    range={research.range}
                    interval={research.interval}
                    active={research.active}
                    onRange={research.setRange}
                    onInterval={research.setInterval}
                    onToggle={research.toggleIndicator}
                    compact
                    height={360}
                  />
                </div>
              )}
            </AsyncRegion>

            <div className={styles.factsPanel}>
              <FundamentalsPanel
                state={research.fundamentals}
                assetType={current.asset.assetType}
                onRetry={retry(research.retrySection, "FUNDAMENTALS")}
              />
            </div>
          </section>

          <section className={styles.planning} role="region" aria-label="Position planning">
            <ThesisPanel plan={plan} />
            <TargetsTable plan={plan} currency={current.currency} />
            <PositionRail
              analystTarget={research.analystTarget}
              onRetry={() => void research.retrySection("ANALYST_TARGETS")}
            />
          </section>
        </aside>
      </div>
    </section>
  );
}
