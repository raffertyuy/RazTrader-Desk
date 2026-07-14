import { describe, expect, it } from "vitest";

import {
  YahooNormalizationError,
  normalizeYahooAnalystTargets,
  normalizeYahooChart,
  normalizeYahooDividends,
  normalizeYahooEarnings,
  normalizeYahooFundamentals,
  normalizeYahooFxQuote,
  normalizeYahooNews,
  normalizeYahooQuote,
  normalizeYahooSearchResults,
} from "@/infrastructure/market-data/yahoo/yahoo-normalizer";

describe("Yahoo provider normalization", () => {
  it("filters search results to supported assets with identity context", () => {
    const results = normalizeYahooSearchResults({
      quotes: [
        {
          exchange: "NMS",
          exchDisp: "NASDAQ",
          isYahooFinance: true,
          longname: "Apple Inc.",
          quoteType: "EQUITY",
          symbol: "AAPL",
        },
        {
          exchange: "OPR",
          isYahooFinance: true,
          quoteType: "OPTION",
          symbol: "AAPL260101C00200000",
        },
        {
          exchange: "CCY",
          isYahooFinance: true,
          quoteType: "CURRENCY",
          shortname: "USD/SGD",
          symbol: "USDSGD=X",
        },
      ],
    });

    expect(results.map(({ assetType, providerSymbol }) => ({ assetType, providerSymbol }))).toEqual(
      [
        { assetType: "US_STOCK", providerSymbol: "AAPL" },
        { assetType: "FOREX", providerSymbol: "USDSGD=X" },
      ],
    );
  });

  it("derives regular change safely and never invents SG extended-hours values", () => {
    expect(
      normalizeYahooQuote({
        currency: "SGD",
        exchangeDataDelayedBy: 10,
        marketState: "CLOSED",
        postMarketPrice: 3.4,
        preMarketPrice: 3.3,
        regularMarketDayHigh: 3.36,
        regularMarketDayLow: 3.3,
        regularMarketOpen: 3.31,
        regularMarketPreviousClose: 3.33,
        regularMarketPrice: 3.35,
        regularMarketTime: new Date("2026-07-14T09:00:00.000Z"),
        regularMarketVolume: 1_000_000,
        symbol: "ES3.SI",
      }),
    ).toMatchObject({
      postMarketPrice: null,
      preMarketPrice: null,
      provider: "YAHOO",
      regularMarketChange: "0.02",
      regularMarketPrice: "3.35",
      session: "CLOSED",
    });
  });

  it("represents forex as a weekday session", () => {
    expect(
      normalizeYahooQuote({
        currency: "SGD",
        marketState: "REGULAR",
        regularMarketPrice: 1.35,
        symbol: "USDSGD=X",
      }).session,
    ).toBe("FOREX_WEEKDAY");
  });

  it("sorts chart bars, coalesces exact duplicates, and drops invalid points", () => {
    const chart = normalizeYahooChart(
      {
        events: { dividends: [] },
        meta: {
          currency: "USD",
          exchangeTimezoneName: "America/New_York",
          regularMarketTime: new Date("2026-07-14T20:00:00.000Z"),
          symbol: "AAPL",
        },
        quotes: [
          {
            close: 11,
            date: new Date("2026-07-11T00:00:00Z"),
            high: 12,
            low: 9,
            open: 10,
            volume: 2,
          },
          {
            close: 10,
            date: new Date("2026-07-10T00:00:00Z"),
            high: 11,
            low: 8,
            open: 9,
            volume: 1,
          },
          {
            close: 10,
            date: new Date("2026-07-10T00:00:00Z"),
            high: 11,
            low: 8,
            open: 9,
            volume: 1,
          },
          {
            close: null,
            date: new Date("2026-07-12T00:00:00Z"),
            high: 13,
            low: 10,
            open: 12,
            volume: 3,
          },
          {
            close: 15,
            date: new Date("2026-07-13T00:00:00Z"),
            high: 14,
            low: 10,
            open: 12,
            volume: 3,
          },
        ],
      },
      "1d",
    );

    expect(chart.bars.map(({ time }) => time)).toEqual([
      "2026-07-10T00:00:00.000Z",
      "2026-07-11T00:00:00.000Z",
    ]);
  });

  it("rejects structurally changed upstream responses", () => {
    expect(() => normalizeYahooQuote({ symbol: "AAPL", regularMarketPrice: Number.NaN })).toThrow(
      YahooNormalizationError,
    );
    expect(() => normalizeYahooQuote({ symbol: "AAPL", regularMarketPrice: 0 })).toThrow(
      YahooNormalizationError,
    );
    expect(() => normalizeYahooChart({ quotes: [] }, "1d")).toThrow(YahooNormalizationError);
  });

  it("normalizes field-by-field fundamentals and analyst targets without invented metadata", () => {
    const asset = { provider: "YAHOO" as const, providerSymbol: "AAPL" };
    const fundamentals = normalizeYahooFundamentals(
      asset,
      {
        currency: "USD",
        quoteSourceName: "Nasdaq Real Time Price",
        regularMarketDayHigh: 202,
        regularMarketDayLow: 197,
        regularMarketOpen: 199,
        regularMarketPreviousClose: 198,
        regularMarketTime: new Date("2026-07-14T20:00:00Z"),
        regularMarketVolume: 51_000_000,
      },
      {
        calendarEvents: { earnings: { earningsDate: [new Date("2026-07-30T20:00:00Z")] } },
        defaultKeyStatistics: { forwardPE: 25, trailingEps: 7.5 },
        financialData: { financialCurrency: "USD", forwardEps: 8 },
        summaryDetail: {
          averageVolume: 52_000_000,
          dividendRate: 1,
          dividendYield: 0.005,
          fiftyTwoWeekHigh: 240,
          fiftyTwoWeekLow: 160,
          marketCap: 3_000_000_000_000,
          trailingPE: 26.6,
        },
      },
    );
    expect(fundamentals).toMatchObject({
      currency: "USD",
      marketCapitalization: "3000000000000",
      nextEarningsDates: ["2026-07-30T20:00:00.000Z"],
      sourceLabel: "Nasdaq Real Time Price",
    });

    expect(
      normalizeYahooAnalystTargets(asset, {
        financialData: {
          financialCurrency: "USD",
          numberOfAnalystOpinions: 42,
          targetHighPrice: 260,
          targetLowPrice: 180,
          targetMeanPrice: 225,
          targetMedianPrice: 224,
        },
      }),
    ).toMatchObject({ analystCount: 42, asOf: null, horizon: null, mean: "225" });
  });

  it("normalizes earnings, dividends, FX, and safe selected-symbol news", () => {
    const asset = { provider: "YAHOO" as const, providerSymbol: "AAPL" };
    expect(
      normalizeYahooEarnings(asset, {
        calendarEvents: {
          earnings: {
            earningsDate: [new Date("2026-07-30T20:00:00Z")],
            isEarningsDateEstimate: true,
          },
        },
        earnings: {
          earningsChart: {
            quarterly: [{ actual: 1.65, date: "2Q2026", estimate: 1.6 }],
          },
        },
      }),
    ).toMatchObject({
      isEstimate: true,
      quarterly: [{ actualEps: "1.65", estimatedEps: "1.6", period: "2Q2026" }],
    });

    expect(
      normalizeYahooDividends(asset, {
        events: {
          dividends: [{ amount: 0.25, date: new Date("2026-05-11T00:00:00Z") }],
        },
        meta: {
          currency: "USD",
          regularMarketTime: new Date("2026-07-14T20:00:00Z"),
        },
      }).events,
    ).toEqual([expect.objectContaining({ amount: "0.25", currency: "USD" })]);

    expect(
      normalizeYahooFxQuote({
        currency: "SGD",
        regularMarketPrice: 1.35,
        regularMarketTime: new Date("2026-07-14T00:00:00Z"),
        symbol: "USDSGD=X",
      }),
    ).toMatchObject({ baseCurrency: "USD", quoteCurrency: "SGD", rate: "1.35" });

    expect(
      normalizeYahooNews(
        asset,
        {
          news: [
            {
              link: "https://finance.yahoo.com/news/example",
              providerPublishTime: new Date("2026-07-14T00:00:00Z"),
              publisher: "Yahoo Finance",
              relatedTickers: ["AAPL"],
              thumbnail: { resolutions: [{ url: "https://s.yimg.com/example.jpg" }] },
              title: "Example story",
              uuid: "story-1",
            },
          ],
        },
        10,
      ),
    ).toEqual([expect.objectContaining({ headline: "Example story", providerItemId: "story-1" })]);
  });
});
