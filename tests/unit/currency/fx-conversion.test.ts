import { describe, expect, it } from "vitest";

import {
  FxConversionError,
  convertAmount,
  selectFxConversion,
  type FxQuote,
} from "../../../src/domain/currency/fx-conversion";

const quote = (overrides: Partial<FxQuote> = {}): FxQuote => ({
  baseCurrency: "USD",
  freshness: "FRESH",
  providerSymbol: "USDSGD=X",
  quoteCurrency: "SGD",
  rate: "1.35",
  sourceTimestamp: "2026-07-14T00:00:00.000Z",
  ...overrides,
});

describe("FX conversion", () => {
  it("prefers a direct quote and preserves provenance", () => {
    expect(selectFxConversion("USD", "SGD", [quote()])).toEqual({
      direction: "DIRECT",
      freshness: "FRESH",
      fromCurrency: "USD",
      providerSymbol: "USDSGD=X",
      rate: "1.35",
      sourceTimestamp: "2026-07-14T00:00:00.000Z",
      toCurrency: "SGD",
    });
  });

  it("uses and discloses a validated inverse quote", () => {
    const conversion = selectFxConversion("USD", "SGD", [
      quote({
        baseCurrency: "SGD",
        providerSymbol: "SGDUSD=X",
        quoteCurrency: "USD",
        rate: "0.8",
      }),
    ]);
    expect(conversion?.direction).toBe("INVERTED");
    expect(conversion?.rate).toBe("1.25");
    expect(convertAmount("100", conversion!)).toBe("125");
  });

  it("uses an identity conversion and retains stale state", () => {
    expect(selectFxConversion("SGD", "SGD", [])).toMatchObject({
      direction: "IDENTITY",
      freshness: "FRESH",
      rate: "1",
    });
    expect(selectFxConversion("USD", "SGD", [quote({ freshness: "STALE" })])?.freshness).toBe(
      "STALE",
    );
  });

  it("returns null when no pair exists and rejects non-positive rates", () => {
    expect(selectFxConversion("USD", "SGD", [])).toBeNull();
    expect(() => selectFxConversion("USD", "SGD", [quote({ rate: "0" })])).toThrow(
      FxConversionError,
    );
  });
});
