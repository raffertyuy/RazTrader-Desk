import {
  MarketDataProviderError,
  type MarketDataProvider,
} from "@/application/ports/market-data-provider";
import type {
  AnalystTargetSnapshot,
  AssetCandidate,
  AssetSearchRequest,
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
  ProviderName,
  ProviderNewsItem,
  ProviderRequestContext,
} from "@/domain/market-data/types";

export class OfflineMarketDataProvider implements MarketDataProvider {
  public readonly mode = "OFFLINE" as const;
  public readonly capabilities: ProviderCapabilities;

  public constructor(public readonly name: ProviderName = "YAHOO") {
    this.capabilities = Object.freeze({
      chartIntervals: [],
      guaranteesRealtime: false,
      maxQuoteBatchSize: 50,
      provider: name,
      supportedCapabilities: [],
      supportsAnalystTargets: false,
      supportsBatchQuotes: false,
      supportsDividends: false,
      supportsEarnings: false,
      supportsFundamentals: false,
      supportsFx: false,
      supportsNews: false,
      supportsSearch: false,
      supportsSplits: false,
    });
  }

  private failure(context: ProviderRequestContext): ProviderFailure {
    return {
      code: context.signal.aborted ? "CANCELLED" : "UPSTREAM_UNAVAILABLE",
      occurredAt: context.attemptedAt,
      provider: this.name,
      retryable: false,
      retryAfterSeconds: null,
      safeMessage: context.signal.aborted
        ? "The market-data request was cancelled."
        : "Market data is unavailable in explicit offline mode.",
    };
  }

  private unavailable(context: ProviderRequestContext): never {
    throw new MarketDataProviderError(this.failure(context));
  }

  public async searchAssets(
    _request: AssetSearchRequest,
    context: ProviderRequestContext,
  ): Promise<readonly AssetCandidate[]> {
    return this.unavailable(context);
  }

  public async getQuotes(
    assets: readonly ProviderAssetRef[],
    context: ProviderRequestContext,
  ): Promise<ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>> {
    const failure = this.failure(context);
    return new Map(assets.map((asset) => [asset.providerSymbol, { failure, ok: false } as const]));
  }

  public async getChart(
    _request: ChartRequest,
    context: ProviderRequestContext,
  ): Promise<NormalizedChart> {
    return this.unavailable(context);
  }

  public async getFundamentals(
    _asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<FundamentalSnapshot> {
    return this.unavailable(context);
  }

  public async getDividends(
    _request: DividendRequest,
    context: ProviderRequestContext,
  ): Promise<NormalizedDividendHistory> {
    return this.unavailable(context);
  }

  public async getAnalystTargets(
    _asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<AnalystTargetSnapshot> {
    return this.unavailable(context);
  }

  public async getEarnings(
    _asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<EarningsSnapshot> {
    return this.unavailable(context);
  }

  public async getNews(
    _asset: ProviderAssetRef,
    _limit: number,
    context: ProviderRequestContext,
  ): Promise<readonly ProviderNewsItem[]> {
    return this.unavailable(context);
  }

  public async getFxQuote(
    _pair: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<NormalizedFxQuote> {
    return this.unavailable(context);
  }
}
