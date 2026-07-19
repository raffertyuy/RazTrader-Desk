import type {
  CacheMetadata,
  CachedResult,
  MarketDataCapability,
  NormalizedQuote,
  ProviderAssetRef,
  ProviderFailure,
  ProviderItemResult,
  ProviderSourced,
} from "@/domain/market-data/types";
import type { ProviderCapabilityRequest } from "@/application/ports/market-data-provider";

import type {
  MarketDataExecutor,
  MarketDataReadOptions,
  ProviderDataFor,
  ProviderRequestFor,
} from "./market-data-service";

function yahooRef<T extends ProviderAssetRef>(asset: T): T {
  return {
    ...asset,
    provider: "YAHOO",
    providerId: undefined,
  };
}

function ibkrRef<T extends ProviderAssetRef>(asset: T): T {
  return asset.provider === "IBKR"
    ? asset
    : {
        ...asset,
        providerId: undefined,
      };
}

function yahooRequest(request: ProviderCapabilityRequest): ProviderCapabilityRequest {
  let routed;
  switch (request.capability) {
    case "SEARCH":
      routed = request;
      break;
    case "QUOTE":
      routed = { ...request, assets: request.assets.map(yahooRef) };
      break;
    case "CHART":
      routed = { ...request, request: yahooRef(request.request) };
      break;
    case "DIVIDENDS":
      routed = { ...request, request: yahooRef(request.request) };
      break;
    case "FUNDAMENTALS":
    case "ANALYST_TARGETS":
    case "EARNINGS":
      routed = { ...request, asset: yahooRef(request.asset) };
      break;
    case "NEWS":
      routed = { ...request, asset: yahooRef(request.asset) };
      break;
    case "FX":
      routed = { ...request, pair: yahooRef(request.pair) };
      break;
  }
  return routed;
}

function fallbackReason(failure: ProviderFailure): string {
  switch (failure.code) {
    case "AUTHENTICATION_REQUIRED":
      return "IBKR_LOGIN_REQUIRED";
    case "ENTITLEMENT_REQUIRED":
      return "IBKR_ENTITLEMENT_REQUIRED";
    case "AMBIGUOUS_CONTRACT":
      return "IBKR_CONTRACT_AMBIGUOUS";
    case "PRIVACY_BLOCKED":
      return "IBKR_PRIVACY_REVIEW_REQUIRED";
    case "NOT_FOUND":
    case "NO_DATA":
    case "UNSUPPORTED_ASSET":
      return "IBKR_DATA_UNAVAILABLE";
    case "RATE_LIMITED":
      return "IBKR_RATE_LIMITED";
    case "MAINTENANCE":
    case "UPSTREAM_UNAVAILABLE":
      return "IBKR_MAINTENANCE";
    case "TIMEOUT":
    case "NETWORK":
      return "IBKR_GATEWAY_UNREACHABLE";
    case "CANCELLED":
      return "IBKR_REQUEST_CANCELLED";
    case "INVALID_REQUEST":
    case "UPSTREAM_RESPONSE_CHANGED":
    case "UNKNOWN":
      return "IBKR_REQUEST_FAILED";
  }
}

function withFallback<T extends ProviderSourced>(value: T, failure: ProviderFailure): T {
  const reasonCode = fallbackReason(failure);
  return {
    ...value,
    fallback: { attemptedProvider: "IBKR", reasonCode },
    sourceLabel: `${value.sourceLabel} — fallback after ${reasonCode}`,
  };
}

function fallbackMetadata<T>(result: CachedResult<T>, failure: ProviderFailure): CachedResult<T> {
  return {
    ...result,
    cache: {
      ...result.cache,
      fallback: {
        attemptedProvider: "IBKR",
        reasonCode: fallbackReason(failure),
      },
    },
  };
}

function chartDays(chart: ProviderRequestFor<"CHART">["request"]): number {
  const start = Date.parse(chart.period1);
  const end = Date.parse(chart.period2);
  return Number.isFinite(start) && Number.isFinite(end) && end > start
    ? Math.ceil((end - start) / 86_400_000)
    : 0;
}

function usablePreferred<T>(result: CachedResult<T>): boolean {
  return (
    result.data !== null &&
    result.cache.state !== "UNAVAILABLE" &&
    !(result.cache.state === "STALE" && result.cache.lastFailure !== null)
  );
}

export class RoutedMarketDataService implements MarketDataExecutor {
  public constructor(
    private readonly dependencies: {
      readonly ibkr: MarketDataExecutor;
      readonly yahoo: MarketDataExecutor;
    },
  ) {}

  private async quoteAsset(
    asset: ProviderAssetRef,
    options: MarketDataReadOptions,
  ): Promise<CachedResult<ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>>> {
    const preferred = await this.dependencies.ibkr.execute(
      { assets: [ibkrRef(asset)], capability: "QUOTE" },
      options,
    );
    const preferredItem = preferred.data?.get(asset.providerSymbol);
    if (preferredItem?.ok === true && usablePreferred(preferred)) return preferred;

    const preferredFailure =
      preferredItem?.ok === false ? preferredItem.failure : preferred.cache.lastFailure;
    const fallback = await this.dependencies.yahoo.execute(
      { assets: [yahooRef(asset)], capability: "QUOTE" },
      options,
    );
    const fallbackItem = fallback.data?.get(asset.providerSymbol);
    if (fallbackItem?.ok === true && preferredFailure !== null) {
      const value = withFallback(fallbackItem.value, preferredFailure);
      return fallbackMetadata(
        {
          cache: fallback.cache,
          data: new Map([[asset.providerSymbol, { ok: true, value } as const]]),
        },
        preferredFailure,
      );
    }
    if (preferredItem?.ok === true) return preferred;
    return fallback;
  }

  private async quote(
    request: ProviderRequestFor<"QUOTE">,
    options: MarketDataReadOptions,
  ): Promise<CachedResult<ProviderDataFor<"QUOTE">>> {
    if (request.assets.length === 0) {
      return this.dependencies.yahoo.execute(
        yahooRequest(request) as ProviderRequestFor<"QUOTE">,
        options,
      );
    }
    const routed = await Promise.all(
      request.assets.map((asset) => this.quoteAsset(asset, options)),
    );
    const combined = new Map<string, ProviderItemResult<NormalizedQuote>>();
    const itemCaches = new Map<string, CacheMetadata>();
    for (let index = 0; index < request.assets.length; index += 1) {
      const asset = request.assets[index]!;
      const result = routed[index]!;
      itemCaches.set(asset.providerSymbol, result.cache);
      const item = result.data?.get(asset.providerSymbol);
      if (item !== undefined) {
        combined.set(asset.providerSymbol, item);
      } else if (result.cache.lastFailure !== null) {
        combined.set(asset.providerSymbol, {
          failure: result.cache.lastFailure,
          ok: false,
        });
      }
    }
    const representative =
      routed.find((result) => result.cache.state !== "UNAVAILABLE") ?? routed[0]!;
    return { cache: representative.cache, data: combined, itemCaches };
  }

  private async chart(
    request: ProviderRequestFor<"CHART">,
    options: MarketDataReadOptions,
  ): Promise<CachedResult<ProviderDataFor<"CHART">>> {
    if (chartDays(request.request) > 366) {
      return this.dependencies.yahoo.execute(
        yahooRequest(request) as ProviderRequestFor<"CHART">,
        options,
      );
    }

    const preferred = await this.dependencies.ibkr.execute(
      { ...request, request: ibkrRef(request.request) },
      options,
    );
    if (usablePreferred(preferred)) return preferred;

    const fallback = await this.dependencies.yahoo.execute(
      yahooRequest(request) as ProviderRequestFor<"CHART">,
      options,
    );
    const failure = preferred.cache.lastFailure;
    if (fallback.data !== null && failure !== null) {
      return fallbackMetadata(
        { cache: fallback.cache, data: withFallback(fallback.data, failure) },
        failure,
      );
    }
    return preferred.data !== null ? preferred : fallback;
  }

  private async fx(
    request: ProviderRequestFor<"FX">,
    options: MarketDataReadOptions,
  ): Promise<CachedResult<ProviderDataFor<"FX">>> {
    const preferred = await this.dependencies.ibkr.execute(
      { ...request, pair: ibkrRef(request.pair) },
      options,
    );
    if (usablePreferred(preferred)) return preferred;

    const fallback = await this.dependencies.yahoo.execute(
      yahooRequest(request) as ProviderRequestFor<"FX">,
      options,
    );
    const failure = preferred.cache.lastFailure;
    if (fallback.data !== null && failure !== null) {
      return fallbackMetadata(
        { cache: fallback.cache, data: withFallback(fallback.data, failure) },
        failure,
      );
    }
    return preferred.data !== null ? preferred : fallback;
  }

  public execute<C extends MarketDataCapability>(
    request: ProviderRequestFor<C>,
    options: MarketDataReadOptions = {},
  ): Promise<CachedResult<ProviderDataFor<C>>> {
    switch (request.capability) {
      case "QUOTE":
        return this.quote(request as ProviderRequestFor<"QUOTE">, options) as Promise<
          CachedResult<ProviderDataFor<C>>
        >;
      case "CHART":
        return this.chart(request as ProviderRequestFor<"CHART">, options) as Promise<
          CachedResult<ProviderDataFor<C>>
        >;
      case "FX":
        return this.fx(request as ProviderRequestFor<"FX">, options) as Promise<
          CachedResult<ProviderDataFor<C>>
        >;
      case "SEARCH":
      case "FUNDAMENTALS":
      case "DIVIDENDS":
      case "ANALYST_TARGETS":
      case "EARNINGS":
      case "NEWS":
        return this.dependencies.yahoo.execute(
          yahooRequest(request) as ProviderRequestFor<C>,
          options,
        ) as Promise<CachedResult<ProviderDataFor<C>>>;
    }
  }
}
