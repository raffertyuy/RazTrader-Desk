import { describe, expect, it, vi } from "vitest";

import { MarketDataProviderError } from "@/application/ports/market-data-provider";
import {
  YahooMarketDataProvider,
  type YahooClient,
} from "@/infrastructure/market-data/yahoo/yahoo-provider";

const context = {
  attemptedAt: "2026-07-14T00:00:00.000Z",
  locale: "en-SG",
  requestId: "request-yahoo",
  signal: new AbortController().signal,
} as const;

function fakeClient(overrides: Partial<YahooClient> = {}): YahooClient {
  return {
    chart: vi.fn(),
    quote: vi.fn(),
    quoteSummary: vi.fn(),
    search: vi.fn(),
    ...overrides,
  };
}

describe("Yahoo provider adapter", () => {
  it("chunks quote batches to at most 50 and returns every requested key", async () => {
    const quote = vi.fn(
      async (
        symbols: readonly string[],
        options: Readonly<Record<string, unknown>>,
        moduleOptions: unknown,
      ) => {
        void options;
        void moduleOptions;
        return new Map(
          symbols.map((symbol) => [symbol, { currency: "USD", regularMarketPrice: 1, symbol }]),
        );
      },
    );
    const provider = new YahooMarketDataProvider({ client: fakeClient({ quote }) });
    const assets = Array.from({ length: 101 }, (_, index) => ({
      provider: "YAHOO" as const,
      providerSymbol: `S${index}`,
    }));

    const result = await provider.getQuotes(assets, context);

    expect(quote.mock.calls.map(([symbols]) => symbols.length)).toEqual([50, 50, 1]);
    expect(result.size).toBe(101);
    expect([...result.values()].every(({ ok }) => ok)).toBe(true);
    expect(quote.mock.calls[0]?.[2]).toEqual({ fetchOptions: { signal: context.signal } });
  });

  it("contains missing and malformed quote items as safe partial failures", async () => {
    const quote = vi.fn(
      async () =>
        new Map([
          ["GOOD", { currency: "USD", regularMarketPrice: 10, symbol: "GOOD" }],
          ["BAD", { currency: "USD", regularMarketPrice: Number.NaN, symbol: "BAD" }],
        ]),
    );
    const provider = new YahooMarketDataProvider({ client: fakeClient({ quote }) });
    const result = await provider.getQuotes(
      ["GOOD", "BAD", "MISSING"].map((providerSymbol) => ({
        provider: "YAHOO" as const,
        providerSymbol,
      })),
      context,
    );

    expect(result.get("GOOD")?.ok).toBe(true);
    expect(result.get("BAD")).toMatchObject({
      failure: { code: "UPSTREAM_RESPONSE_CHANGED" },
      ok: false,
    });
    expect(result.get("MISSING")).toMatchObject({ failure: { code: "NOT_FOUND" }, ok: false });
  });

  it("maps search, chart, detail, dividend, earnings, news, and FX capabilities", async () => {
    const quote = vi.fn(
      async (symbols: readonly string[]) =>
        new Map(
          symbols.map((symbol) => [
            symbol,
            {
              currency: symbol.endsWith("=X") ? "SGD" : "USD",
              regularMarketPrice: symbol.endsWith("=X") ? 1.35 : 200,
              regularMarketTime: new Date("2026-07-14T00:00:00Z"),
              symbol,
            },
          ]),
        ),
    );
    const chart = vi.fn(async (symbol: string) => ({
      events: {
        dividends: [{ amount: 0.25, date: new Date("2026-05-11T00:00:00Z") }],
      },
      meta: {
        currency: "USD",
        exchangeTimezoneName: "America/New_York",
        regularMarketTime: new Date("2026-07-14T00:00:00Z"),
        symbol,
      },
      quotes: [
        {
          close: 200,
          date: new Date("2026-07-11T00:00:00Z"),
          high: 202,
          low: 197,
          open: 199,
          volume: 1,
        },
      ],
    }));
    const search = vi.fn(async (_query: string, options: Readonly<Record<string, unknown>>) =>
      options.newsCount === 0
        ? {
            quotes: [
              {
                exchange: "NMS",
                isYahooFinance: true,
                quoteType: "EQUITY",
                shortname: "Apple Inc.",
                symbol: "AAPL",
              },
            ],
          }
        : {
            news: [
              {
                link: "https://finance.yahoo.com/news/example",
                providerPublishTime: new Date("2026-07-14T00:00:00Z"),
                publisher: "Yahoo Finance",
                title: "Example",
                uuid: "news-1",
              },
            ],
          },
    );
    const quoteSummary = vi.fn(async () => ({
      calendarEvents: {
        earnings: {
          earningsDate: [new Date("2026-07-30T20:00:00Z")],
          isEarningsDateEstimate: true,
        },
      },
      earnings: { earningsChart: { quarterly: [] } },
      financialData: {
        financialCurrency: "USD",
        numberOfAnalystOpinions: 42,
        targetMeanPrice: 225,
      },
      summaryDetail: { marketCap: 3_000_000_000_000 },
    }));
    const provider = new YahooMarketDataProvider({
      client: fakeClient({ chart, quote, quoteSummary, search }),
    });
    const asset = { provider: "YAHOO" as const, providerSymbol: "AAPL" };

    await expect(
      provider.searchAssets({ limit: 10, query: "apple" }, context),
    ).resolves.toHaveLength(1);
    await expect(
      provider.getChart(
        {
          ...asset,
          includeEvents: true,
          includePrePost: false,
          interval: "1d",
          period1: "2026-01-01T00:00:00.000Z",
          period2: "2027-01-01T00:00:00.000Z",
        },
        context,
      ),
    ).resolves.toMatchObject({ bars: [expect.objectContaining({ close: "200" })] });
    await expect(provider.getFundamentals(asset, context)).resolves.toMatchObject({
      marketCapitalization: "3000000000000",
    });
    await expect(provider.getDividends(asset, context)).resolves.toMatchObject({
      events: [expect.objectContaining({ amount: "0.25" })],
    });
    await expect(provider.getAnalystTargets(asset, context)).resolves.toMatchObject({
      mean: "225",
    });
    await expect(provider.getEarnings(asset, context)).resolves.toMatchObject({ isEstimate: true });
    await expect(provider.getNews(asset, 10, context)).resolves.toHaveLength(1);
    await expect(
      provider.getFxQuote({ provider: "YAHOO", providerSymbol: "USDSGD=X" }, context),
    ).resolves.toMatchObject({ rate: "1.35" });
  });

  it("classifies upstream validation drift without exposing its raw result", async () => {
    const changed = Object.assign(new Error("raw provider response details"), {
      name: "FailedYahooValidationError",
      result: { secret: "must not escape" },
    });
    const provider = new YahooMarketDataProvider({
      client: fakeClient({ chart: vi.fn().mockRejectedValue(changed) }),
    });

    await expect(
      provider.getChart(
        {
          includeEvents: true,
          includePrePost: false,
          interval: "1d",
          period1: "2026-01-01T00:00:00.000Z",
          period2: "2026-07-01T00:00:00.000Z",
          provider: "YAHOO",
          providerSymbol: "AAPL",
        },
        context,
      ),
    ).rejects.toEqual(
      expect.objectContaining({
        failure: expect.objectContaining({
          code: "UPSTREAM_RESPONSE_CHANGED",
          safeMessage: "The provider response did not match the expected schema.",
        }),
      }),
    );
    await expect(
      provider.getChart(
        {
          includeEvents: true,
          includePrePost: false,
          interval: "1d",
          period1: "2026-01-01T00:00:00.000Z",
          period2: "2026-07-01T00:00:00.000Z",
          provider: "YAHOO",
          providerSymbol: "AAPL",
        },
        context,
      ),
    ).rejects.toBeInstanceOf(MarketDataProviderError);
  });

  it("classifies timeout, rate-limit, network, and invalid-request failures safely", async () => {
    const timeout = Object.assign(new Error("private timeout details"), { name: "TimeoutError" });
    const timeoutProvider = new YahooMarketDataProvider({
      client: fakeClient({ search: vi.fn().mockRejectedValue(timeout) }),
    });
    await expect(
      timeoutProvider.searchAssets({ limit: 1, query: "AAPL" }, context),
    ).rejects.toMatchObject({ failure: { code: "TIMEOUT", retryable: true } });

    const limitedProvider = new YahooMarketDataProvider({
      client: fakeClient({ search: vi.fn().mockRejectedValue({ status: 429 }) }),
    });
    await expect(
      limitedProvider.searchAssets({ limit: 1, query: "AAPL" }, context),
    ).rejects.toMatchObject({ failure: { code: "RATE_LIMITED", retryable: true } });

    const networkProvider = new YahooMarketDataProvider({
      client: fakeClient({ search: vi.fn().mockRejectedValue(new TypeError("socket detail")) }),
    });
    await expect(
      networkProvider.searchAssets({ limit: 1, query: "AAPL" }, context),
    ).rejects.toMatchObject({ failure: { code: "NETWORK", retryable: true } });

    const provider = new YahooMarketDataProvider({ client: fakeClient() });
    await expect(provider.searchAssets({ limit: 0, query: "" }, context)).rejects.toMatchObject({
      failure: { code: "INVALID_REQUEST" },
    });
    await expect(
      provider.getNews({ provider: "YAHOO", providerSymbol: "AAPL" }, 0, context),
    ).rejects.toMatchObject({ failure: { code: "INVALID_REQUEST" } });
    const invalid = await provider.getQuotes(
      [{ provider: "FIXTURE", providerSymbol: "AAPL" }],
      context,
    );
    expect(invalid.get("AAPL")).toMatchObject({ failure: { code: "INVALID_REQUEST" }, ok: false });
  });
});
