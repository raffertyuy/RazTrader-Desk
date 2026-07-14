import { describe, expect, it } from "vitest";

import {
  calculatedSignedDecimalStringSchema,
  decimal,
  decimalStringSchema,
  positiveDecimalStringSchema,
  roundDecimal,
  signedDecimalStringSchema,
  toDecimalString,
} from "../../../src/domain/shared/decimal";

describe("decimal domain primitives", () => {
  it("accepts bounded canonical unsigned decimals", () => {
    for (const value of ["0", "1", "0.0001", "99999999999999999999.123456789012345678"]) {
      expect(decimalStringSchema.safeParse(value).success).toBe(true);
    }

    for (const value of ["", " 1", "+1", "-1", "01", ".5", "1.", "1e3", "NaN", "Infinity"]) {
      expect(decimalStringSchema.safeParse(value).success).toBe(false);
    }
  });

  it("enforces 38 significant and 18 fractional digits", () => {
    expect(decimalStringSchema.safeParse("12345678901234567890123456789012345678").success).toBe(
      true,
    );
    expect(decimalStringSchema.safeParse("123456789012345678901234567890123456789").success).toBe(
      false,
    );
    expect(decimalStringSchema.safeParse("0.123456789012345678").success).toBe(true);
    expect(decimalStringSchema.safeParse("0.1234567890123456789").success).toBe(false);
  });

  it("separates positive inputs from signed calculated values", () => {
    expect(positiveDecimalStringSchema.safeParse("0.00001").success).toBe(true);
    expect(positiveDecimalStringSchema.safeParse("0").success).toBe(false);
    expect(signedDecimalStringSchema.safeParse("-110.25").success).toBe(true);
    expect(signedDecimalStringSchema.safeParse("-0").success).toBe(false);
  });

  it("uses precision 50, half-even rounding, and non-exponential output", () => {
    expect(roundDecimal("2.345", 2)).toBe("2.34");
    expect(roundDecimal("2.355", 2)).toBe("2.36");
    expect(toDecimalString(decimal("0.00000000000000000001"))).toBe("0.00000000000000000001");
    expect(toDecimalString(decimal("1").dividedBy("3"))).toBe(
      "0.33333333333333333333333333333333333333333333333333",
    );
  });

  it("distinguishes bounded stored inputs from precision-50 calculated outputs", () => {
    const calculated = toDecimalString(decimal("1").dividedBy("3"));

    expect(decimalStringSchema.safeParse(calculated).success).toBe(false);
    expect(calculatedSignedDecimalStringSchema.safeParse(calculated).success).toBe(true);
  });
});
