"use client";

import {
  AsyncRegion,
  type AsyncRegionState,
  type ProvenanceView,
} from "@/components/ui/async-region";
import { MissingValue, MoneyValue } from "@/features/market-data/money-value";
import type { AnalystTargetDto } from "@/lib/client/contracts/market-data";

import planningStyles from "@/features/planning/planning.module.css";

function AnalystMoney({
  value,
  currency,
}: Readonly<{ value: AnalystTargetDto["mean"]; currency: string | null }>) {
  return currency === null ? (
    <MissingValue />
  ) : (
    <MoneyValue value={value} currency={currency} kind="price" />
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeProvenance(value: unknown): ProvenanceView | undefined {
  if (!isRecord(value) || typeof value.sourceLabel !== "string") return undefined;
  if (typeof value.sourceClass === "string" && typeof value.freshness === "string") {
    return value as unknown as ProvenanceView;
  }

  const provider = typeof value.provider === "string" ? value.provider : "";
  return {
    sourceLabel: value.sourceLabel,
    sourceObservedAt: typeof value.sourceTimestamp === "string" ? value.sourceTimestamp : null,
    retrievedAt: typeof value.retrievedAt === "string" ? value.retrievedAt : null,
    lastSuccessAt: typeof value.lastSuccessfulAt === "string" ? value.lastSuccessfulAt : null,
    session: typeof value.session === "string" ? value.session : null,
    freshness: typeof value.state === "string" ? value.state : "UNKNOWN",
    sourceClass: provider === "FIXTURE" ? "fixture" : "providerCache",
  };
}

function normalizeAnalystState(
  state: AsyncRegionState<AnalystTargetDto>,
): AsyncRegionState<AnalystTargetDto> {
  if (!("provenance" in state) || state.provenance === undefined) return state;
  return { ...state, provenance: normalizeProvenance(state.provenance) };
}

export function PositionRail({
  analystTarget,
  onRetry,
}: Readonly<{
  analystTarget: AsyncRegionState<AnalystTargetDto>;
  onRetry: () => void;
}>) {
  return (
    <AsyncRegion
      label="Provider analyst facts"
      state={normalizeAnalystState(analystTarget)}
      emptyMessage="No provider analyst consensus is available."
      onRetry={onRetry}
    >
      {({ data }) => (
        <div className={planningStyles.panel}>
          <header className={planningStyles.header}>
            <div>
              <p className={planningStyles.sourceLabel}>Provider-sourced</p>
              <h2>Provider analyst facts</h2>
            </div>
          </header>
          <dl className={planningStyles.analystGrid}>
            <div>
              <dt>Consensus mean</dt>
              <dd>
                <AnalystMoney value={data.mean} currency={data.currency} />
              </dd>
            </div>
            <div>
              <dt>Median</dt>
              <dd>
                <AnalystMoney value={data.median} currency={data.currency} />
              </dd>
            </div>
            <div>
              <dt>Low</dt>
              <dd>
                <AnalystMoney value={data.low} currency={data.currency} />
              </dd>
            </div>
            <div>
              <dt>High</dt>
              <dd>
                <AnalystMoney value={data.high} currency={data.currency} />
              </dd>
            </div>
          </dl>
          <p className={planningStyles.metadata}>
            {data.analystCount === null
              ? "Analyst count unavailable"
              : `${data.analystCount} analysts`}
            {data.horizon === null ? "" : ` · ${data.horizon}`}
          </p>
          <p className={planningStyles.metadata}>
            {data.asOf === null ? "Analyst observation time unavailable" : `As of ${data.asOf}`}
          </p>
        </div>
      )}
    </AsyncRegion>
  );
}
