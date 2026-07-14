import { describe, expect, it } from "vitest";

import {
  dispatchProviderRequest,
  MarketDataProviderError,
} from "@/application/ports/market-data-provider";
import { FixtureMarketDataProvider } from "@/infrastructure/market-data/fixtures/fixture-provider";
import { OfflineMarketDataProvider } from "@/infrastructure/market-data/offline-provider";
import { recordedFixtureDataset } from "@tests/fixtures/market-data/recorded-market-data";

const context = {
  attemptedAt: "2026-07-14T00:00:00.000Z",
  locale: "en-SG",
  requestId: "request-1",
  signal: new AbortController().signal,
} as const;

describe("provider-neutral market-data contract", () => {
  it("exposes every capability and visibly labels deterministic fixtures", async () => {
    const provider = new FixtureMarketDataProvider(recordedFixtureDataset, {
      testFixturesEnabled: true,
    });

    expect(provider.mode).toBe("FIXTURE");
    expect(provider.capabilities.supportedCapabilities).toEqual([
      "SEARCH",
      "QUOTE",
      "CHART",
      "FUNDAMENTALS",
      "DIVIDENDS",
      "ANALYST_TARGETS",
      "EARNINGS",
      "NEWS",
      "FX",
    ]);
    const search = await provider.searchAssets({ limit: 10, query: "apple" }, context);
    expect(search[0]).toMatchObject({ provider: "FIXTURE", providerSymbol: "AAPL" });
    const chart = await dispatchProviderRequest(
      provider,
      {
        capability: "CHART",
        request: {
          includeEvents: true,
          includePrePost: false,
          interval: "1d",
          period1: "2026-07-01T00:00:00.000Z",
          period2: "2026-08-01T00:00:00.000Z",
          provider: "FIXTURE",
          providerSymbol: "AAPL",
        },
      },
      context,
    );
    expect(chart).toMatchObject({
      capability: "CHART",
      data: { sourceLabel: "FIXTURE — TEST DATA" },
    });
  });

  it("returns a complete quote map with per-item partial failures", async () => {
    const provider = new FixtureMarketDataProvider(recordedFixtureDataset, {
      testFixturesEnabled: true,
    });
    const result = await provider.getQuotes(
      [
        { provider: "FIXTURE", providerSymbol: "AAPL" },
        { provider: "FIXTURE", providerSymbol: "MISSING" },
      ],
      context,
    );

    expect(result.size).toBe(2);
    expect(result.get("AAPL")).toMatchObject({ ok: true, value: { regularMarketPrice: "200" } });
    expect(result.get("MISSING")).toMatchObject({
      failure: { code: "NOT_FOUND", provider: "FIXTURE", retryable: false },
      ok: false,
    });
  });

  it("serves every fixture capability from reviewed normalized data", async () => {
    const provider = new FixtureMarketDataProvider(recordedFixtureDataset, {
      testFixturesEnabled: true,
    });
    const asset = { provider: "FIXTURE" as const, providerSymbol: "AAPL" };

    await expect(provider.getFundamentals(asset, context)).resolves.toMatchObject({
      providerSymbol: "AAPL",
    });
    await expect(provider.getDividends(asset, context)).resolves.toMatchObject({
      events: [{ amount: "0.25" }],
    });
    await expect(provider.getAnalystTargets(asset, context)).resolves.toMatchObject({
      analystCount: 42,
    });
    await expect(provider.getEarnings(asset, context)).resolves.toMatchObject({
      nextDates: ["2026-07-30T20:00:00.000Z"],
    });
    await expect(provider.getNews(asset, 1, context)).resolves.toHaveLength(1);
    await expect(
      provider.getFxQuote({ provider: "FIXTURE", providerSymbol: "USDSGD=X" }, context),
    ).resolves.toMatchObject({ rate: "1.35" });
  });

  it("requires an explicit test guard before fixture data can be used", () => {
    expect(() => new FixtureMarketDataProvider(recordedFixtureDataset)).toThrow(/fixture/i);
  });

  it("implements explicit offline mode without a network fallback", async () => {
    const provider = new OfflineMarketDataProvider("YAHOO");
    expect(provider.mode).toBe("OFFLINE");
    const quotes = await provider.getQuotes(
      [{ provider: "YAHOO", providerSymbol: "AAPL" }],
      context,
    );
    expect(quotes.get("AAPL")).toMatchObject({
      failure: { code: "UPSTREAM_UNAVAILABLE", retryable: false },
      ok: false,
    });
    await expect(
      provider.getFundamentals({ provider: "YAHOO", providerSymbol: "AAPL" }, context),
    ).rejects.toBeInstanceOf(MarketDataProviderError);

    const asset = { provider: "YAHOO" as const, providerSymbol: "AAPL" };
    await expect(
      provider.searchAssets({ limit: 1, query: "AAPL" }, context),
    ).rejects.toBeInstanceOf(MarketDataProviderError);
    await expect(
      provider.getChart(
        {
          ...asset,
          includeEvents: true,
          includePrePost: false,
          interval: "1d",
          period1: "2026-01-01T00:00:00.000Z",
          period2: "2026-02-01T00:00:00.000Z",
        },
        context,
      ),
    ).rejects.toBeInstanceOf(MarketDataProviderError);
    await expect(provider.getDividends(asset, context)).rejects.toBeInstanceOf(
      MarketDataProviderError,
    );
    await expect(provider.getAnalystTargets(asset, context)).rejects.toBeInstanceOf(
      MarketDataProviderError,
    );
    await expect(provider.getEarnings(asset, context)).rejects.toBeInstanceOf(
      MarketDataProviderError,
    );
    await expect(provider.getNews(asset, 1, context)).rejects.toBeInstanceOf(
      MarketDataProviderError,
    );
    await expect(
      provider.getFxQuote({ provider: "YAHOO", providerSymbol: "USDSGD=X" }, context),
    ).rejects.toBeInstanceOf(MarketDataProviderError);
  });
});
