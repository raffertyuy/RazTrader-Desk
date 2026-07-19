import type { AssetType, ExtendedQuoteDto } from "@/lib/client/contracts/market-data";

import { ChangeValue } from "./change-value";
import styles from "./market-data-values.module.css";
import { MoneyValue } from "./money-value";
import { MarketDataTimestamp } from "./provenance";

export interface ExtendedSessionProps {
  /**
   * `undefined` means the quote is unavailable; `null` means a quote exists without an
   * extended-hours record and can therefore be classified for the asset type.
   */
  readonly extended: ExtendedQuoteDto | null | undefined;
  readonly assetType: AssetType;
  readonly currency: string;
  readonly compact?: boolean;
}

function inapplicableExtendedSession(assetType: AssetType): {
  readonly label: "Not applicable";
  readonly reason: string;
} | null {
  if (assetType === "FOREX") {
    return {
      label: "Not applicable",
      reason: "Forex trades in a weekday market session.",
    };
  }

  if (assetType === "SG_STOCK" || assetType === "SG_ETF") {
    return {
      label: "Not applicable",
      reason: "Extended-hours quotes do not apply to this Singapore-listed instrument.",
    };
  }

  return null;
}

function comparisonLabel(comparedWith: ExtendedQuoteDto["comparedWith"]): string {
  return comparedWith === "REGULAR_PREVIOUS_CLOSE"
    ? "Compared with the previous regular-session close"
    : "Compared with the latest regular-session close";
}

export function ExtendedSession({
  extended,
  assetType,
  currency,
  compact = false,
}: ExtendedSessionProps) {
  if (extended === null || extended === undefined) {
    const absence = inapplicableExtendedSession(assetType) ?? {
      label: "Unavailable" as const,
      reason:
        extended === undefined
          ? "The regular quote is unavailable, so extended hours cannot be shown."
          : "The provider supplied no extended-hours quote.",
    };

    return (
      <span
        className={`${styles.extended} ${compact ? styles.extendedCompact : ""}`}
        role="group"
        aria-label="Extended hours"
      >
        <strong
          className={absence.label === "Not applicable" ? styles.notApplicable : styles.unavailable}
        >
          {absence.label}
        </strong>
        <span className={styles.extendedReason}>{absence.reason}</span>
      </span>
    );
  }

  const sessionLabel = extended.session === "PRE_MARKET" ? "Pre-market" : "Post-market";

  return (
    <span
      className={`${styles.extended} ${compact ? styles.extendedCompact : ""}`}
      role="group"
      aria-label={`${sessionLabel} session`}
    >
      <span className={styles.extendedValues}>
        <strong>{sessionLabel}</strong>
        <MoneyValue value={extended.price} currency={currency} kind="price" assetType={assetType} />
        <ChangeValue
          value={extended.change}
          percent={extended.changePercent}
          kind="price"
          assetType={assetType}
          currency={currency}
        />
      </span>
      <small className={styles.extendedContext}>
        {comparisonLabel(extended.comparedWith)}
        {extended.timestamp === null ? (
          " · Provider time unavailable"
        ) : (
          <>
            {" · "}
            <MarketDataTimestamp label="Extended-session quote time" value={extended.timestamp} />
          </>
        )}
      </small>
    </span>
  );
}
