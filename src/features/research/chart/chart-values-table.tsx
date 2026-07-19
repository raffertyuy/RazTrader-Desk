import type { AssetType, ChartBarDto } from "@/lib/client/contracts/market-data";
import { formatInteger, formatPrice } from "@/lib/presentation/numbers";

import styles from "../research-workspace.module.css";

export function ChartValuesTable({
  bars,
  currency,
  assetType,
}: Readonly<{ bars: readonly ChartBarDto[]; currency: string; assetType: AssetType }>) {
  const visibleBars = bars.slice(-20).toReversed();
  return (
    <details className={styles.chartValues}>
      <summary>Chart values ({visibleBars.length} latest observations)</summary>
      <div
        className={styles.chartValuesRegion}
        role="region"
        aria-label="Chart values table"
        tabIndex={0}
      >
        <table aria-label="Chart values">
          <caption>Latest chart values</caption>
          <thead>
            <tr>
              {(["Time", "Open", "High", "Low", "Close", "Volume"] as const).map((heading) => (
                <th key={heading} scope="col">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleBars.map((bar) => (
              <tr key={bar.time}>
                <td>
                  <time dateTime={bar.time}>{bar.time.slice(0, 10)}</time>
                </td>
                <td>{formatPrice(bar.open, { assetType, currency })}</td>
                <td>{formatPrice(bar.high, { assetType, currency })}</td>
                <td>{formatPrice(bar.low, { assetType, currency })}</td>
                <td>{formatPrice(bar.close, { assetType, currency })}</td>
                <td>{bar.volume === null ? "Unavailable" : formatInteger(bar.volume)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {bars.length === 0 ? <p>No complete OHLCV bars are available for this range.</p> : null}
      </div>
    </details>
  );
}
