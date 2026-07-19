"use client";

import { AsyncRegion, type AsyncRegionState } from "@/components/ui/async-region";
import { MarketDataTimestamp } from "@/features/market-data/provenance";
import type {
  AnalystTargetDto,
  AssetType,
  EarningsEventDto,
} from "@/lib/client/contracts/market-data";
import { formatPrice } from "@/lib/presentation/numbers";

import styles from "./research-workspace.module.css";

function valueOrUnavailable(value: string | number | null): string {
  return value === null ? "Unavailable" : String(value);
}

export function AnalystTargetsPanel({
  state,
  onRetry,
  assetType,
}: Readonly<{
  state: AsyncRegionState<AnalystTargetDto>;
  onRetry: () => void;
  assetType: AssetType;
}>) {
  return (
    <AsyncRegion
      label="Analyst targets"
      state={state}
      emptyMessage="No analyst targets are available."
      onRetry={onRetry}
    >
      {({ data }) => (
        <div className={styles.panelContents}>
          <h2>Analyst targets</h2>
          <dl className={styles.compactGrid}>
            <div>
              <dt>Low</dt>
              <dd>
                {data.low === null
                  ? "Unavailable"
                  : formatPrice(data.low, { assetType, currency: data.currency ?? undefined })}
              </dd>
            </div>
            <div>
              <dt>Mean</dt>
              <dd>
                {data.mean === null
                  ? "Unavailable"
                  : formatPrice(data.mean, { assetType, currency: data.currency ?? undefined })}
              </dd>
            </div>
            <div>
              <dt>Median</dt>
              <dd>
                {data.median === null
                  ? "Unavailable"
                  : formatPrice(data.median, { assetType, currency: data.currency ?? undefined })}
              </dd>
            </div>
            <div>
              <dt>High</dt>
              <dd>
                {data.high === null
                  ? "Unavailable"
                  : formatPrice(data.high, { assetType, currency: data.currency ?? undefined })}
              </dd>
            </div>
            <div>
              <dt>Analysts</dt>
              <dd>{valueOrUnavailable(data.analystCount)}</dd>
            </div>
            <div>
              <dt>Currency</dt>
              <dd>{valueOrUnavailable(data.currency)}</dd>
            </div>
          </dl>
          <p className={styles.metaLine}>
            {data.source} · {data.horizon ?? "Horizon unavailable"}
          </p>
        </div>
      )}
    </AsyncRegion>
  );
}

export function EarningsPanel({
  state,
  onRetry,
}: Readonly<{
  state: AsyncRegionState<{ readonly events: readonly EarningsEventDto[] }>;
  onRetry: () => void;
}>) {
  return (
    <AsyncRegion
      label="Earnings"
      state={state}
      emptyMessage="No earnings dates are available."
      onRetry={onRetry}
    >
      {({ data }) => (
        <div className={styles.panelContents}>
          <h2>Earnings</h2>
          <ul className={styles.eventList}>
            {data.events.map((event) => (
              <li key={`${event.date}:${String(event.isEstimate)}`}>
                <MarketDataTimestamp label="Earnings date" value={event.date} />
                <span>{event.isEstimate === true ? "Estimate" : "Reported"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </AsyncRegion>
  );
}
