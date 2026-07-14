import YahooFinance from "yahoo-finance2";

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
  ProviderFailureCode,
  ProviderItemResult,
  ProviderNewsItem,
  ProviderRequestContext,
} from "@/domain/market-data/types";
import { marketDataCapabilities } from "@/domain/market-data/types";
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
} from "./yahoo-normalizer";

if (typeof window !== "undefined") {
  throw new Error("Yahoo market data is server-only and cannot be imported by client code.");
}

interface YahooModuleOptions {
  readonly fetchOptions: { readonly signal: AbortSignal };
}

export interface YahooClient {
  search(
    query: string,
    options: Readonly<Record<string, unknown>>,
    moduleOptions: YahooModuleOptions,
  ): Promise<unknown>;
  quote(
    symbols: readonly string[],
    options: Readonly<Record<string, unknown>>,
    moduleOptions: YahooModuleOptions,
  ): Promise<unknown>;
  chart(
    symbol: string,
    options: Readonly<Record<string, unknown>>,
    moduleOptions: YahooModuleOptions,
  ): Promise<unknown>;
  quoteSummary(
    symbol: string,
    options: Readonly<Record<string, unknown>>,
    moduleOptions: YahooModuleOptions,
  ): Promise<unknown>;
}

let singleton: YahooClient | null = null;

export function getYahooFinanceSingleton(): YahooClient {
  singleton ??= new YahooFinance({
    queue: { concurrency: 2, interval: 250 },
    validation: {
      allowAdditionalProps: true,
      logErrors: false,
      logOptionsErrors: false,
    },
    versionCheck: false,
  }) as unknown as YahooClient;
  return singleton;
}

const yahooChartIntervals: readonly ChartInterval[] = [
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
  chartIntervals: yahooChartIntervals,
  guaranteesRealtime: false,
  maxQuoteBatchSize: 50,
  provider: "YAHOO",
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

const SYMBOL_PATTERN = /^[A-Z0-9.^=_-]{1,32}$/;

function moduleOptions(context: ProviderRequestContext): YahooModuleOptions {
  return { fetchOptions: { signal: context.signal } };
}

function safeStatus(error: unknown): number | null {
  if (error === null || typeof error !== "object") {
    return null;
  }
  const raw = error as Record<string, unknown>;
  if (typeof raw.status === "number") {
    return raw.status;
  }
  if (typeof raw.statusCode === "number") {
    return raw.statusCode;
  }
  const response =
    raw.response !== null && typeof raw.response === "object"
      ? (raw.response as Record<string, unknown>)
      : null;
  return typeof response?.status === "number" ? response.status : null;
}

function classifyFailure(error: unknown, context: ProviderRequestContext): ProviderFailure {
  const name = error instanceof Error ? error.name : "";
  const status = safeStatus(error);
  let code: ProviderFailureCode = "UNKNOWN";
  let retryable = false;
  let safeMessage = "Yahoo Finance failed unexpectedly.";

  if (context.signal.aborted) {
    code = "CANCELLED";
    safeMessage = "The Yahoo Finance request was cancelled.";
  } else if (name === "FailedYahooValidationError" || error instanceof YahooNormalizationError) {
    code = "UPSTREAM_RESPONSE_CHANGED";
    safeMessage = "The provider response did not match the expected schema.";
  } else if (name === "TimeoutError" || name === "AbortError") {
    code = "TIMEOUT";
    retryable = true;
    safeMessage = "Yahoo Finance timed out.";
  } else if (status === 429) {
    code = "RATE_LIMITED";
    retryable = true;
    safeMessage = "Yahoo Finance temporarily rate-limited the request.";
  } else if (status !== null && status >= 500) {
    code = "UPSTREAM_UNAVAILABLE";
    retryable = true;
    safeMessage = "Yahoo Finance is temporarily unavailable.";
  } else if (status === 404) {
    code = "NOT_FOUND";
    safeMessage = "Yahoo Finance has no matching instrument.";
  } else if (name === "BadRequestError" || name === "InvalidOptionsError") {
    code = "INVALID_REQUEST";
    safeMessage = "Yahoo Finance rejected the validated request.";
  } else if (error instanceof TypeError) {
    code = "NETWORK";
    retryable = true;
    safeMessage = "Yahoo Finance could not be reached.";
  }

  return {
    code,
    occurredAt: context.attemptedAt,
    provider: "YAHOO",
    retryable,
    retryAfterSeconds: null,
    safeMessage,
  };
}

function failure(
  code: ProviderFailureCode,
  context: ProviderRequestContext,
  safeMessage: string,
): ProviderFailure {
  return {
    code,
    occurredAt: context.attemptedAt,
    provider: "YAHOO",
    retryable: false,
    retryAfterSeconds: null,
    safeMessage,
  };
}

function validateAsset(asset: ProviderAssetRef, context: ProviderRequestContext): string {
  if (asset.provider !== "YAHOO" || !SYMBOL_PATTERN.test(asset.providerSymbol)) {
    throw new MarketDataProviderError(
      failure("INVALID_REQUEST", context, "The provider asset reference is invalid."),
    );
  }
  return asset.providerSymbol;
}

function chunks<T>(values: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

function quoteMap(input: unknown): ReadonlyMap<string, unknown> {
  if (input instanceof Map) {
    return input as ReadonlyMap<string, unknown>;
  }
  if (Array.isArray(input)) {
    return new Map(
      input.flatMap((value) => {
        if (value === null || typeof value !== "object") {
          return [];
        }
        const raw = value as Record<string, unknown>;
        return typeof raw.symbol === "string" ? [[raw.symbol, value] as const] : [];
      }),
    );
  }
  if (input !== null && typeof input === "object") {
    return new Map(Object.entries(input as Record<string, unknown>));
  }
  throw new YahooNormalizationError("Yahoo quote batch has an invalid shape");
}

export interface YahooProviderOptions {
  readonly client?: YahooClient;
}

export class YahooMarketDataProvider implements MarketDataProvider {
  public readonly name = "YAHOO" as const;
  public readonly mode = "LIVE" as const;
  public readonly capabilities = capabilities;
  private readonly client: YahooClient;

  public constructor(options: YahooProviderOptions = {}) {
    this.client = options.client ?? getYahooFinanceSingleton();
  }

  public async searchAssets(
    request: AssetSearchRequest,
    context: ProviderRequestContext,
  ): Promise<readonly AssetCandidate[]> {
    const query = request.query.trim();
    if (query.length === 0 || [...query].length > 100 || request.limit < 1 || request.limit > 20) {
      throw new MarketDataProviderError(
        failure("INVALID_REQUEST", context, "The asset search request is invalid."),
      );
    }
    try {
      const raw = await this.client.search(
        query,
        {
          lang: context.locale,
          newsCount: 0,
          quotesCount: request.limit,
          region: request.marketHint === "SG" ? "SG" : "US",
        },
        moduleOptions(context),
      );
      return normalizeYahooSearchResults(raw, request.marketHint).slice(0, request.limit);
    } catch (error) {
      if (error instanceof MarketDataProviderError) {
        throw error;
      }
      throw new MarketDataProviderError(classifyFailure(error, context));
    }
  }

  public async getQuotes(
    assets: readonly ProviderAssetRef[],
    context: ProviderRequestContext,
  ): Promise<ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>> {
    const result = new Map<string, ProviderItemResult<NormalizedQuote>>();
    const valid: ProviderAssetRef[] = [];
    for (const asset of assets) {
      try {
        validateAsset(asset, context);
        valid.push(asset);
      } catch (error) {
        const itemFailure =
          error instanceof MarketDataProviderError
            ? error.failure
            : classifyFailure(error, context);
        result.set(asset.providerSymbol, { failure: itemFailure, ok: false });
      }
    }

    for (const batch of chunks(valid, 50)) {
      try {
        const raw = await this.client.quote(
          batch.map(({ providerSymbol }) => providerSymbol),
          { return: "map" },
          moduleOptions(context),
        );
        const received = quoteMap(raw);
        for (const asset of batch) {
          const item = received.get(asset.providerSymbol);
          if (item === undefined) {
            result.set(asset.providerSymbol, {
              failure: failure(
                "NOT_FOUND",
                context,
                "Yahoo Finance returned no quote for the requested instrument.",
              ),
              ok: false,
            });
            continue;
          }
          try {
            result.set(asset.providerSymbol, { ok: true, value: normalizeYahooQuote(item) });
          } catch (error) {
            result.set(asset.providerSymbol, {
              failure: classifyFailure(error, context),
              ok: false,
            });
          }
        }
      } catch (error) {
        const batchFailure = classifyFailure(error, context);
        for (const asset of batch) {
          result.set(asset.providerSymbol, { failure: batchFailure, ok: false });
        }
      }
    }
    return result;
  }

  public async getChart(
    request: ChartRequest,
    context: ProviderRequestContext,
  ): Promise<NormalizedChart> {
    const providerSymbol = validateAsset(request, context);
    try {
      const raw = await this.client.chart(
        providerSymbol,
        {
          events: request.includeEvents ? "div|split" : "",
          includePrePost: request.includePrePost,
          interval: request.interval,
          period1: request.period1,
          period2: request.period2,
          return: "array",
        },
        moduleOptions(context),
      );
      return normalizeYahooChart(raw, request.interval);
    } catch (error) {
      throw new MarketDataProviderError(classifyFailure(error, context));
    }
  }

  private async oneQuote(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<unknown> {
    const symbol = validateAsset(asset, context);
    const raw = await this.client.quote([symbol], { return: "map" }, moduleOptions(context));
    const value = quoteMap(raw).get(symbol);
    if (value === undefined) {
      throw new MarketDataProviderError(
        failure("NOT_FOUND", context, "Yahoo Finance returned no data for the instrument."),
      );
    }
    return value;
  }

  public async getFundamentals(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<FundamentalSnapshot> {
    const providerSymbol = validateAsset(asset, context);
    try {
      const [quote, summary] = await Promise.all([
        this.oneQuote(asset, context),
        this.client.quoteSummary(
          providerSymbol,
          {
            modules: ["summaryDetail", "defaultKeyStatistics", "financialData", "calendarEvents"],
          },
          moduleOptions(context),
        ),
      ]);
      return normalizeYahooFundamentals(asset, quote, summary);
    } catch (error) {
      if (error instanceof MarketDataProviderError) {
        throw error;
      }
      throw new MarketDataProviderError(classifyFailure(error, context));
    }
  }

  public async getDividends(
    request: DividendRequest,
    context: ProviderRequestContext,
  ): Promise<NormalizedDividendHistory> {
    const providerSymbol = validateAsset(request, context);
    try {
      const raw = await this.client.chart(
        providerSymbol,
        {
          events: "div",
          includePrePost: false,
          interval: "1d",
          period1: request.period1 ?? "1970-01-01T00:00:00.000Z",
          period2: request.period2 ?? context.attemptedAt,
          return: "array",
        },
        moduleOptions(context),
      );
      return normalizeYahooDividends(request, raw);
    } catch (error) {
      throw new MarketDataProviderError(classifyFailure(error, context));
    }
  }

  public async getAnalystTargets(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<AnalystTargetSnapshot> {
    const providerSymbol = validateAsset(asset, context);
    try {
      const raw = await this.client.quoteSummary(
        providerSymbol,
        { modules: ["financialData"] },
        moduleOptions(context),
      );
      return normalizeYahooAnalystTargets(asset, raw);
    } catch (error) {
      throw new MarketDataProviderError(classifyFailure(error, context));
    }
  }

  public async getEarnings(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<EarningsSnapshot> {
    const providerSymbol = validateAsset(asset, context);
    try {
      const raw = await this.client.quoteSummary(
        providerSymbol,
        { modules: ["calendarEvents", "earnings", "earningsHistory"] },
        moduleOptions(context),
      );
      return normalizeYahooEarnings(asset, raw);
    } catch (error) {
      throw new MarketDataProviderError(classifyFailure(error, context));
    }
  }

  public async getNews(
    asset: ProviderAssetRef,
    limit: number,
    context: ProviderRequestContext,
  ): Promise<readonly ProviderNewsItem[]> {
    const providerSymbol = validateAsset(asset, context);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
      throw new MarketDataProviderError(
        failure("INVALID_REQUEST", context, "The Yahoo news limit is invalid."),
      );
    }
    try {
      const raw = await this.client.search(
        providerSymbol,
        { newsCount: limit, quotesCount: 0 },
        moduleOptions(context),
      );
      return normalizeYahooNews(asset, raw, limit);
    } catch (error) {
      throw new MarketDataProviderError(classifyFailure(error, context));
    }
  }

  public async getFxQuote(
    pair: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<NormalizedFxQuote> {
    try {
      return normalizeYahooFxQuote(await this.oneQuote(pair, context));
    } catch (error) {
      if (error instanceof MarketDataProviderError) {
        throw error;
      }
      throw new MarketDataProviderError(classifyFailure(error, context));
    }
  }
}
