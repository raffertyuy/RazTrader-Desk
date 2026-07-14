import {
  MarketDataProviderError,
  type MarketDataProvider,
} from "@/application/ports/market-data-provider";
import {
  marketDataCapabilities,
  type AnalystTargetSnapshot,
  type AssetCandidate,
  type AssetSearchRequest,
  type ChartRequest,
  type ChartInterval,
  type DividendRequest,
  type EarningsSnapshot,
  type FundamentalSnapshot,
  type MarketDataCapability,
  type NormalizedChart,
  type NormalizedDividendHistory,
  type NormalizedFxQuote,
  type NormalizedQuote,
  type ProviderAssetRef,
  type ProviderCapabilities,
  type ProviderFailure,
  type ProviderFailureCode,
  type ProviderItemResult,
  type ProviderNewsItem,
  type ProviderRequestContext,
} from "@/domain/market-data/types";

export interface FixtureDataset {
  readonly assets: readonly AssetCandidate[];
  readonly quotes: Readonly<Record<string, NormalizedQuote>>;
  readonly charts: Readonly<Record<string, NormalizedChart>>;
  readonly fundamentals: Readonly<Record<string, FundamentalSnapshot>>;
  readonly dividends: Readonly<Record<string, NormalizedDividendHistory>>;
  readonly analystTargets: Readonly<Record<string, AnalystTargetSnapshot>>;
  readonly earnings: Readonly<Record<string, EarningsSnapshot>>;
  readonly news: Readonly<Record<string, readonly ProviderNewsItem[]>>;
  readonly fxQuotes: Readonly<Record<string, NormalizedFxQuote>>;
  readonly failures?: Readonly<Record<string, ProviderFailureCode>>;
}

export interface FixtureProviderOptions {
  readonly testFixturesEnabled?: boolean;
  readonly capabilityFailures?: Partial<
    Readonly<Record<MarketDataCapability, ProviderFailureCode>>
  >;
  readonly attemptedAt?: () => string;
}

const allChartIntervals: readonly ChartInterval[] = [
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

const fixtureCapabilities: ProviderCapabilities = Object.freeze({
  chartIntervals: allChartIntervals,
  guaranteesRealtime: false,
  maxQuoteBatchSize: 50,
  provider: "FIXTURE",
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

function retryable(code: ProviderFailureCode): boolean {
  return ["RATE_LIMITED", "TIMEOUT", "NETWORK", "UPSTREAM_UNAVAILABLE"].includes(code);
}

function safeMessage(code: ProviderFailureCode): string {
  switch (code) {
    case "NOT_FOUND":
      return "No fixture data exists for the requested instrument.";
    case "NO_DATA":
      return "The fixture contains no data for this capability.";
    case "CANCELLED":
      return "The fixture request was cancelled.";
    default:
      return "The deterministic fixture was configured to return a provider failure.";
  }
}

export class FixtureMarketDataProvider implements MarketDataProvider {
  public readonly name = "FIXTURE" as const;
  public readonly mode = "FIXTURE" as const;
  public readonly capabilities = fixtureCapabilities;

  public constructor(
    private readonly dataset: FixtureDataset,
    private readonly options: FixtureProviderOptions = {},
  ) {
    if (options.testFixturesEnabled !== true) {
      throw new Error("Fixture market data requires the explicit test-fixture guard.");
    }
  }

  private failure(code: ProviderFailureCode, context: ProviderRequestContext): ProviderFailure {
    return {
      code,
      occurredAt: this.options.attemptedAt?.() ?? context.attemptedAt,
      provider: "FIXTURE",
      retryable: retryable(code),
      retryAfterSeconds: code === "RATE_LIMITED" ? 60 : null,
      safeMessage: safeMessage(code),
    };
  }

  private assertAvailable(
    capability: MarketDataCapability,
    context: ProviderRequestContext,
    providerSymbol?: string,
  ): void {
    if (context.signal.aborted) {
      throw new MarketDataProviderError(this.failure("CANCELLED", context));
    }
    const code =
      this.options.capabilityFailures?.[capability] ??
      (providerSymbol === undefined ? undefined : this.dataset.failures?.[providerSymbol]);
    if (code) {
      throw new MarketDataProviderError(this.failure(code, context));
    }
  }

  private require<T>(
    capability: MarketDataCapability,
    collection: Readonly<Record<string, T>>,
    providerSymbol: string,
    context: ProviderRequestContext,
  ): T {
    this.assertAvailable(capability, context, providerSymbol);
    const value = collection[providerSymbol];
    if (value === undefined) {
      throw new MarketDataProviderError(this.failure("NOT_FOUND", context));
    }
    return structuredClone(value);
  }

  public async searchAssets(
    request: AssetSearchRequest,
    context: ProviderRequestContext,
  ): Promise<readonly AssetCandidate[]> {
    this.assertAvailable("SEARCH", context);
    const query = request.query.trim().toLocaleLowerCase("en");
    if (query.length === 0 || request.limit < 1 || request.limit > 20) {
      throw new MarketDataProviderError(this.failure("INVALID_REQUEST", context));
    }
    return structuredClone(
      this.dataset.assets
        .filter((asset) => {
          const marketMatches =
            request.marketHint === undefined ||
            (request.marketHint === "US" && asset.assetType.startsWith("US_")) ||
            (request.marketHint === "SG" && asset.assetType.startsWith("SG_")) ||
            (request.marketHint === "FOREX" && asset.assetType === "FOREX");
          return (
            marketMatches &&
            `${asset.displaySymbol} ${asset.providerSymbol} ${asset.name}`
              .toLocaleLowerCase("en")
              .includes(query)
          );
        })
        .slice(0, request.limit),
    );
  }

  public async getQuotes(
    assets: readonly ProviderAssetRef[],
    context: ProviderRequestContext,
  ): Promise<ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>> {
    const result = new Map<string, ProviderItemResult<NormalizedQuote>>();
    for (const asset of assets) {
      try {
        const value = this.require("QUOTE", this.dataset.quotes, asset.providerSymbol, context);
        result.set(asset.providerSymbol, { ok: true, value });
      } catch (error) {
        if (error instanceof MarketDataProviderError) {
          result.set(asset.providerSymbol, { failure: error.failure, ok: false });
        } else {
          throw error;
        }
      }
    }
    return result;
  }

  public async getChart(
    request: ChartRequest,
    context: ProviderRequestContext,
  ): Promise<NormalizedChart> {
    const chart = this.require("CHART", this.dataset.charts, request.providerSymbol, context);
    const start = Date.parse(request.period1);
    const end = Date.parse(request.period2);
    return {
      ...chart,
      bars: chart.bars.filter((bar) => {
        const timestamp = Date.parse(bar.time);
        return timestamp >= start && timestamp < end;
      }),
      dividends: request.includeEvents ? chart.dividends : [],
      interval: request.interval,
      splits: request.includeEvents ? chart.splits : [],
    };
  }

  public async getFundamentals(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<FundamentalSnapshot> {
    return this.require("FUNDAMENTALS", this.dataset.fundamentals, asset.providerSymbol, context);
  }

  public async getDividends(
    request: DividendRequest,
    context: ProviderRequestContext,
  ): Promise<NormalizedDividendHistory> {
    const history = this.require(
      "DIVIDENDS",
      this.dataset.dividends,
      request.providerSymbol,
      context,
    );
    const start =
      request.period1 === undefined ? Number.NEGATIVE_INFINITY : Date.parse(request.period1);
    const end =
      request.period2 === undefined ? Number.POSITIVE_INFINITY : Date.parse(request.period2);
    return {
      ...history,
      events: history.events.filter((event) => {
        const timestamp = Date.parse(event.exDate);
        return timestamp >= start && timestamp < end;
      }),
    };
  }

  public async getAnalystTargets(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<AnalystTargetSnapshot> {
    return this.require(
      "ANALYST_TARGETS",
      this.dataset.analystTargets,
      asset.providerSymbol,
      context,
    );
  }

  public async getEarnings(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<EarningsSnapshot> {
    return this.require("EARNINGS", this.dataset.earnings, asset.providerSymbol, context);
  }

  public async getNews(
    asset: ProviderAssetRef,
    limit: number,
    context: ProviderRequestContext,
  ): Promise<readonly ProviderNewsItem[]> {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
      throw new MarketDataProviderError(this.failure("INVALID_REQUEST", context));
    }
    return this.require("NEWS", this.dataset.news, asset.providerSymbol, context).slice(0, limit);
  }

  public async getFxQuote(
    pair: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<NormalizedFxQuote> {
    return this.require("FX", this.dataset.fxQuotes, pair.providerSymbol, context);
  }
}
