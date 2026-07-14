import type { ChartBarDto } from "@/lib/client/contracts/market-data";

export function ChartValuesTable({
  bars,
}: Readonly<{ bars: readonly ChartBarDto[]; currency: string }>) {
  return (
    <div role="region" aria-label="Chart values table" tabIndex={0}>
      <table aria-label="Chart values">
        <caption>Chart values</caption>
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
          {bars
            .slice(-20)
            .toReversed()
            .map((bar) => (
              <tr key={bar.time}>
                <td>
                  <time dateTime={bar.time}>{bar.time.slice(0, 10)}</time>
                </td>
                <td>{bar.open}</td>
                <td>{bar.high}</td>
                <td>{bar.low}</td>
                <td>{bar.close}</td>
                <td>{bar.volume ?? "Unavailable"}</td>
              </tr>
            ))}
        </tbody>
      </table>
      {bars.length === 0 ? <p>No complete OHLCV bars are available for this range.</p> : null}
    </div>
  );
}
