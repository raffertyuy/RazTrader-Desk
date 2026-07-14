import Decimal from "decimal.js";
import { z } from "zod";

/**
 * The only Decimal constructor used by the domain. Authoritative calculations
 * use 50 significant digits and banker's rounding, and never emit exponent
 * notation.
 */
export const DecimalValue = Decimal.clone({
  precision: 50,
  rounding: Decimal.ROUND_HALF_EVEN,
  toExpNeg: -1_000_000_000,
  toExpPos: 1_000_000_000,
});

export type DecimalValue = InstanceType<typeof DecimalValue>;
export type DecimalInput = Decimal.Value | DecimalValue;

export type DecimalString = string & { readonly __decimalString: unique symbol };
export type PositiveDecimalString = DecimalString & {
  readonly __positiveDecimalString: unique symbol;
};
export type SignedDecimalString = string & {
  readonly __signedDecimalString: unique symbol;
};
export type CalculatedDecimalString = string & {
  readonly __calculatedDecimalString: unique symbol;
};
export type CalculatedSignedDecimalString = string & {
  readonly __calculatedSignedDecimalString: unique symbol;
};

const UNSIGNED_DECIMAL_PATTERN = /^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/;
const SIGNED_DECIMAL_PATTERN = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/;

function decimalLimitsAreValid(value: string): boolean {
  const unsigned = value.startsWith("-") ? value.slice(1) : value;
  const [integer = "", fraction = ""] = unsigned.split(".");
  if (fraction.length > 18) {
    return false;
  }

  const withoutLeadingZeros = `${integer}${fraction}`.replace(/^0+/, "");
  const significantDigits = withoutLeadingZeros.length === 0 ? 1 : withoutLeadingZeros.length;
  return significantDigits <= 38;
}

function addDecimalIssues(value: string, context: z.RefinementCtx, pattern: RegExp): void {
  if (!pattern.test(value)) {
    context.addIssue({
      code: "custom",
      message: "Expected a canonical plain decimal string",
    });
    return;
  }

  if (!decimalLimitsAreValid(value)) {
    context.addIssue({
      code: "custom",
      message: "Decimal exceeds 38 significant or 18 fractional digits",
    });
  }
}

export const decimalStringSchema = z
  .string()
  .superRefine((value, context) => addDecimalIssues(value, context, UNSIGNED_DECIMAL_PATTERN))
  .transform((value) => value as DecimalString);

export const positiveDecimalStringSchema = decimalStringSchema
  .refine((value) => !new DecimalValue(value).isZero(), {
    message: "Expected a decimal greater than zero",
  })
  .transform((value) => value as PositiveDecimalString);

export const signedDecimalStringSchema = z
  .string()
  .superRefine((value, context) => {
    addDecimalIssues(value, context, SIGNED_DECIMAL_PATTERN);
    if (/^-0(?:\.0+)?$/.test(value)) {
      context.addIssue({
        code: "custom",
        message: "Negative zero is not canonical",
      });
    }
  })
  .transform((value) => value as SignedDecimalString);

/**
 * Projection results may legitimately use all 50 calculation digits. These
 * schemas retain canonical plain notation without reapplying storage-input
 * limits to already calculated values.
 */
export const calculatedDecimalStringSchema = z
  .string()
  .regex(UNSIGNED_DECIMAL_PATTERN, "Expected a canonical calculated decimal")
  .transform((value) => value as CalculatedDecimalString);

export const calculatedSignedDecimalStringSchema = z
  .string()
  .regex(SIGNED_DECIMAL_PATTERN, "Expected a canonical calculated decimal")
  .refine((value) => !/^-0(?:\.0+)?$/.test(value), "Negative zero is not canonical")
  .transform((value) => value as CalculatedSignedDecimalString);

export function decimal(value: DecimalInput): DecimalValue {
  const parsed = new DecimalValue(value);
  if (!parsed.isFinite()) {
    throw new TypeError("Expected a finite decimal value");
  }
  return parsed;
}

export const parseDecimal = decimal;

/** Return a canonical, non-exponential decimal string. */
export function toDecimalString(value: DecimalInput): string {
  const parsed = decimal(value);
  if (parsed.isZero()) {
    return "0";
  }

  const fixed = parsed.toFixed();
  if (!fixed.includes(".")) {
    return fixed;
  }
  return fixed.replace(/0+$/, "").replace(/\.$/, "");
}

export const formatDecimal = toDecimalString;

/** Display-only rounding. Its result must not be written back as ledger truth. */
export function roundDecimal(value: DecimalInput, fractionalDigits: number): string {
  if (!Number.isSafeInteger(fractionalDigits) || fractionalDigits < 0) {
    throw new RangeError("Fractional digits must be a non-negative safe integer");
  }

  return toDecimalString(
    decimal(value).toDecimalPlaces(fractionalDigits, DecimalValue.ROUND_HALF_EVEN),
  );
}
