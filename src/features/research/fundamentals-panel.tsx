"use client";

import { AsyncRegion, type AsyncRegionState } from "@/components/ui/async-region";
import type { AssetType, FundamentalMetricsDto } from "@/lib/client/contracts/market-data";
import { formatInteger, formatPrice, formatRatio } from "@/lib/presentation/numbers";

import styles from "./research-workspace.module.css";

function FormattedValue({
  value,
  kind,
  assetType,
  currency,
  suffix,
}: Readonly<{
  value: string | null;
  kind: "price" | "integer" | "ratio";
  assetType: AssetType;
  currency?: string;
  suffix?: string;
}>) {
  const formatted =
    value === null
      ? null
      : kind === "integer"
        ? formatInteger(value)
        : kind === "ratio"
          ? formatRatio(value)
          : formatPrice(value, { assetType, currency });
  return value === null ? (
    <span aria-label="Unavailable">—</span>
  ) : (
    <span title={value}>{suffix === undefined ? formatted : `${formatted} ${suffix}`}</span>
  );
}

export function FundamentalsPanel({
  state,
  onRetry,
  assetType,
}: Readonly<{
  state: AsyncRegionState<FundamentalMetricsDto>;
  onRetry: () => void;
  assetType: AssetType;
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
                <FormattedValue
                  value={data.open}
                  kind="price"
                  assetType={assetType}
                  currency={data.currency ?? undefined}
                  suffix={data.currency ?? undefined}
                />
              </dd>
            </div>
            <div>
              <dt>Previous close</dt>
              <dd>
                <FormattedValue
                  value={data.previousClose}
                  kind="price"
                  assetType={assetType}
                  currency={data.currency ?? undefined}
                  suffix={data.currency ?? undefined}
                />
              </dd>
            </div>
            <div>
              <dt>Day range</dt>
              <dd>
                <FormattedValue
                  value={data.dayLow}
                  kind="price"
                  assetType={assetType}
                  currency={data.currency ?? undefined}
                />{" "}
                –{" "}
                <FormattedValue
                  value={data.dayHigh}
                  kind="price"
                  assetType={assetType}
                  currency={data.currency ?? undefined}
                />
              </dd>
            </div>
            <div>
              <dt>52-week range</dt>
              <dd>
                <FormattedValue
                  value={data.fiftyTwoWeekLow}
                  kind="price"
                  assetType={assetType}
                  currency={data.currency ?? undefined}
                />{" "}
                –{" "}
                <FormattedValue
                  value={data.fiftyTwoWeekHigh}
                  kind="price"
                  assetType={assetType}
                  currency={data.currency ?? undefined}
                />
              </dd>
            </div>
            <div>
              <dt>Volume</dt>
              <dd>
                <FormattedValue value={data.volume} kind="integer" assetType={assetType} />
              </dd>
            </div>
            <div>
              <dt>Average volume</dt>
              <dd>
                <FormattedValue value={data.averageVolume} kind="integer" assetType={assetType} />
              </dd>
            </div>
            <div>
              <dt>Market capitalization</dt>
              <dd>
                <FormattedValue
                  value={data.marketCapitalization}
                  kind="integer"
                  assetType={assetType}
                  suffix={data.currency ?? undefined}
                />
              </dd>
            </div>
            <div>
              <dt>Trailing P/E</dt>
              <dd>
                <FormattedValue value={data.trailingPe} kind="ratio" assetType={assetType} />
              </dd>
            </div>
            <div>
              <dt>Forward P/E</dt>
              <dd>
                <FormattedValue value={data.forwardPe} kind="ratio" assetType={assetType} />
              </dd>
            </div>
            <div>
              <dt>Trailing EPS</dt>
              <dd>
                <FormattedValue
                  value={data.trailingEps}
                  kind="price"
                  assetType={assetType}
                  currency={data.currency ?? undefined}
                />
              </dd>
            </div>
            <div>
              <dt>Forward EPS</dt>
              <dd>
                <FormattedValue
                  value={data.forwardEps}
                  kind="price"
                  assetType={assetType}
                  currency={data.currency ?? undefined}
                />
              </dd>
            </div>
          </dl>
        </div>
      )}
    </AsyncRegion>
  );
}
