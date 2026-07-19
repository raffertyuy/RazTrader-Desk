import { describe, expect, it } from "vitest";

import type { MarketDataProvider } from "@/application/ports/market-data-provider";
import type {
  NormalizedFxQuote,
  NormalizedQuote,
  ProviderAssetRef,
  ProviderCapabilities,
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
  readonly details?: unknown;
  readonly snapshots?: unknown;
  readonly history?: unknown;
}) {
  return {
    async searchContracts() {
      return input.contracts ?? [];
    },
    async getContractInfo(requestedConid: string) {
      if (input.details !== undefined) return input.details;
      const contracts = Array.isArray(input.contracts) ? input.contracts : [];
      const match = contracts.find((value) => {
        if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
        const id = (value as Readonly<Record<string, unknown>>).conid;
        return String(id) === requestedConid;
      }) as Readonly<Record<string, unknown>> | undefined;
      if (match === undefined) return {};
      const description =
        typeof match.description === "string" ? match.description.split(";")[0]?.trim() : null;
      return {
        conid: match.conid,
        ticker: match.symbol,
        secType: match.secType,
        currency: match.currency,
        listingExchange: description,
        companyName: match.companyName,
      };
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

function historyBars(count: number) {
  const start = Date.parse("2026-01-01T00:00:00.000Z");
  return Array.from({ length: count }, (_, index) => ({
    t: start + index * 60_000,
    o: 100,
    h: 102,
    l: 99,
    c: 101,
    v: 1_000,
  }));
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

  it("does not trust a non-IBKR numeric provider ID as a conid", async () => {
    const searchedSymbols: string[] = [];
    const requestedConids: string[][] = [];
    const provider = new IbkrMarketDataProvider({
      client: {
        async searchContracts(symbol) {
          searchedSymbols.push(symbol);
          return AAPL_CONTRACT;
        },
        async getContractInfo(conid) {
          return {
            conid,
            ticker: "AAPL",
            secType: "STK",
            currency: "USD",
            listingExchange: "NASDAQ",
            companyName: "Apple Inc.",
          };
        },
        async getSnapshots(conids) {
          requestedConids.push([...conids]);
          return AAPL_SNAPSHOT;
        },
        async getHistory() {
          return { data: [] };
        },
      },
    });

    const result = await provider.getQuotes(
      [{ provider: "YAHOO", providerId: "999999", providerSymbol: "AAPL" }],
      context,
    );

    expect(searchedSymbols).toEqual(["AAPL"]);
    expect(requestedConids).toEqual([["265598"]]);
    expect(result.get("AAPL")).toMatchObject({
      ok: true,
      value: { provider: "IBKR", providerId: "265598" },
    });
  });

  it("accepts the vendor's snake-case contract-info shape after exact verification", async () => {
    const saved: unknown[] = [];
    const provider = new IbkrMarketDataProvider({
      client: client({
        contracts: AAPL_CONTRACT,
        details: {
          con_id: 265598,
          symbol: "AAPL",
          local_symbol: "AAPL",
          instrument_type: "STK",
          currency: "USD",
          exchange: "SMART",
          valid_exchanges: "SMART,NASDAQ",
          company_name: "APPLE INC",
        },
        snapshots: AAPL_SNAPSHOT,
      }),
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
    expect(result.get("AAPL")).toMatchObject({
      ok: true,
      value: { provider: "IBKR", providerId: "265598", currency: "USD" },
    });
    expect(saved).toEqual([
      {
        symbol: "AAPL",
        binding: expect.objectContaining({
          providerExternalId: "265598",
          exchangeCode: "SMART",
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
        details: {
          conid: "12087792",
          ticker: "USD",
          secType: "CASH",
          currency: "SGD",
          listingExchange: "IDEALPRO",
          companyName: "USD/SGD",
        },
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

  it("rejects an unsupported contract shape instead of guessing a binding", async () => {
    const provider = new IbkrMarketDataProvider({
      client: client({
        contracts: [
          {
            conid: "999999",
            symbol: "AAPL",
            companyName: "Apple option",
            secType: "OPT",
            currency: "USD",
            description: "NASDAQ; USD",
          },
        ],
      }),
    });

    const result = await provider.getQuotes(
      [{ provider: "YAHOO", providerSymbol: "AAPL" }],
      context,
    );

    expect(result.get("AAPL")).toMatchObject({
      ok: false,
      failure: {
        code: "NOT_FOUND",
        provider: "IBKR",
        safeMessage: "IBKR returned no matching supported contract.",
      },
    });
  });

  it("refuses ambiguous contracts and reports missing entitlements", async () => {
    let ambiguousDetailCalls = 0;
    const ambiguousClient = client({
      contracts: [...AAPL_CONTRACT, { ...AAPL_CONTRACT[0], conid: 999999 }],
    });
    const ambiguous = new IbkrMarketDataProvider({
      client: {
        ...ambiguousClient,
        async getContractInfo(conid) {
          ambiguousDetailCalls += 1;
          return ambiguousClient.getContractInfo(conid);
        },
      },
    });
    const result = await ambiguous.getQuotes(
      [{ provider: "YAHOO", providerSymbol: "AAPL" }],
      context,
    );
    expect(result.get("AAPL")).toMatchObject({
      ok: false,
      failure: { code: "AMBIGUOUS_CONTRACT", provider: "IBKR" },
    });
    expect(ambiguousDetailCalls).toBe(0);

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

  it("leaves a unique search result unbound when exact contract details do not match", async () => {
    const saved: unknown[] = [];
    const provider = new IbkrMarketDataProvider({
      client: client({
        contracts: AAPL_CONTRACT,
        details: {
          conid: 265598,
          ticker: "AAPL",
          secType: "STK",
          currency: "SGD",
          listingExchange: "NASDAQ",
        },
      }),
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
    expect(result.get("AAPL")).toMatchObject({
      ok: false,
      failure: {
        code: "NOT_FOUND",
        provider: "IBKR",
        retryable: false,
      },
    });
    expect(saved).toEqual([]);
  });

  it("rejects an unsafe or overlong listing exchange without truncating or binding it", async () => {
    const saved: unknown[] = [];
    const provider = new IbkrMarketDataProvider({
      client: client({
        contracts: AAPL_CONTRACT,
        details: {
          con_id: 265598,
          symbol: "AAPL",
          instrument_type: "STK",
          currency: "USD",
          listing_exchange: "X".repeat(33),
        },
      }),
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
    expect(result.get("AAPL")).toMatchObject({
      ok: false,
      failure: { code: "NOT_FOUND", provider: "IBKR" },
    });
    expect(saved).toEqual([]);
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

  it("accepts 1,000 history points and rejects 1,001", async () => {
    const request = {
      provider: "YAHOO" as const,
      providerSymbol: "AAPL",
      period1: "2026-01-01T00:00:00.000Z",
      period2: "2026-01-08T00:00:00.000Z",
      interval: "1d" as const,
      includePrePost: false,
      includeEvents: false,
    };
    const bounded = new IbkrMarketDataProvider({
      client: client({
        contracts: AAPL_CONTRACT,
        history: { mdAvailability: "R", data: historyBars(1_000) },
      }),
    });
    const boundedChart = await bounded.getChart(request, context);
    expect(boundedChart.provider).toBe("IBKR");
    expect(boundedChart.bars).toHaveLength(1_000);

    const oversized = new IbkrMarketDataProvider({
      client: client({
        contracts: AAPL_CONTRACT,
        history: { mdAvailability: "R", data: historyBars(1_001) },
      }),
    });
    await expect(oversized.getChart(request, context)).rejects.toMatchObject({
      failure: { code: "INVALID_REQUEST", provider: "IBKR" },
    });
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
