import { describe, expect, it } from "vitest";

import { calculateDividendStatistics } from "../../../../src/domain/market-data/analysis";

describe("dividend statistics", () => {
  it("groups exact annual totals and calculates the longest consecutive payment-year run", () => {
    const result = calculateDividendStatistics([
      { amount: "0.10", currency: "USD", exDate: "2019-02-01T00:00:00.000Z" },
      { amount: "0.20", currency: "USD", exDate: "2020-02-01T00:00:00.000Z" },
      { amount: "0.05", currency: "USD", exDate: "2020-08-01T00:00:00.000Z" },
      { amount: "0.30", currency: "USD", exDate: "2022-02-01T00:00:00.000Z" },
      { amount: "0.40", currency: "USD", exDate: "2023-02-01T00:00:00.000Z" },
    ]);

    expect(result).toEqual({
      annualTotals: [
        { amount: "0.1", classification: "CALCULATED", currency: "USD", year: 2019 },
        { amount: "0.25", classification: "CALCULATED", currency: "USD", year: 2020 },
        { amount: "0.3", classification: "CALCULATED", currency: "USD", year: 2022 },
        { amount: "0.4", classification: "CALCULATED", currency: "USD", year: 2023 },
      ],
      consecutivePaymentYears: 2,
      recordedYearCount: 4,
    });
  });

  it("does not combine unlike currencies", () => {
    expect(() =>
      calculateDividendStatistics([
        { amount: "1", currency: "USD", exDate: "2025-01-01T00:00:00.000Z" },
        { amount: "1", currency: "SGD", exDate: "2025-02-01T00:00:00.000Z" },
      ]),
    ).toThrow(/currency/i);
  });
});
