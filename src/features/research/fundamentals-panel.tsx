"use client";

import { AsyncRegion, type AsyncRegionState } from "@/components/ui/async-region";
import type { FundamentalMetricsDto } from "@/lib/client/contracts/market-data";

import styles from "./research-workspace.module.css";

function ExactValue({ value, suffix }: Readonly<{ value: string | null; suffix?: string }>) {
  return value === null ? (
    <span aria-label="Unavailable">—</span>
  ) : (
    <span>{suffix === undefined ? value : `${value} ${suffix}`}</span>
  );
}

export function FundamentalsPanel({
  state,
  onRetry,
}: Readonly<{
  state: AsyncRegionState<FundamentalMetricsDto>;
  onRetry: () => void;
}>) {
  return (
    <AsyncRegion
      label="Fundamentals"
      state={state}
      emptyMessage="No fundamental metrics were returned."
      onRetry={onRetry}
    >
      {({ data }) => (
        <div className={styles.panelContents}>
          <h2>Market &amp; fundamentals</h2>
          <dl className={styles.metricList}>
            <div>
              <dt>Open</dt>
              <dd>
                <ExactValue value={data.open} suffix={data.currency ?? undefined} />
              </dd>
            </div>
            <div>
              <dt>Previous close</dt>
              <dd>
                <ExactValue value={data.previousClose} suffix={data.currency ?? undefined} />
              </dd>
            </div>
            <div>
              <dt>Day range</dt>
              <dd>
                <ExactValue value={data.dayLow} /> – <ExactValue value={data.dayHigh} />
              </dd>
            </div>
            <div>
              <dt>52-week range</dt>
              <dd>
                <ExactValue value={data.fiftyTwoWeekLow} /> –{" "}
                <ExactValue value={data.fiftyTwoWeekHigh} />
              </dd>
            </div>
            <div>
              <dt>Volume</dt>
              <dd>
                <ExactValue value={data.volume} />
              </dd>
            </div>
            <div>
              <dt>Average volume</dt>
              <dd>
                <ExactValue value={data.averageVolume} />
              </dd>
            </div>
            <div>
              <dt>Market capitalization</dt>
              <dd>
                <ExactValue value={data.marketCapitalization} suffix={data.currency ?? undefined} />
              </dd>
            </div>
            <div>
              <dt>Trailing P/E</dt>
              <dd>
                <ExactValue value={data.trailingPe} />
              </dd>
            </div>
            <div>
              <dt>Forward P/E</dt>
              <dd>
                <ExactValue value={data.forwardPe} />
              </dd>
            </div>
            <div>
              <dt>Trailing EPS</dt>
              <dd>
                <ExactValue value={data.trailingEps} />
              </dd>
            </div>
            <div>
              <dt>Forward EPS</dt>
              <dd>
                <ExactValue value={data.forwardEps} />
              </dd>
            </div>
          </dl>
        </div>
      )}
    </AsyncRegion>
  );
}
