import { StatusBadge } from "@/components/ui/status-badge";
import { ChangeValue } from "@/features/market-data/change-value";
import { MoneyValue } from "@/features/market-data/money-value";
import { CompactMarketDataProvenance } from "@/features/market-data/provenance";
import type { FxConversionDto, NativeSubtotalDto } from "@/lib/client/contracts/portfolio";
import { formatFxRate } from "@/lib/presentation/numbers";

import styles from "./portfolio-workspace.module.css";

function sentenceCase(value: string): string {
  const lower = value.toLowerCase().replaceAll("_", " ");
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function NativeValue({
  label,
  value,
  currency,
  result = false,
}: Readonly<{ label: string; value: string | null; currency: string; result?: boolean }>) {
  return (
    <span className={`${styles.nativeValue} ${result ? styles.resultValue : ""}`}>
      <span>{label}</span>
      {result ? (
        <ChangeValue value={value} currency={currency} />
      ) : (
        <MoneyValue value={value} currency={currency} />
      )}
    </span>
  );
}

function Conversion({ conversion }: Readonly<{ conversion: FxConversionDto }>) {
  const observedAt = conversion.sourceTimestamp ?? conversion.cache.sourceTimestamp;

  return (
    <article className={styles.conversion}>
      <strong>
        {conversion.fromCurrency} → {conversion.toCurrency}
      </strong>
      <span>{conversion.providerSymbol}</span>
      <span>{sentenceCase(conversion.direction)}</span>
      <span title={conversion.rate}>Rate {formatFxRate(conversion.rate)}</span>
      <CompactMarketDataProvenance cache={conversion.cache} sourceObservedAt={observedAt} />
    </article>
  );
}

export function CurrencyBreakdown({
  subtotals,
  conversions,
}: Readonly<{
  subtotals: readonly NativeSubtotalDto[];
  conversions: readonly FxConversionDto[];
}>) {
  return (
    <div className={styles.currencyBreakdown}>
      <section
        className={styles.nativeSubtotals}
        aria-label="Authoritative native currency subtotals"
      >
        {subtotals.map((subtotal) => (
          <article
            className={styles.nativeSubtotal}
            key={subtotal.currency}
            aria-label={`${subtotal.currency} native subtotal`}
          >
            <div className={styles.nativeHeading}>
              <strong>{subtotal.currency}</strong>
              <StatusBadge tone={subtotal.complete ? "positive" : "warning"}>
                {subtotal.complete ? "Complete" : "Incomplete"}
              </StatusBadge>
            </div>
            <NativeValue label="Market" value={subtotal.marketValue} currency={subtotal.currency} />
            <NativeValue label="Basis" value={subtotal.costBasis} currency={subtotal.currency} />
            <NativeValue
              label="Unrealized"
              value={subtotal.unrealizedResult}
              currency={subtotal.currency}
              result
            />
            <NativeValue
              label="Realized"
              value={subtotal.realizedResult}
              currency={subtotal.currency}
              result
            />
            <NativeValue
              label="Daily"
              value={subtotal.dailyMovement}
              currency={subtotal.currency}
              result
            />
          </article>
        ))}
      </section>
      {conversions.length === 0 ? null : (
        <section className={styles.conversions} aria-label="Base currency conversion provenance">
          {conversions.map((conversion) => (
            <Conversion
              key={`${conversion.fromCurrency}-${conversion.toCurrency}-${conversion.providerSymbol}`}
              conversion={conversion}
            />
          ))}
        </section>
      )}
    </div>
  );
}
