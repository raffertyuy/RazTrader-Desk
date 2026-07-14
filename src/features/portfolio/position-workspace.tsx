"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { ChangeValue } from "@/features/market-data/change-value";
import {
  providerStatusFromCaches,
  useProviderStatusReport,
} from "@/features/market-data/presentation-context";
import { MoneyValue } from "@/features/market-data/money-value";
import { LedgerTable } from "@/features/ledger/ledger-table";
import { useLedger } from "@/features/ledger/use-ledger";
import { TargetsTable } from "@/features/planning/targets-table";
import { ThesisPanel } from "@/features/planning/thesis-panel";
import { usePositionPlan } from "@/features/planning/use-position-plan";
import { usePreferences } from "@/features/preferences/use-preferences";
import { useAssetResearch } from "@/features/research/use-asset-research";
import { formatQuantity } from "@/lib/presentation/numbers";

import { PositionRail } from "./position-rail";
import styles from "./position-workspace.module.css";
import { usePosition } from "./use-position";

export function PositionWorkspace({ assetId }: Readonly<{ assetId: string }>) {
  const preferences = usePreferences();
  const selectedRefreshSeconds = preferences.data?.selectedRefreshSeconds;
  const position = usePosition(assetId, selectedRefreshSeconds);
  const ledger = useLedger(assetId, { onChanged: position.invalidateProjections });
  const plan = usePositionPlan(assetId);
  const research = useAssetResearch(assetId, selectedRefreshSeconds);
  const quoteCache = position.data?.position.quote.cache;
  useProviderStatusReport(
    `position:${assetId}`,
    providerStatusFromCaches(quoteCache === undefined ? [] : [quoteCache]),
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
          <button type="button" onClick={() => void position.mutate()}>
            Try again
          </button>
        )}
      </section>
    );
  }

  const current = position.data.position;
  return (
    <section className={styles.workspace} aria-labelledby="position-title">
      <header className={styles.header}>
        <div>
          <Link className={styles.backLink} href="/portfolio">
            <ArrowLeft size={15} aria-hidden="true" /> Back to Portfolio
          </Link>
          <p>Native position authority</p>
          <h1 id="position-title">{current.asset.displaySymbol}</h1>
          <span>
            {current.asset.name ?? current.asset.providerSymbol} ·{" "}
            {current.asset.exchangeName ?? "Exchange unavailable"} · {current.currency}
          </span>
        </div>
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
        aria-label="Position ledger and planning workspace"
      >
        <LedgerTable controller={ledger} asset={current.asset} position={current} />
        <section className={styles.planning} role="region" aria-label="Position planning">
          <ThesisPanel plan={plan} />
          <TargetsTable plan={plan} currency={current.currency} />
          <PositionRail
            analystTarget={research.analystTarget}
            onRetry={() => void research.retrySection("ANALYST_TARGETS")}
          />
        </section>
      </div>
    </section>
  );
}
