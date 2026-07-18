import { describe, expect, it } from "vitest";

import {
  MarketDataProviderError,
  type MarketDataProvider,
} from "@/application/ports/market-data-provider";
import type {
  ChartRequest,
  NormalizedChart,
  NormalizedFxQuote,
  NormalizedQuote,
  ProviderAssetRef,
  ProviderCapabilities,
  ProviderFailure,
  ProviderItemResult,
  ProviderRequestContext,
} from "@/domain/market-data/types";
import { HybridMarketDataProvider } from "@/infrastructure/market-data/ibkr/hybrid-provider";
import { IbkrMarketDataProvider } from "@/infrastructure/market-data/ibkr/ibkr-provider";

const NOW = "2026-07-18T12:00:00.000Z";
const context: ProviderRequestContext = {
  attemptedAt: NOW,
  locale: "en-SG",
  requestId: "test-request",
  signal: new AbortController().signal,
};

function client(input: {
  readonly contracts?: unknown;
  readonly snapshots?: unknown;
  readonly history?: unknown;
}) {
  return {
    async searchContracts() {
      return input.contracts ?? [];
    },
    async getSnapshots() {
      return input.snapshots ?? [];
    },
    async getHistory() {
      return input.history ?? { data: [] };
    },
  };
}

const AAPL_CONTRACT = [
  {
    conid: 265598,
    symbol: "AAPL",
    companyName: "Apple Inc.",
    secType: "STK",
    currency: "USD",
    description: "NASDAQ; USD",
  },
];

const AAPL_SNAPSHOT = [
  {
    conid: 265598,
    "31": "230.50",
    "70": "232.10",
    "71": "227.25",
    "7295": "229.00",
    "7741": "228.00",
    "7762": "1.2M",
    "6509": "R",
    _updated: Date.parse(NOW),
  },
];

function failure(code: ProviderFailure["code"]): ProviderFailure {
  return {
    code,
    occurredAt: NOW,
    provider: "IBKR",
    retryable: false,
    retryAfterSeconds: null,
    safeMessage: "IBKR unavailable in deterministic test.",
  };
}

function capabilities(provider: "YAHOO" | "IBKR"): ProviderCapabilities {
  return {
    provider,
    supportedCapabilities: [
      "SEARCH",
      "QUOTE",
      "CHART",
      "FUNDAMENTALS",
      "DIVIDENDS",
      "ANALYST_TARGETS",
      "EARNINGS",
      "NEWS",
      "FX",
    ],
    maxQuoteBatchSize: 100,
    chartIntervals: ["1d"],
    supportsBatchQuotes: true,
    supportsSearch: true,
    supportsNews: true,
    supportsDividends: true,
    supportsSplits: true,
    supportsFundamentals: true,
    supportsAnalystTargets: true,
    supportsEarnings: true,
    supportsFx: true,
    guaranteesRealtime: false,
  };
}

function quote(asset: ProviderAssetRef): NormalizedQuote {
  return {
    provider: "YAHOO",
    providerSymbol: asset.providerSymbol,
    sourceLabel: "Yahoo Finance (unofficial)",
    sourceTimestamp: NOW,
    currency: "USD",
    regularMarketPrice: "231",
    regularMarketPreviousClose: "228",
    regularMarketOpen: "229",
    regularMarketDayLow: "227",
    regularMarketDayHigh: "232",
    regularMarketVolume: "1000",
    regularMarketChange: "3",
    regularMarketChangePercent: "1.315789473684210526",
    regularMarketTime: NOW,
    preMarketPrice: null,
    preMarketChange: null,
    preMarketChangePercent: null,
    preMarketTime: null,
    postMarketPrice: null,
    postMarketChange: null,
    postMarketChangePercent: null,
    postMarketTime: null,
    session: "REGULAR",
    exchangeDelayMinutes: 15,
  };
}

function yahooStub(): MarketDataProvider {
  return {
    name: "YAHOO",
    mode: "LIVE",
    capabilities: capabilities("YAHOO"),
    async searchAssets() {
      return [];
    },
    async getQuotes(assets) {
      return new Map(
        assets.map((asset) => [asset.providerSymbol, { ok: true, value: quote(asset) } as const]),
      );
    },
    async getChart(request) {
      return {
        provider: "YAHOO",
        providerSymbol: request.providerSymbol,
        sourceLabel: "Yahoo Finance (unofficial)",
        sourceTimestamp: NOW,
        currency: "USD",
        exchangeTimezone: "America/New_York",
        interval: request.interval,
        bars: [],
        dividends: [],
        splits: [],
      };
    },
    async getFundamentals() {
      throw new Error("not used");
    },
    async getDividends() {
      throw new Error("not used");
    },
    async getAnalystTargets() {
      throw new Error("not used");
    },
    async getEarnings() {
      throw new Error("not used");
    },
    async getNews() {
      return [];
    },
    async getFxQuote(pair): Promise<NormalizedFxQuote> {
      return {
        provider: "YAHOO",
        providerSymbol: pair.providerSymbol,
        sourceLabel: "Yahoo Finance (unofficial)",
        sourceTimestamp: NOW,
        baseCurrency: "USD",
        quoteCurrency: "SGD",
        rate: "1.28",
        freshness: "DELAYED",
      };
    },
  };
}

describe("IBKR market-data provider", () => {
  it("normalizes a live US quote and persists the conid binding", async () => {
    const saved: unknown[] = [];
    const provider = new IbkrMarketDataProvider({
      client: client({ contracts: AAPL_CONTRACT, snapshots: AAPL_SNAPSHOT }),
      bindings: {
        findResolvedByCanonicalSymbol() {
          return null;
        },
        saveResolvedByCanonicalSymbol(symbol, binding) {
          saved.push({ symbol, binding });
          return null;
        },
      },
    });

    const result = await provider.getQuotes(
      [{ provider: "YAHOO", providerSymbol: "AAPL" }],
      context,
    );
    expect(result.get("AAPL")).toEqual({
      ok: true,
      value: expect.objectContaining({
        provider: "IBKR",
        providerId: "265598",
        providerSymbol: "AAPL",
        sourceLabel: "Interactive Brokers (live)",
        sourceTimestamp: NOW,
        currency: "USD",
        regularMarketPrice: "230.5",
        regularMarketPreviousClose: "228",
        regularMarketChange: "2.5",
        regularMarketVolume: "1200000",
      }),
    });
    expect(saved).toEqual([
      {
        symbol: "AAPL",
        binding: expect.objectContaining({
          provider: "IBKR",
          providerExternalId: "265598",
          currency: "USD",
          identityConfidence: "CONFIRMED",
        }),
      },
    ]);
  });

  it("normalizes an SGX ETF and USD/SGD FX pair", async () => {
    const sgProvider = new IbkrMarketDataProvider({
      client: client({
        contracts: [
          {
            conid: "123456",
            symbol: "ES3",
            companyName: "SPDR STI ETF",
            secType: "STK",
            currency: "SGD",
            description: "SGX; SGD",
          },
        ],
      }),
    });
    await expect(
      sgProvider.searchAssets({ query: "ES3", marketHint: "SG", limit: 10 }, context),
    ).resolves.toEqual([
      expect.objectContaining({
        provider: "IBKR",
        providerId: "123456",
        providerSymbol: "ES3.SI",
        displaySymbol: "ES3",
        assetType: "SG_ETF",
        currency: "SGD",
      }),
    ]);

    const fxProvider = new IbkrMarketDataProvider({
      client: client({
        contracts: [
          {
            conid: "12087792",
            symbol: "USD",
            companyName: "USD/SGD",
            secType: "CASH",
            currency: "SGD",
            description: "IDEALPRO SGD",
          },
        ],
        snapshots: [
          {
            conid: "12087792",
            "31": "1.2815",
            "6509": "D",
            _updated: Date.parse(NOW),
          },
        ],
      }),
    });
    await expect(
      fxProvider.getFxQuote({ provider: "YAHOO", providerSymbol: "USDSGD=X" }, context),
    ).resolves.toMatchObject({
      provider: "IBKR",
      providerId: "12087792",
      baseCurrency: "USD",
      quoteCurrency: "SGD",
      rate: "1.2815",
      freshness: "DELAYED",
    });
  });

  it("refuses ambiguous contracts and reports missing entitlements", async () => {
    const ambiguous = new IbkrMarketDataProvider({
      client: client({
        contracts: [...AAPL_CONTRACT, { ...AAPL_CONTRACT[0], conid: 999999 }],
      }),
    });
    const result = await ambiguous.getQuotes(
      [{ provider: "YAHOO", providerSymbol: "AAPL" }],
      context,
    );
    expect(result.get("AAPL")).toMatchObject({
      ok: false,
      failure: { code: "AMBIGUOUS_CONTRACT", provider: "IBKR" },
    });

    const unsubscribed = new IbkrMarketDataProvider({
      client: client({
        contracts: AAPL_CONTRACT,
        snapshots: [{ ...AAPL_SNAPSHOT[0], "6509": "N" }],
      }),
    });
    const noEntitlement = await unsubscribed.getQuotes(
      [{ provider: "YAHOO", providerSymbol: "AAPL" }],
      context,
    );
    expect(noEntitlement.get("AAPL")).toMatchObject({
      ok: false,
      failure: { code: "ENTITLEMENT_REQUIRED" },
    });
  });

  it("normalizes, orders, deduplicates, and validates bounded history", async () => {
    const provider = new IbkrMarketDataProvider({
      client: client({
        contracts: AAPL_CONTRACT,
        history: {
          mdAvailability: "R",
          data: [
            { t: Date.parse("2026-07-17T00:00:00.000Z"), o: 228, h: 232, l: 227, c: 231, v: 1000 },
            { t: Date.parse("2026-07-16T00:00:00.000Z"), o: 225, h: 229, l: 224, c: 228, v: 900 },
            { t: Date.parse("2026-07-17T00:00:00.000Z"), o: 229, h: 233, l: 228, c: 232, v: 1200 },
            { t: Date.parse("2026-07-15T00:00:00.000Z"), o: 230, h: 220, l: 210, c: 225, v: 800 },
          ],
        },
      }),
    });
    const chart = await provider.getChart(
      {
        provider: "YAHOO",
        providerSymbol: "AAPL",
        period1: "2026-06-18T00:00:00.000Z",
        period2: "2026-07-18T00:00:00.000Z",
        interval: "1d",
        includePrePost: false,
        includeEvents: true,
      },
      context,
    );
    expect(chart.provider).toBe("IBKR");
    expect(chart.bars).toEqual([
      expect.objectContaining({ time: "2026-07-16T00:00:00.000Z", close: "228" }),
      expect.objectContaining({ time: "2026-07-17T00:00:00.000Z", close: "232" }),
    ]);
    expect(chart.dividends).toEqual([]);
  });
});

describe("hybrid IBKR and Yahoo provider", () => {
  it("uses Yahoo after an IBKR quote failure and preserves actual provider provenance", async () => {
    const ibkr = new IbkrMarketDataProvider({
      client: client({
        contracts: AAPL_CONTRACT,
        snapshots: [{ ...AAPL_SNAPSHOT[0], "6509": "O" }],
      }),
    });
    const hybrid = new HybridMarketDataProvider({ ibkr, yahoo: yahooStub() });
    const result = await hybrid.getQuotes([{ provider: "YAHOO", providerSymbol: "AAPL" }], context);
    expect(result.get("AAPL")).toEqual({
      ok: true,
      value: expect.objectContaining({
        provider: "YAHOO",
        regularMarketPrice: "231",
        fallback: {
          attemptedProvider: "IBKR",
          reasonCode: "IBKR_ENTITLEMENT_REQUIRED",
        },
      }),
    });
  });
});
