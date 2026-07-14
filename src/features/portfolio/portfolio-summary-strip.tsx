import { MissingValue, MoneyValue } from "@/features/market-data/money-value";
import type { BaseCurrencyAggregateDto } from "@/lib/client/contracts/portfolio";

import styles from "./portfolio-workspace.module.css";

interface AggregateMetricProps {
  readonly label: string;
  readonly value: string | null;
  readonly currency: string;
}

function AggregateMetric({ label, value, currency }: AggregateMetricProps) {
  return (
    <div className={styles.aggregateMetric}>
      <span>{label}</span>
      <strong>
        {value === null ? <MissingValue /> : <MoneyValue value={value} currency={currency} />}
      </strong>
    </div>
  );
}

export function PortfolioSummaryStrip({
  aggregate,
}: Readonly<{ aggregate: BaseCurrencyAggregateDto }>) {
  const missingReason =
    aggregate.missingCurrencies.length > 0
      ? `Missing conversion: ${aggregate.missingCurrencies.join(", ")}`
      : "Missing market values";

  return (
    <section className={styles.summaryStrip} aria-label="Portfolio authority summary">
      <div className={styles.summaryAuthority}>
        <span className={styles.eyebrow}>Converted view</span>
        <strong>{aggregate.complete ? "Base totals complete" : "Base aggregate incomplete"}</strong>
        <span>{aggregate.complete ? `${aggregate.baseCurrency} projection` : missingReason}</span>
      </div>
      <div className={styles.aggregateMetrics}>
        <AggregateMetric
          label="Market value"
          value={aggregate.marketValue}
          currency={aggregate.baseCurrency}
        />
        <AggregateMetric
          label="Cost basis"
          value={aggregate.costBasis}
          currency={aggregate.baseCurrency}
        />
        <AggregateMetric
          label="Unrealized"
          value={aggregate.unrealizedResult}
          currency={aggregate.baseCurrency}
        />
        <AggregateMetric
          label="Realized"
          value={aggregate.realizedResult}
          currency={aggregate.baseCurrency}
        />
        <AggregateMetric
          label="Daily movement"
          value={aggregate.dailyMovement}
          currency={aggregate.baseCurrency}
        />
      </div>
    </section>
  );
}
