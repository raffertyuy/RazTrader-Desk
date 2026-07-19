import { describe, expect, it, vi } from "vitest";

import type { MarketDataProvider } from "@/application/ports/market-data-provider";
import type { Clock } from "@/application/ports/system";
import { MarketDataService } from "@/application/services/market-data-service";
import { quoteSection } from "@/application/services/market-workspace-service";
import { RoutedMarketDataService } from "@/application/services/routed-market-data-service";
import type {
  CacheMetadata,
  CachedResult,
  NormalizedChart,
  NormalizedQuote,
  ProviderFailure,
  ProviderItemResult,
  ProviderName,
} from "@/domain/market-data/types";
import { InMemoryMarketCacheRepository } from "@tests/integration/market-data/in-memory-market-cache";

const NOW = "2026-07-19T00:00:00.000Z";
const AAPL = { provider: "YAHOO" as const, providerSymbol: "AAPL" };
const QUOTE_REQUEST = { assets: [AAPL], capability: "QUOTE" as const };

function cacheMetadata(
  provider: ProviderName,
  overrides: Partial<CacheMetadata> = {},
): CacheMetadata {
  return {
    ageSeconds: 0,
    freshUntil: "2026-07-19T00:01:00.000Z",
    lastFailure: null,
    lastSuccessfulAt: NOW,
    provider,
    retrievedAt: NOW,
    revalidating: false,
    session: "REGULAR",
    sourceLabel: provider === "IBKR" ? "Interactive Brokers (live)" : "Yahoo Finance (unofficial)",
    sourceTimestamp: NOW,
    staleSince: null,
    state: "FRESH",
    fallback: null,
    ...overrides,
  };
}

function quote(provider: "YAHOO" | "IBKR", providerSymbol = "AAPL"): NormalizedQuote {
  return {
    provider,
    providerSymbol,
    sourceLabel: provider === "IBKR" ? "Interactive Brokers (live)" : "Yahoo Finance (unofficial)",
    sourceTimestamp: NOW,
    currency: "USD",
    regularMarketPrice: provider === "IBKR" ? "230.5" : "231",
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
    exchangeDelayMinutes: provider === "IBKR" ? 0 : 15,
  };
}

function quoteSuccess(
  provider: "YAHOO" | "IBKR",
  providerSymbol = "AAPL",
): CachedResult<ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>> {
  return {
    cache: cacheMetadata(provider),
    data: new Map([[providerSymbol, { ok: true, value: quote(provider, providerSymbol) }]]),
  };
}

function failure(provider: "YAHOO" | "IBKR", code: ProviderFailure["code"]): ProviderFailure {
  return {
    code,
    occurredAt: NOW,
    provider,
    retryable: code === "NETWORK" || code === "UPSTREAM_UNAVAILABLE",
    retryAfterSeconds: null,
    safeMessage: `${provider} market data is unavailable.`,
  };
}

function quoteFailure(
  code: ProviderFailure["code"],
  provider: "YAHOO" | "IBKR" = "IBKR",
  providerSymbol = "AAPL",
): CachedResult<ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>> {
  return {
    cache: cacheMetadata(provider),
    data: new Map([[providerSymbol, { ok: false, failure: failure(provider, code) }]]),
  };
}

function chart(provider: "YAHOO" | "IBKR"): NormalizedChart {
  return {
    provider,
    providerSymbol: "AAPL",
    sourceLabel: provider === "IBKR" ? "Interactive Brokers (live)" : "Yahoo Finance (unofficial)",
    sourceTimestamp: NOW,
    currency: "USD",
    exchangeTimezone: "America/New_York",
    interval: "1d",
    bars: [],
    dividends: [],
    splits: [],
  };
}

function unavailableChart(code: ProviderFailure["code"]): CachedResult<NormalizedChart> {
  const lastFailure = failure("IBKR", code);
  return {
    cache: cacheMetadata("IBKR", {
      lastFailure,
      state: "UNAVAILABLE",
    }),
    data: null,
  };
}

function stubService(result: CachedResult<unknown>) {
  const execute = vi.fn().mockResolvedValue(result);
  return {
    execute,
    service: { execute } as unknown as MarketDataService,
  };
}

function router(input: {
  readonly ibkr: CachedResult<unknown>;
  readonly yahoo: CachedResult<unknown>;
}) {
  const ibkr = stubService(input.ibkr);
  const yahoo = stubService(input.yahoo);
  return {
    ibkr,
    routed: new RoutedMarketDataService({
      ibkr: ibkr.service,
      yahoo: yahoo.service,
    }),
    yahoo,
  };
}

describe("routed hybrid market-data service", () => {
  it("routes Yahoo-only capabilities without consulting IBKR", async () => {
    const yahooResult = {
      cache: cacheMetadata("YAHOO"),
      data: [],
    } satisfies CachedResult<readonly never[]>;
    const { ibkr, routed, yahoo } = router({
      ibkr: quoteSuccess("IBKR"),
      yahoo: yahooResult,
    });
    const request = {
      capability: "SEARCH" as const,
      request: { limit: 10, query: "Apple" },
    };

    await expect(routed.execute(request)).resolves.toEqual(yahooResult);
    expect(yahoo.execute).toHaveBeenCalledOnce();
    expect(ibkr.execute).not.toHaveBeenCalled();
  });

  it("returns an IBKR quote without consulting Yahoo when IBKR succeeds", async () => {
    const ibkrResult = quoteSuccess("IBKR");
    const { ibkr, routed, yahoo } = router({
      ibkr: ibkrResult,
      yahoo: quoteSuccess("YAHOO"),
    });

    const result = await routed.execute(QUOTE_REQUEST);

    expect(result.cache).toEqual(ibkrResult.cache);
    expect(result.data).toEqual(ibkrResult.data);
    expect(result.itemCaches?.get("AAPL")).toEqual(ibkrResult.cache);
    expect(result.cache.provider).toBe("IBKR");
    expect(result.data?.get("AAPL")).toMatchObject({
      ok: true,
      value: { provider: "IBKR" },
    });
    expect(ibkr.execute).toHaveBeenCalledOnce();
    expect(yahoo.execute).not.toHaveBeenCalled();
  });

  it("does not pass a canonical Yahoo provider ID to IBKR as a contract ID", async () => {
    const { ibkr, routed } = router({
      ibkr: quoteSuccess("IBKR"),
      yahoo: quoteSuccess("YAHOO"),
    });

    await routed.execute({
      assets: [{ ...AAPL, providerId: "123456" }],
      capability: "QUOTE",
    });

    expect(ibkr.execute).toHaveBeenCalledWith(
      {
        assets: [{ ...AAPL, providerId: undefined }],
        capability: "QUOTE",
      },
      {},
    );
  });

  it("falls back to Yahoo after an IBKR quote failure and exposes fallback provenance", async () => {
    const { ibkr, routed, yahoo } = router({
      ibkr: quoteFailure("ENTITLEMENT_REQUIRED"),
      yahoo: quoteSuccess("YAHOO"),
    });

    const result = await routed.execute(QUOTE_REQUEST);

    expect(ibkr.execute).toHaveBeenCalledOnce();
    expect(yahoo.execute).toHaveBeenCalledOnce();
    expect(result.cache).toMatchObject({
      provider: "YAHOO",
      fallback: {
        attemptedProvider: "IBKR",
        reasonCode: "IBKR_ENTITLEMENT_REQUIRED",
      },
    });
    expect(result.data?.get("AAPL")).toMatchObject({
      ok: true,
      value: {
        provider: "YAHOO",
        fallback: {
          attemptedProvider: "IBKR",
          reasonCode: "IBKR_ENTITLEMENT_REQUIRED",
        },
      },
    });
  });

  it("keeps complete per-symbol cache metadata when a quote batch mixes IBKR and Yahoo", async () => {
    const privacyFailure = failure("IBKR", "PRIVACY_BLOCKED");
    const ibkr = stubService(quoteSuccess("IBKR"));
    ibkr.execute.mockResolvedValueOnce(quoteSuccess("IBKR")).mockResolvedValueOnce({
      ...quoteFailure("PRIVACY_BLOCKED", "IBKR", "MSFT"),
      cache: cacheMetadata("IBKR", {
        lastFailure: privacyFailure,
        state: "UNAVAILABLE",
      }),
    });
    const yahoo = stubService({
      ...quoteSuccess("YAHOO", "MSFT"),
      cache: cacheMetadata("YAHOO", {
        freshUntil: "2026-07-18T23:55:00.000Z",
        lastSuccessfulAt: "2026-07-18T23:54:00.000Z",
        retrievedAt: "2026-07-18T23:54:00.000Z",
        sourceTimestamp: "2026-07-18T23:53:00.000Z",
        staleSince: "2026-07-18T23:55:00.000Z",
        state: "STALE",
      }),
    });
    const routed = new RoutedMarketDataService({
      ibkr: ibkr.service,
      yahoo: yahoo.service,
    });

    const result = await routed.execute({
      assets: [AAPL, { provider: "YAHOO", providerSymbol: "MSFT" }],
      capability: "QUOTE",
    });
    const aaplSection = quoteSection(result, "AAPL");
    const msftSection = quoteSection(result, "MSFT");

    expect(result.itemCaches?.get("AAPL")).toMatchObject({
      provider: "IBKR",
      state: "FRESH",
      retrievedAt: NOW,
      fallback: null,
    });
    expect(result.itemCaches?.get("MSFT")).toMatchObject({
      provider: "YAHOO",
      state: "STALE",
      retrievedAt: "2026-07-18T23:54:00.000Z",
      staleSince: "2026-07-18T23:55:00.000Z",
      fallback: {
        attemptedProvider: "IBKR",
        reasonCode: "IBKR_PRIVACY_REVIEW_REQUIRED",
      },
    });
    expect(aaplSection.cache).toMatchObject({
      provider: "IBKR",
      state: "FRESH",
      retrievedAt: NOW,
      fallback: null,
    });
    expect(msftSection.cache).toMatchObject({
      provider: "YAHOO",
      state: "STALE",
      retrievedAt: "2026-07-18T23:54:00.000Z",
      staleSince: "2026-07-18T23:55:00.000Z",
      fallback: {
        attemptedProvider: "IBKR",
        reasonCode: "IBKR_PRIVACY_REVIEW_REQUIRED",
      },
    });
  });

  it("returns the actual Yahoo failure when both routed quote providers fail", async () => {
    const yahooFailure = quoteFailure("NETWORK", "YAHOO");
    const { routed } = router({
      ibkr: quoteFailure("UPSTREAM_UNAVAILABLE"),
      yahoo: yahooFailure,
    });

    const result = await routed.execute(QUOTE_REQUEST);

    expect(result.cache).toEqual(yahooFailure.cache);
    expect(result.data).toEqual(yahooFailure.data);
    expect(result.itemCaches?.get("AAPL")).toEqual(yahooFailure.cache);
    expect(result.cache.provider).toBe("YAHOO");
    expect(result.data?.get("AAPL")).toMatchObject({
      ok: false,
      failure: { provider: "YAHOO", code: "NETWORK" },
    });
  });

  it("uses a stale Yahoo quote after a failed stale IBKR refresh without relabelling it", async () => {
    const ibkrFailure = failure("IBKR", "NETWORK");
    const yahooFailure = failure("YAHOO", "NETWORK");
    const { routed } = router({
      ibkr: {
        ...quoteSuccess("IBKR"),
        cache: cacheMetadata("IBKR", {
          lastFailure: ibkrFailure,
          staleSince: NOW,
          state: "STALE",
        }),
      },
      yahoo: {
        ...quoteSuccess("YAHOO"),
        cache: cacheMetadata("YAHOO", {
          lastFailure: yahooFailure,
          staleSince: NOW,
          state: "STALE",
        }),
      },
    });

    const result = await routed.execute(QUOTE_REQUEST);

    expect(result.cache).toMatchObject({
      provider: "YAHOO",
      state: "STALE",
      lastFailure: { provider: "YAHOO" },
      fallback: {
        attemptedProvider: "IBKR",
        reasonCode: "IBKR_GATEWAY_UNREACHABLE",
      },
    });
    expect(result.data?.get("AAPL")).toMatchObject({
      ok: true,
      value: {
        provider: "YAHOO",
        fallback: {
          attemptedProvider: "IBKR",
          reasonCode: "IBKR_GATEWAY_UNREACHABLE",
        },
      },
    });
  });

  it("routes chart ranges longer than 366 days directly to Yahoo", async () => {
    const yahooResult = {
      cache: cacheMetadata("YAHOO"),
      data: chart("YAHOO"),
    } satisfies CachedResult<NormalizedChart>;
    const { ibkr, routed, yahoo } = router({
      ibkr: { cache: cacheMetadata("IBKR"), data: chart("IBKR") },
      yahoo: yahooResult,
    });
    const request = {
      capability: "CHART" as const,
      request: {
        ...AAPL,
        includeEvents: true,
        includePrePost: false,
        interval: "1d" as const,
        period1: "2025-01-01T00:00:00.000Z",
        period2: "2026-07-19T00:00:00.000Z",
      },
    };

    await expect(routed.execute(request)).resolves.toEqual(yahooResult);
    expect(yahoo.execute).toHaveBeenCalledOnce();
    expect(ibkr.execute).not.toHaveBeenCalled();
  });

  it("keeps a successful bounded IBKR chart wholly IBKR when events are requested", async () => {
    const ibkrResult = {
      cache: cacheMetadata("IBKR"),
      data: chart("IBKR"),
    } satisfies CachedResult<NormalizedChart>;
    const { ibkr, routed, yahoo } = router({
      ibkr: ibkrResult,
      yahoo: { cache: cacheMetadata("YAHOO"), data: chart("YAHOO") },
    });
    const request = {
      capability: "CHART" as const,
      request: {
        ...AAPL,
        includeEvents: true,
        includePrePost: false,
        interval: "1d" as const,
        period1: "2026-06-01T00:00:00.000Z",
        period2: "2026-07-01T00:00:00.000Z",
      },
    };

    await expect(routed.execute(request)).resolves.toEqual(ibkrResult);
    expect(ibkr.execute).toHaveBeenCalledOnce();
    expect(yahoo.execute).not.toHaveBeenCalled();
  });

  it("tries IBKR then Yahoo for a bounded chart and retains fallback provenance", async () => {
    const { ibkr, routed, yahoo } = router({
      ibkr: unavailableChart("NETWORK"),
      yahoo: { cache: cacheMetadata("YAHOO"), data: chart("YAHOO") },
    });
    const request = {
      capability: "CHART" as const,
      request: {
        ...AAPL,
        includeEvents: false,
        includePrePost: false,
        interval: "1d" as const,
        period1: "2026-06-01T00:00:00.000Z",
        period2: "2026-07-01T00:00:00.000Z",
      },
    };

    const result = await routed.execute(request);

    expect(ibkr.execute).toHaveBeenCalledOnce();
    expect(yahoo.execute).toHaveBeenCalledOnce();
    expect(ibkr.execute.mock.invocationCallOrder[0]).toBeLessThan(
      yahoo.execute.mock.invocationCallOrder[0]!,
    );
    expect(result.cache).toMatchObject({
      provider: "YAHOO",
      fallback: {
        attemptedProvider: "IBKR",
        reasonCode: "IBKR_GATEWAY_UNREACHABLE",
      },
    });
    expect(result.data).toMatchObject({
      provider: "YAHOO",
      fallback: {
        attemptedProvider: "IBKR",
        reasonCode: "IBKR_GATEWAY_UNREACHABLE",
      },
    });
  });

  it("keeps IBKR and Yahoo cache records in separate provider scopes", async () => {
    const cache = new InMemoryMarketCacheRepository();
    const clock: Clock = {
      now: () => new Date(NOW),
      nowMs: () => Date.parse(NOW),
    };
    const ibkrGetQuotes = vi
      .fn()
      .mockResolvedValue(
        new Map([["AAPL", { ok: false, failure: failure("IBKR", "ENTITLEMENT_REQUIRED") }]]),
      );
    const yahooGetQuotes = vi
      .fn()
      .mockResolvedValue(new Map([["AAPL", { ok: true, value: quote("YAHOO") }]]));
    const provider = (
      name: "YAHOO" | "IBKR",
      getQuotes: typeof ibkrGetQuotes,
    ): MarketDataProvider =>
      ({
        getQuotes,
        name,
      }) as unknown as MarketDataProvider;
    const service = (marketDataProvider: MarketDataProvider) =>
      new MarketDataService({
        cache,
        clock,
        provider: marketDataProvider,
        random: () => 0,
        sleep: async () => undefined,
      });
    const routed = new RoutedMarketDataService({
      ibkr: service(provider("IBKR", ibkrGetQuotes)),
      yahoo: service(provider("YAHOO", yahooGetQuotes)),
    });

    const first = await routed.execute(QUOTE_REQUEST);
    const second = await routed.execute(QUOTE_REQUEST);

    expect(first.cache.provider).toBe("YAHOO");
    expect(second.cache.provider).toBe("YAHOO");
    expect(ibkrGetQuotes).toHaveBeenCalledOnce();
    expect(yahooGetQuotes).toHaveBeenCalledOnce();
    expect([...cache.records.values()].map((record) => record.key.provider).sort()).toEqual([
      "IBKR",
      "YAHOO",
    ]);
    const ibkrRecord = [...cache.records.values()].find((record) => record.key.provider === "IBKR");
    const yahooRecord = [...cache.records.values()].find(
      (record) => record.key.provider === "YAHOO",
    );
    expect(JSON.stringify(ibkrRecord?.payload)).not.toContain('"provider":"YAHOO"');
    expect(JSON.stringify(yahooRecord?.payload)).toContain('"provider":"YAHOO"');
  });
});
