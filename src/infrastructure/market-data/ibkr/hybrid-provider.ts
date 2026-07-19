import {
  MarketDataProviderError,
  type MarketDataProvider,
} from "@/application/ports/market-data-provider";
import type {
  AnalystTargetSnapshot,
  AssetCandidate,
  AssetSearchRequest,
  ChartInterval,
  ChartRequest,
  DividendRequest,
  EarningsSnapshot,
  FundamentalSnapshot,
  NormalizedChart,
  NormalizedDividendHistory,
  NormalizedFxQuote,
  NormalizedQuote,
  ProviderAssetRef,
  ProviderCapabilities,
  ProviderFailure,
  ProviderItemResult,
  ProviderNewsItem,
  ProviderRequestContext,
  ProviderSourced,
} from "@/domain/market-data/types";
import { marketDataCapabilities } from "@/domain/market-data/types";

const chartIntervals: readonly ChartInterval[] = [
  "1m",
  "2m",
  "5m",
  "15m",
  "30m",
  "60m",
  "90m",
  "1h",
  "1d",
  "5d",
  "1wk",
  "1mo",
  "3mo",
];

const capabilities: ProviderCapabilities = Object.freeze({
  chartIntervals,
  guaranteesRealtime: false,
  maxQuoteBatchSize: 100,
  provider: "IBKR",
  supportedCapabilities: marketDataCapabilities,
  supportsAnalystTargets: true,
  supportsBatchQuotes: true,
  supportsDividends: true,
  supportsEarnings: true,
  supportsFundamentals: true,
  supportsFx: true,
  supportsNews: true,
  supportsSearch: true,
  supportsSplits: true,
});

function yahooRef(asset: ProviderAssetRef): ProviderAssetRef {
  return { provider: "YAHOO", providerSymbol: asset.providerSymbol };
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

export class HybridMarketDataProvider implements MarketDataProvider {
  public readonly name = "IBKR" as const;
  public readonly mode = "LIVE" as const;
  public readonly capabilities = capabilities;

  public constructor(
    private readonly dependencies: {
      readonly ibkr: MarketDataProvider;
      readonly yahoo: MarketDataProvider;
    },
  ) {}

  public searchAssets(
    request: AssetSearchRequest,
    context: ProviderRequestContext,
  ): Promise<readonly AssetCandidate[]> {
    return this.dependencies.yahoo.searchAssets(request, context);
  }

  public async getQuotes(
    assets: readonly ProviderAssetRef[],
    context: ProviderRequestContext,
  ): Promise<ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>> {
    const preferred = await this.dependencies.ibkr.getQuotes(assets, context);
    const result = new Map(preferred);
    const failed = assets.filter((asset) => preferred.get(asset.providerSymbol)?.ok !== true);
    if (failed.length === 0) return result;

    const fallback = await this.dependencies.yahoo.getQuotes(failed.map(yahooRef), context);
    for (const asset of failed) {
      const ibkrItem = preferred.get(asset.providerSymbol);
      const yahooItem = fallback.get(asset.providerSymbol);
      if (ibkrItem?.ok === false && yahooItem?.ok === true) {
        result.set(asset.providerSymbol, {
          ok: true,
          value: withFallback(yahooItem.value, ibkrItem.failure),
        });
      } else if (ibkrItem === undefined && yahooItem !== undefined) {
        result.set(asset.providerSymbol, yahooItem);
      }
    }
    return result;
  }

  public async getChart(
    request: ChartRequest,
    context: ProviderRequestContext,
  ): Promise<NormalizedChart> {
    try {
      const preferred = await this.dependencies.ibkr.getChart(request, context);
      if (!request.includeEvents) return preferred;
      try {
        const events = await this.dependencies.yahoo.getChart(
          { ...request, ...yahooRef(request) },
          context,
        );
        return { ...preferred, dividends: events.dividends, splits: events.splits };
      } catch {
        return preferred;
      }
    } catch (error) {
      const preferredFailure =
        error instanceof MarketDataProviderError
          ? error.failure
          : {
              code: "UNKNOWN" as const,
              occurredAt: context.attemptedAt,
              provider: "IBKR" as const,
              retryable: false,
              retryAfterSeconds: null,
              safeMessage: "IBKR market data failed unexpectedly.",
            };
      const fallback = await this.dependencies.yahoo.getChart(
        { ...request, ...yahooRef(request) },
        context,
      );
      return withFallback(fallback, preferredFailure);
    }
  }

  public getFundamentals(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<FundamentalSnapshot> {
    return this.dependencies.yahoo.getFundamentals(yahooRef(asset), context);
  }

  public getDividends(
    request: DividendRequest,
    context: ProviderRequestContext,
  ): Promise<NormalizedDividendHistory> {
    return this.dependencies.yahoo.getDividends({ ...request, ...yahooRef(request) }, context);
  }

  public getAnalystTargets(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<AnalystTargetSnapshot> {
    return this.dependencies.yahoo.getAnalystTargets(yahooRef(asset), context);
  }

  public getEarnings(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<EarningsSnapshot> {
    return this.dependencies.yahoo.getEarnings(yahooRef(asset), context);
  }

  public getNews(
    asset: ProviderAssetRef,
    limit: number,
    context: ProviderRequestContext,
  ): Promise<readonly ProviderNewsItem[]> {
    return this.dependencies.yahoo.getNews(yahooRef(asset), limit, context);
  }

  public async getFxQuote(
    pair: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<NormalizedFxQuote> {
    try {
      return await this.dependencies.ibkr.getFxQuote(pair, context);
    } catch (error) {
      const preferredFailure =
        error instanceof MarketDataProviderError
          ? error.failure
          : {
              code: "UNKNOWN" as const,
              occurredAt: context.attemptedAt,
              provider: "IBKR" as const,
              retryable: false,
              retryAfterSeconds: null,
              safeMessage: "IBKR market data failed unexpectedly.",
            };
      return withFallback(
        await this.dependencies.yahoo.getFxQuote(yahooRef(pair), context),
        preferredFailure,
      );
    }
  }
}
