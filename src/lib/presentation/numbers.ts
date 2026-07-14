import Decimal from "decimal.js";

import type { AssetType, DecimalString } from "@/lib/client/contracts/market-data";

interface DecimalFormatOptions {
  readonly minimumFractionDigits?: number;
  readonly maximumFractionDigits: number;
  readonly useGrouping?: boolean;
}

function grouped(integer: string): string {
  const sign = integer.startsWith("-") ? "-" : "";
  const digits = sign === "" ? integer : integer.slice(1);
  return `${sign}${digits.replace(/\B(?=(\d{3})+(?!\d))/gu, ",")}`;
}

/** Round only for display while leaving the authoritative decimal string untouched. */
export function formatDecimal(
  value: DecimalString,
  { minimumFractionDigits = 0, maximumFractionDigits, useGrouping = true }: DecimalFormatOptions,
): string {
  const decimal = new Decimal(value);
  const rounded = decimal.toDecimalPlaces(maximumFractionDigits, Decimal.ROUND_HALF_UP);
  const fixed = rounded.isZero()
    ? new Decimal(0).toFixed(maximumFractionDigits)
    : rounded.toFixed(maximumFractionDigits);
  const [integer = "0", fraction = ""] = fixed.split(".");
  const trimmedFraction = fraction.replace(/0+$/u, "");
  const visibleFraction = trimmedFraction.padEnd(minimumFractionDigits, "0");
  const visibleInteger = useGrouping ? grouped(integer) : integer;
  return visibleFraction === "" ? visibleInteger : `${visibleInteger}.${visibleFraction}`;
}

export function formatMoney(value: DecimalString): string {
  return formatDecimal(value, { maximumFractionDigits: 2 });
}

export function formatPercent(value: DecimalString): string {
  return formatDecimal(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatRatio(value: DecimalString): string {
  return formatDecimal(value, { maximumFractionDigits: 2 });
}

export function formatQuantity(value: DecimalString): string {
  return formatDecimal(value, { maximumFractionDigits: 4 });
}

export function formatFxRate(value: DecimalString): string {
  return formatDecimal(value, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

export function priceFractionDigits(
  value: DecimalString,
  assetType?: AssetType,
  currency?: string,
): number {
  if (assetType === "FOREX") return 4;
  if (assetType === "SG_STOCK" || assetType === "SG_ETF" || currency === "SGD") return 3;
  if (
    (assetType === "US_STOCK" || assetType === "US_ETF") &&
    new Decimal(value).absoluteValue().lessThan(1)
  ) {
    return 4;
  }
  return 2;
}

export function formatPrice(
  value: DecimalString,
  options: Readonly<{ assetType?: AssetType; currency?: string }> = {},
): string {
  const maximumFractionDigits = priceFractionDigits(value, options.assetType, options.currency);
  return formatDecimal(value, {
    minimumFractionDigits: options.assetType === "FOREX" ? maximumFractionDigits : 0,
    maximumFractionDigits,
  });
}

export function formatInteger(value: DecimalString): string {
  return formatDecimal(value, { maximumFractionDigits: 0 });
}
