import type { MarketDataExecutor } from "./market-data-service";
import {
  calculateDividendStatistics,
  type DividendStatistics,
} from "@/domain/market-data/analysis";
import type {
  AnalystTargetSnapshot,
  CachedResult,
  ChartInterval,
  EarningsSnapshot,
  FundamentalSnapshot,
  NormalizedChart,
  NormalizedDividendHistory,
  NormalizedQuote,
  ProviderAssetRef,
  ProviderItemResult,
  ProviderNewsItem,
} from "@/domain/market-data/types";

export interface AssetDetailRequest {
  readonly assetId?: string | null;
  readonly asset: ProviderAssetRef;
  readonly chart: {
    readonly period1: string;
    readonly period2: string;
    readonly interval: ChartInterval;
    readonly includePrePost: boolean;
    readonly includeEvents: boolean;
  };
  readonly newsLimit: number;
}

export interface AssetDividendDetail {
  readonly history: NormalizedDividendHistory;
  readonly statistics: DividendStatistics;
}

export interface AssetDetailResult {
  readonly quote: CachedResult<ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>>;
  readonly chart: CachedResult<NormalizedChart>;
  readonly fundamentals: CachedResult<FundamentalSnapshot>;
  readonly dividends: CachedResult<AssetDividendDetail>;
  readonly analystTargets: CachedResult<AnalystTargetSnapshot>;
  readonly earnings: CachedResult<EarningsSnapshot>;
  readonly news: CachedResult<readonly ProviderNewsItem[]>;
}

export class AssetDetailService {
  public constructor(private readonly marketData: MarketDataExecutor) {}

  public async getDetail(request: AssetDetailRequest): Promise<AssetDetailResult> {
    if (
      !Number.isSafeInteger(request.newsLimit) ||
      request.newsLimit < 1 ||
      request.newsLimit > 50
    ) {
      throw new RangeError("Asset-detail news limit must be between 1 and 50");
    }
    const chartRequest = { ...request.asset, ...request.chart };
    const options = { assetId: request.assetId ?? null };
    const [quote, chart, fundamentals, dividendHistory, analystTargets, earnings, news] =
      await Promise.all([
        this.marketData.execute({ assets: [request.asset], capability: "QUOTE" }, options),
        this.marketData.execute({ capability: "CHART", request: chartRequest }, options),
        this.marketData.execute({ asset: request.asset, capability: "FUNDAMENTALS" }, options),
        this.marketData.execute(
          {
            capability: "DIVIDENDS",
            request: {
              ...request.asset,
              period1: request.chart.period1,
              period2: request.chart.period2,
            },
          },
          options,
        ),
        this.marketData.execute({ asset: request.asset, capability: "ANALYST_TARGETS" }, options),
        this.marketData.execute({ asset: request.asset, capability: "EARNINGS" }, options),
        this.marketData.execute(
          {
            asset: request.asset,
            capability: "NEWS",
            limit: request.newsLimit,
          },
          options,
        ),
      ]);

    const dividends: CachedResult<AssetDividendDetail> = {
      cache: dividendHistory.cache,
      data:
        dividendHistory.data === null
          ? null
          : {
              history: dividendHistory.data,
              statistics: calculateDividendStatistics(dividendHistory.data.events),
            },
    };
    return { analystTargets, chart, dividends, earnings, fundamentals, news, quote };
  }
}
