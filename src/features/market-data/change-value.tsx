import type { AssetType, DecimalString } from "@/lib/client/contracts/market-data";
import { formatMoney, formatPercent, formatPrice } from "@/lib/presentation/numbers";

import styles from "./market-data-values.module.css";
import { MissingValue, type MissingValueKind } from "./money-value";

export type ChangeDirection = "gain" | "loss" | "unchanged";

const directionPresentation: Readonly<
  Record<ChangeDirection, { readonly icon: string; readonly label: string }>
> = {
  gain: { icon: "▲", label: "Gain" },
  loss: { icon: "▼", label: "Loss" },
  unchanged: { icon: "●", label: "Unchanged" },
};

const ZERO_DECIMAL = /^0(?:\.0+)?$/u;

/** Determine presentation direction without coercing an authoritative decimal through Number. */
export function changeDirection(value: DecimalString): ChangeDirection {
  if (value.startsWith("-")) return "loss";
  if (ZERO_DECIMAL.test(value)) return "unchanged";
  return "gain";
}

export interface ChangeValueProps {
  /** Exact provider/domain decimal. Rounding is display-only. */
  readonly value: DecimalString | null | undefined;
  /** `undefined` omits percent; `null` communicates that the requested percent is unavailable. */
  readonly percent?: DecimalString | null;
  readonly currency?: string;
  readonly kind?: "money" | "price";
  readonly assetType?: AssetType;
  readonly missing?: MissingValueKind;
}

export function ChangeValue({
  value,
  percent,
  currency,
  kind = "money",
  assetType,
  missing = "unavailable",
}: ChangeValueProps) {
  if (value === null || value === undefined) {
    return <MissingValue kind={missing} />;
  }

  const direction = changeDirection(value);
  const presentation = directionPresentation[direction];
  const formattedValue =
    kind === "price" ? formatPrice(value, { assetType, currency }) : formatMoney(value);

  return (
    <span className={`${styles.change} ${styles[direction]}`}>
      <span className={styles.directionIcon} aria-hidden="true">
        {presentation.icon}
      </span>{" "}
      <span className={styles.directionLabel}>{presentation.label}</span>{" "}
      <span className={styles.changeAmount}>
        {formattedValue}
        {currency === undefined ? null : ` ${currency}`}
      </span>
      {percent === undefined ? null : (
        <span className={styles.percent}>
          {" ("}
          {percent === null ? (
            <MissingValue label="Percent unavailable" />
          ) : (
            `${formatPercent(percent)}%`
          )}
          {")"}
        </span>
      )}
    </span>
  );
}
