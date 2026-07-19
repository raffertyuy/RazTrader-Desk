"use client";

import { AsyncRegion, type AsyncRegionState } from "@/components/ui/async-region";
import type { DividendAnnualTotalDto, DividendEventDto } from "@/lib/client/contracts/market-data";
import { formatPrice } from "@/lib/presentation/numbers";

import styles from "./research-workspace.module.css";

export interface DividendView {
  readonly events: readonly DividendEventDto[];
  readonly annualTotals: readonly DividendAnnualTotalDto[];
  readonly recordedYearCount: number;
  readonly consecutivePaymentYears: number;
}

export function DividendPanel({
  state,
  onRetry,
}: Readonly<{ state: AsyncRegionState<DividendView>; onRetry: () => void }>) {
  return (
    <AsyncRegion
      label="Dividend history"
      state={state}
      emptyMessage="No dividend history is available."
      onRetry={onRetry}
    >
      {({ data }) => (
        <div className={styles.panelContents}>
          <h2>Dividend history</h2>
          <p className={styles.metaLine}>
            {data.recordedYearCount} recorded years · {data.consecutivePaymentYears} consecutive
            payment years
          </p>
          <table className={styles.evidenceTable}>
            <caption>Dividend payments</caption>
            <thead>
              <tr>
                <th scope="col">Ex-date</th>
                <th scope="col">Payment date</th>
                <th scope="col">Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.events.map((event) => (
                <tr key={event.id}>
                  <td>{event.exDate}</td>
                  <td>{event.paymentDate ?? "Unavailable"}</td>
                  <td>
                    <span title={event.amount}>
                      {formatPrice(event.amount, { currency: event.currency })} {event.currency}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AsyncRegion>
  );
}
