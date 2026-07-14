import { describe, expect, it } from "vitest";

import { YahooMarketDataProvider } from "@/infrastructure/market-data/yahoo/yahoo-provider";

const live = process.env.RAZ_RUN_LIVE_PROVIDER === "1";

describe.runIf(live)("bounded Yahoo provider observation", () => {
  it("searches and quotes one well-known symbol through the normalized provider boundary", async () => {
    const signal = AbortSignal.timeout(8_000);
    const context = {
      attemptedAt: new Date().toISOString(),
      locale: "en-US",
      requestId: "optional-live-provider-smoke",
      signal,
    } as const;
    const provider = new YahooMarketDataProvider();

    const candidates = await provider.searchAssets({ query: "AAPL", limit: 5 }, context);
    expect(candidates).toEqual(
      expect.arrayContaining([expect.objectContaining({ providerSymbol: "AAPL" })]),
    );

    const quotes = await provider.getQuotes(
      [{ provider: "YAHOO", providerSymbol: "AAPL" }],
      context,
    );
    expect(quotes.get("AAPL")).toMatchObject({
      ok: true,
      value: {
        provider: "YAHOO",
        providerSymbol: "AAPL",
        currency: "USD",
        sourceLabel: expect.any(String),
        sourceTimestamp: expect.anything(),
      },
    });
  }, 15_000);
});
