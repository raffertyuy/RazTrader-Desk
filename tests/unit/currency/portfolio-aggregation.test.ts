import { describe, expect, it } from "vitest";

import { aggregatePortfolio } from "../../../src/domain/currency/portfolio-aggregation";
import type { FxQuote } from "../../../src/domain/currency/fx-conversion";

const positions = [
  {
    costBasis: "100",
    currency: "USD",
    dailyMovement: "2",
    marketValue: "120",
    realizedResult: "5",
    unrealizedResult: "20",
  },
  {
    costBasis: "50",
    currency: "SGD",
    dailyMovement: "1",
    marketValue: "60",
    realizedResult: "1",
    unrealizedResult: "10",
  },
] as const;

const usdSgd: FxQuote = {
  baseCurrency: "USD",
  freshness: "FRESH",
  providerSymbol: "USDSGD=X",
  quoteCurrency: "SGD",
  rate: "1.35",
  sourceTimestamp: "2026-07-14T00:00:00.000Z",
};

describe("portfolio aggregation", () => {
  it("keeps authoritative native subtotals and converts every component", () => {
    const result = aggregatePortfolio(positions, "SGD", [usdSgd]);

    expect(result.nativeSubtotals).toEqual([
      {
        complete: true,
        costBasis: "50",
        currency: "SGD",
        dailyMovement: "1",
        marketValue: "60",
        realizedResult: "1",
        unrealizedResult: "10",
      },
      {
        complete: true,
        costBasis: "100",
        currency: "USD",
        dailyMovement: "2",
        marketValue: "120",
        realizedResult: "5",
        unrealizedResult: "20",
      },
    ]);
    expect(result.baseAggregate).toMatchObject({
      baseCurrency: "SGD",
      complete: true,
      costBasis: "185",
      dailyMovement: "3.7",
      marketValue: "222",
      missingCurrencies: [],
      realizedResult: "7.75",
      unrealizedResult: "37",
    });
  });

  it("never creates a mixed total when a required FX rate is missing", () => {
    const result = aggregatePortfolio(positions, "SGD", []);

    expect(result.nativeSubtotals).toHaveLength(2);
    expect(result.baseAggregate).toMatchObject({
      complete: false,
      costBasis: null,
      marketValue: null,
      missingCurrencies: ["USD"],
      realizedResult: null,
      unrealizedResult: null,
    });
  });

  it("retains convertible basis/results but marks quote-dependent components incomplete", () => {
    const result = aggregatePortfolio(
      [{ ...positions[0], dailyMovement: null, marketValue: null, unrealizedResult: null }],
      "SGD",
      [usdSgd],
    );

    expect(result.baseAggregate).toMatchObject({
      complete: false,
      costBasis: "135",
      dailyMovement: null,
      marketValue: null,
      realizedResult: "6.75",
      unrealizedResult: null,
    });
  });

  it("accepts precision-50 values produced by domain calculations", () => {
    const calculated = `0.${"3".repeat(50)}`;
    const result = aggregatePortfolio(
      [
        {
          costBasis: calculated,
          currency: "SGD",
          dailyMovement: "0",
          marketValue: calculated,
          realizedResult: "0",
          unrealizedResult: "0",
        },
      ],
      "SGD",
      [],
    );

    expect(result.baseAggregate.costBasis).toBe(calculated);
  });
});
