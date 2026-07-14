import type { AssetType, DecimalString } from "@/lib/client/contracts/market-data";
import { formatMoney, formatPrice } from "@/lib/presentation/numbers";

import styles from "./market-data-values.module.css";

export type MissingValueKind = "unavailable" | "notApplicable";

const missingValueLabels: Readonly<Record<MissingValueKind, string>> = {
  unavailable: "Unavailable",
  notApplicable: "Not applicable",
};

export function MissingValue({
  kind = "unavailable",
  label,
}: Readonly<{ kind?: MissingValueKind; label?: string }>) {
  const accessibleLabel = label ?? missingValueLabels[kind];

  return (
    <span className={styles.missing} aria-label={accessibleLabel} title={accessibleLabel}>
      —
    </span>
  );
}

export interface MoneyValueProps {
  /** Exact provider/domain decimal. Formatting is display-only and never changes the source value. */
  readonly value: DecimalString | null | undefined;
  readonly currency: string;
  readonly kind?: "money" | "price";
  readonly assetType?: AssetType;
  readonly missing?: MissingValueKind;
}

export function MoneyValue({
  value,
  currency,
  kind = "money",
  assetType,
  missing = "unavailable",
}: MoneyValueProps) {
  if (value === null || value === undefined) {
    return <MissingValue kind={missing} />;
  }

  const formatted =
    kind === "price" ? formatPrice(value, { assetType, currency }) : formatMoney(value);
  return (
    <span className={styles.money} title={`${value} ${currency}`}>
      {formatted} {currency}
    </span>
  );
}
