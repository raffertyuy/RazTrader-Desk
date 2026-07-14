import type { DecimalString } from "@/lib/client/contracts/market-data";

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
  /** Exact provider/domain decimal. It is intentionally never parsed or reformatted here. */
  readonly value: DecimalString | null | undefined;
  readonly currency: string;
  readonly missing?: MissingValueKind;
}

export function MoneyValue({ value, currency, missing = "unavailable" }: MoneyValueProps) {
  if (value === null || value === undefined) {
    return <MissingValue kind={missing} />;
  }

  return <span className={styles.money}>{`${value} ${currency}`}</span>;
}
