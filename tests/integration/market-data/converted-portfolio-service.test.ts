import { describe, expect, it, vi } from "vitest";

import { ConvertedPortfolioService } from "@/application/services/converted-portfolio-service";
import type { PortfolioSnapshotDto } from "@/application/services/portfolio-service";

const NOW = "2026-07-14T00:00:00.000Z";

function snapshot(): PortfolioSnapshotDto {
  const position = (id: string, currency: string, values: readonly string[]) => ({
    asset: {
      id,
      provider: "FIXTURE" as const,
      providerSymbol: id,
      displaySymbol: id,
      name: id,
      assetType: "US_STOCK" as const,
      exchangeCode: null,
      exchangeName: null,
      exchangeTimezone: "UTC",
      nativeCurrency: currency,
      enrichmentStatus: "RESOLVED" as const,
      createdAt: NOW,
      updatedAt: NOW,
      version: 1,
    },
    quantity: "1",
    averageUnitCost: values[0]!,
    costBasis: values[0]!,
    realizedResult: values[3]!,
    currentPrice: values[1]!,
    marketValue: values[1]!,
    unrealizedResult: values[2]!,
    unrealizedResultPercent: "0",
    dailyMovement: values[4]!,
    currency,
    quote: {
      data: null,
      cache: {
        provider: "FIXTURE" as const,
        sourceLabel: "Fixture",
        sourceTimestamp: NOW,
        retrievedAt: NOW,
        lastSuccessfulAt: NOW,
        freshUntil: NOW,
        staleSince: null,
        state: "CACHED" as const,
        session: "CLOSED" as const,
        ageSeconds: 0,
        revalidating: false,
        lastError: null,
      },
    },
    ledgerVersion: 1,
  });
  return {
    positions: [
      position("USD-ASSET", "USD", ["100", "120", "20", "5", "2"]),
      position("SGD-ASSET", "SGD", ["30", "45", "15", "1", "3"]),
    ],
    nativeSubtotals: [],
    baseAggregate: {
      baseCurrency: "SGD",
      marketValue: null,
      costBasis: null,
      unrealizedResult: null,
      realizedResult: null,
      dailyMovement: null,
      complete: false,
      missingCurrencies: ["USD"],
      conversions: [],
    },
    version: 1,
    calculatedAt: NOW,
  };
}

describe("converted portfolio service", () => {
  it("retains native subtotals while aggregating every component with one sourced FX rate", async () => {
    const native = snapshot();
    const service = new ConvertedPortfolioService(
      { read: vi.fn(() => native), getPosition: vi.fn() },
      {
        getConversion: vi.fn(async () => ({
          conversion: {
            direction: "DIRECT" as const,
            freshness: "CACHED" as const,
            fromCurrency: "USD",
            providerSymbol: "USDSGD=X",
            rate: "1.3",
            sourceTimestamp: NOW,
            toCurrency: "SGD",
          },
          quote: {
            data: {
              provider: "FIXTURE" as const,
              providerSymbol: "USDSGD=X",
              sourceLabel: "Fixture",
              sourceTimestamp: NOW,
              baseCurrency: "USD",
              quoteCurrency: "SGD",
              rate: "1.3",
              freshness: "CACHED" as const,
            },
            cache: {
              provider: "FIXTURE" as const,
              sourceLabel: "Fixture",
              sourceTimestamp: NOW,
              retrievedAt: NOW,
              lastSuccessfulAt: NOW,
              freshUntil: NOW,
              staleSince: null,
              state: "CACHED" as const,
              session: "FOREX_WEEKDAY" as const,
              ageSeconds: 0,
              revalidating: false,
              lastFailure: null,
            },
          },
        })),
      },
    );

    const result = await service.read("SGD");

    expect(result.nativeSubtotals).toHaveLength(2);
    expect(result.baseAggregate).toMatchObject({
      baseCurrency: "SGD",
      costBasis: "160",
      marketValue: "201",
      unrealizedResult: "41",
      realizedResult: "7.5",
      dailyMovement: "5.6",
      complete: true,
      missingCurrencies: [],
      conversions: [
        {
          fromCurrency: "USD",
          toCurrency: "SGD",
          providerSymbol: "USDSGD=X",
          rate: "1.3",
          direction: "DIRECT",
          cache: { state: "CACHED", provider: "FIXTURE" },
        },
      ],
    });
  });
});
