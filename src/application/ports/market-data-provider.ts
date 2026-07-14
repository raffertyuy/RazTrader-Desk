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
  ProviderMode,
  ProviderName,
  ProviderNewsItem,
  ProviderRequestContext,
} from "@/domain/market-data/types";

export interface MarketDataProvider {
  readonly name: ProviderName;
  readonly mode: ProviderMode;
  readonly capabilities: ProviderCapabilities;

  searchAssets(
    request: AssetSearchRequest,
    context: ProviderRequestContext,
  ): Promise<readonly AssetCandidate[]>;
  getQuotes(
    assets: readonly ProviderAssetRef[],
    context: ProviderRequestContext,
  ): Promise<ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>>;
  getChart(request: ChartRequest, context: ProviderRequestContext): Promise<NormalizedChart>;
  getFundamentals(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<FundamentalSnapshot>;
  getDividends(
    request: DividendRequest,
    context: ProviderRequestContext,
  ): Promise<NormalizedDividendHistory>;
  getAnalystTargets(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<AnalystTargetSnapshot>;
  getEarnings(asset: ProviderAssetRef, context: ProviderRequestContext): Promise<EarningsSnapshot>;
  getNews(
    asset: ProviderAssetRef,
    limit: number,
    context: ProviderRequestContext,
  ): Promise<readonly ProviderNewsItem[]>;
  getFxQuote(pair: ProviderAssetRef, context: ProviderRequestContext): Promise<NormalizedFxQuote>;
}

export class MarketDataProviderError extends Error {
  public constructor(public readonly failure: ProviderFailure) {
    super(failure.safeMessage);
    this.name = "MarketDataProviderError";
  }
}

export type ProviderCapabilityRequest =
  | { readonly capability: "SEARCH"; readonly request: AssetSearchRequest }
  | { readonly capability: "QUOTE"; readonly assets: readonly ProviderAssetRef[] }
  | { readonly capability: "CHART"; readonly request: ChartRequest }
  | { readonly capability: "FUNDAMENTALS"; readonly asset: ProviderAssetRef }
  | { readonly capability: "DIVIDENDS"; readonly request: DividendRequest }
  | { readonly capability: "ANALYST_TARGETS"; readonly asset: ProviderAssetRef }
  | { readonly capability: "EARNINGS"; readonly asset: ProviderAssetRef }
  | { readonly capability: "NEWS"; readonly asset: ProviderAssetRef; readonly limit: number }
  | { readonly capability: "FX"; readonly pair: ProviderAssetRef };

export type ProviderCapabilityResponse =
  | { readonly capability: "SEARCH"; readonly data: readonly AssetCandidate[] }
  | {
      readonly capability: "QUOTE";
      readonly data: ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>;
    }
  | { readonly capability: "CHART"; readonly data: NormalizedChart }
  | { readonly capability: "FUNDAMENTALS"; readonly data: FundamentalSnapshot }
  | { readonly capability: "DIVIDENDS"; readonly data: NormalizedDividendHistory }
  | { readonly capability: "ANALYST_TARGETS"; readonly data: AnalystTargetSnapshot }
  | { readonly capability: "EARNINGS"; readonly data: EarningsSnapshot }
  | { readonly capability: "NEWS"; readonly data: readonly ProviderNewsItem[] }
  | { readonly capability: "FX"; readonly data: NormalizedFxQuote };

export async function dispatchProviderRequest(
  provider: MarketDataProvider,
  request: ProviderCapabilityRequest,
  context: ProviderRequestContext,
): Promise<ProviderCapabilityResponse> {
  switch (request.capability) {
    case "SEARCH":
      return { capability: "SEARCH", data: await provider.searchAssets(request.request, context) };
    case "QUOTE":
      return { capability: "QUOTE", data: await provider.getQuotes(request.assets, context) };
    case "CHART":
      return { capability: "CHART", data: await provider.getChart(request.request, context) };
    case "FUNDAMENTALS":
      return {
        capability: "FUNDAMENTALS",
        data: await provider.getFundamentals(request.asset, context),
      };
    case "DIVIDENDS":
      return {
        capability: "DIVIDENDS",
        data: await provider.getDividends(request.request, context),
      };
    case "ANALYST_TARGETS":
      return {
        capability: "ANALYST_TARGETS",
        data: await provider.getAnalystTargets(request.asset, context),
      };
    case "EARNINGS":
      return { capability: "EARNINGS", data: await provider.getEarnings(request.asset, context) };
    case "NEWS":
      return {
        capability: "NEWS",
        data: await provider.getNews(request.asset, request.limit, context),
      };
    case "FX":
      return { capability: "FX", data: await provider.getFxQuote(request.pair, context) };
  }
}
