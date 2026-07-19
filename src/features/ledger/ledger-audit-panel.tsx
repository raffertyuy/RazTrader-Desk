import type { LedgerEventDto } from "@/lib/client/contracts/portfolio";
import { formatMoney, formatPrice, formatQuantity } from "@/lib/presentation/numbers";

import styles from "./ledger.module.css";

function exactAmount(value: string | null, currency: string): string {
  return value === null ? "Not applicable" : `${formatMoney(value)} ${currency}`;
}

export function LedgerAuditPanel({ event }: Readonly<{ event: LedgerEventDto }>) {
  return (
    <section
      className={styles.auditPanel}
      aria-label={`Audit after event ${event.stableOrder}`}
      data-content-classification="CALCULATED"
    >
      <header className={styles.auditHeader}>
        <strong>Projected after event {event.stableOrder}</strong>
        <span>Server-calculated audit</span>
      </header>
      <dl className={styles.auditValues}>
        <div>
          <dt>Quantity</dt>
          <dd>{formatQuantity(event.audit.quantityAfter)}</dd>
        </div>
        <div>
          <dt>Cost basis</dt>
          <dd>{exactAmount(event.audit.costBasisAfter, event.currency)}</dd>
        </div>
        <div>
          <dt>Average unit cost</dt>
          <dd>
            {event.audit.averageCostAfter === null
              ? "Not applicable"
              : `${formatPrice(event.audit.averageCostAfter, { currency: event.currency })} ${event.currency}`}
          </dd>
        </div>
        {event.eventType === "SELL" ? (
          <>
            <div>
              <dt>Net proceeds</dt>
              <dd>{exactAmount(event.audit.netProceeds, event.currency)}</dd>
            </div>
            <div>
              <dt>Sold cost basis</dt>
              <dd>{exactAmount(event.audit.soldCostBasis, event.currency)}</dd>
            </div>
            <div>
              <dt>Realized change</dt>
              <dd>{exactAmount(event.audit.realizedChange, event.currency)}</dd>
            </div>
          </>
        ) : null}
        <div>
          <dt>Cumulative realized</dt>
          <dd>{exactAmount(event.audit.realizedAfter, event.currency)}</dd>
        </div>
      </dl>
    </section>
  );
}
