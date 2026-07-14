import { describe, expect, it } from "vitest";

import { AssetDetailService } from "@/application/services/asset-detail-service";
import { MarketDataService } from "@/application/services/market-data-service";
import { fixedClock } from "@/application/ports/system";
import { FixtureMarketDataProvider } from "@/infrastructure/market-data/fixtures/fixture-provider";
import { recordedFixtureDataset } from "@tests/fixtures/market-data/recorded-market-data";
import { InMemoryMarketCacheRepository } from "./in-memory-market-cache";

const request = {
  asset: { provider: "FIXTURE" as const, providerSymbol: "AAPL" },
  chart: {
    includeEvents: true,
    includePrePost: false,
    interval: "1d" as const,
    period1: "2026-01-01T00:00:00.000Z",
    period2: "2027-01-01T00:00:00.000Z",
  },
  newsLimit: 10,
};

function service(provider: FixtureMarketDataProvider): AssetDetailService {
  return new AssetDetailService(
    new MarketDataService({
      cache: new InMemoryMarketCacheRepository(),
      clock: fixedClock("2026-07-14T00:00:00.000Z"),
      provider,
      random: () => 0,
      sleep: async () => undefined,
    }),
  );
}

describe("asset-detail service composition", () => {
  it("composes independently cached sections and calculated dividend statistics", async () => {
    const provider = new FixtureMarketDataProvider(recordedFixtureDataset, {
      testFixturesEnabled: true,
    });
    const detail = await service(provider).getDetail(request);

    expect(detail.chart).toMatchObject({ cache: { state: "FRESH" }, data: { interval: "1d" } });
    expect(detail.fundamentals.data).toMatchObject({ marketCapitalization: "3000000000000" });
    expect(detail.dividends.data?.statistics).toMatchObject({
      annualTotals: [{ amount: "0.25", currency: "USD", year: 2026 }],
      recordedYearCount: 1,
    });
    expect(detail.news.data?.[0]).toMatchObject({ headline: "Apple fixture headline" });
  });

  it("retains successful sections when one capability fails", async () => {
    const provider = new FixtureMarketDataProvider(recordedFixtureDataset, {
      capabilityFailures: { CHART: "UPSTREAM_UNAVAILABLE" },
      testFixturesEnabled: true,
    });
    const detail = await service(provider).getDetail(request);

    expect(detail.chart).toMatchObject({ cache: { state: "UNAVAILABLE" }, data: null });
    expect(detail.fundamentals.data).not.toBeNull();
    expect(detail.earnings.data).not.toBeNull();
  });
});
