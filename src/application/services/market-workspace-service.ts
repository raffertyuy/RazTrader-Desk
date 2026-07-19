import type { AssetRepositoryPort, AssetRecord } from "@/application/ports/repositories";
import type { Clock } from "@/application/ports/system";
import { systemClock } from "@/application/ports/system";
import type {
  AnalystTargetSnapshot,
  AssetCandidate,
  CacheMetadata,
  CachedResult,
  ChartInterval,
  FundamentalSnapshot,
  NormalizedChart,
  NormalizedQuote,
  ProviderAssetRef,
  ProviderFailure,
  ProviderItemResult,
  ProviderName,
  ProviderNewsItem,
} from "@/domain/market-data/types";
import { AppError } from "@/lib/api/errors";

import { AssetDetailService } from "./asset-detail-service";
import type { MarketDataExecutor } from "./market-data-service";

export const chartRanges = [
  "ONE_MONTH",
  "THREE_MONTHS",
  "SIX_MONTHS",
  "YEAR_TO_DATE",
  "ONE_YEAR",
  "FIVE_YEARS",
  "MAX",
] as const;

export type ChartRange = (typeof chartRanges)[number];
export type RefreshSection =
  "QUOTE" | "CHART" | "FUNDAMENTALS" | "DIVIDENDS" | "ANALYST_TARGETS" | "EARNINGS" | "NEWS";

export interface MarketWorkspaceDependencies {
  readonly assets: AssetRepositoryPort;
  readonly marketData: MarketDataExecutor;
  readonly assetDetail?: AssetDetailService;
  readonly clock?: Clock;
}

export interface AssetDto extends Omit<
  AssetRecord,
  "providerId" | "metadataSource" | "enrichmentErrorCode"
> {
  readonly version: number;
}

export interface CacheMetadataDto extends Omit<CacheMetadata, "lastFailure"> {
  readonly lastError: {
    readonly code: string;
    readonly message: string;
    readonly retryable: boolean;
    readonly occurredAt: string;
  } | null;
}

export interface QuoteDto {
  readonly currency: string;
  readonly regularMarketPrice: string | null;
  readonly regularMarketPreviousClose: string | null;
  readonly regularMarketOpen: string | null;
  readonly regularMarketDayLow: string | null;
  readonly regularMarketDayHigh: string | null;
  readonly regularMarketVolume: string | null;
  readonly regularMarketChange: string | null;
  readonly regularMarketChangePercent: string | null;
  readonly regularMarketTime: string | null;
  readonly extended: {
    readonly session: "PRE_MARKET" | "POST_MARKET";
    readonly price: string | null;
    readonly change: string | null;
    readonly changePercent: string | null;
    readonly comparedWith: "REGULAR_PREVIOUS_CLOSE" | "REGULAR_CLOSE";
    readonly timestamp: string | null;
  } | null;
}

export interface QuoteSectionDto {
  readonly data: QuoteDto | null;
  readonly cache: CacheMetadataDto;
}

export interface AssetSearchDto {
  readonly query: string;
  readonly candidates: readonly (AssetCandidate & { readonly existingAssetId: string | null })[];
  readonly cache: CacheMetadataDto;
}

interface AssetResolutionInput {
  readonly query: string;
  readonly provider: ProviderName;
  readonly providerSymbol: string;
  readonly displaySymbol: string;
  readonly marketHint?: "US" | "SG" | "FOREX";
}

interface ConfirmedCandidate {
  readonly candidate: AssetCandidate;
  readonly currency: string;
  readonly quoteConfirmed: boolean;
}

export interface AssetDetailDto {
  readonly asset: AssetDto;
  readonly quote: QuoteSectionDto;
  readonly fundamentals: {
    readonly data: Omit<
      FundamentalSnapshot,
      "provider" | "providerSymbol" | "sourceLabel" | "sourceTimestamp" | "nextEarningsDates"
    > | null;
    readonly cache: CacheMetadataDto;
  };
  readonly analystTarget: {
    readonly data:
      | (Omit<
          AnalystTargetSnapshot,
          "provider" | "providerSymbol" | "sourceLabel" | "sourceTimestamp"
        > & { readonly source: string })
      | null;
    readonly cache: CacheMetadataDto;
  };
  readonly earnings: {
    readonly events: readonly { readonly date: string; readonly isEstimate: boolean | null }[];
    readonly cache: CacheMetadataDto;
  };
  readonly dividends: {
    readonly events: readonly {
      readonly id: string;
      readonly exDate: string;
      readonly paymentDate: string | null;
      readonly amount: string;
      readonly currency: string;
    }[];
    readonly annualTotals: readonly {
      readonly amount: string;
      readonly classification: "CALCULATED";
      readonly currency: string;
      readonly year: number;
    }[];
    readonly recordedYearCount: number;
    readonly consecutivePaymentYears: number;
    readonly cache: CacheMetadataDto;
  };
}

function versionFromInstant(value: string): number {
  const parsed = Date.parse(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

export function toAssetDto(asset: AssetRecord): AssetDto {
  return {
    id: asset.id,
    provider: asset.provider,
    providerSymbol: asset.providerSymbol,
    displaySymbol: asset.displaySymbol,
    name: asset.name,
    assetType: asset.assetType,
    exchangeCode: asset.exchangeCode,
    exchangeName: asset.exchangeName,
    exchangeTimezone: asset.exchangeTimezone,
    nativeCurrency: asset.nativeCurrency,
    enrichmentStatus: asset.enrichmentStatus,
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt,
    version: versionFromInstant(asset.updatedAt),
  };
}

export function toCacheMetadataDto(cache: CacheMetadata): CacheMetadataDto {
  const failure = cache.lastFailure;
  const lastError =
    failure === null
      ? null
      : {
          code: failure.code,
          message: failure.safeMessage,
          occurredAt: failure.occurredAt,
          retryable: failure.retryable,
        };
  return {
    provider: cache.provider,
    sourceLabel: cache.sourceLabel,
    sourceTimestamp: cache.sourceTimestamp,
    retrievedAt: cache.retrievedAt,
    lastSuccessfulAt: cache.lastSuccessfulAt,
    freshUntil: cache.freshUntil,
    staleSince: cache.staleSince,
    state: cache.state,
    session: cache.session,
    ageSeconds: cache.ageSeconds,
    revalidating: cache.revalidating,
    lastError,
    fallback: cache.fallback ?? null,
  };
}

function cacheWithFailure(cache: CacheMetadata, failure: ProviderFailure): CacheMetadataDto {
  return toCacheMetadataDto({ ...cache, lastFailure: failure, state: "UNAVAILABLE" });
}

export function toQuoteDto(quote: NormalizedQuote): QuoteDto {
  let extended: QuoteDto["extended"] = null;
  if (quote.session === "PRE_MARKET" || quote.preMarketPrice !== null) {
    extended = {
      session: "PRE_MARKET",
      price: quote.preMarketPrice,
      change: quote.preMarketChange,
      changePercent: quote.preMarketChangePercent,
      comparedWith: "REGULAR_PREVIOUS_CLOSE",
      timestamp: quote.preMarketTime,
    };
  }
  if (quote.session === "POST_MARKET" || quote.postMarketPrice !== null) {
    extended = {
      session: "POST_MARKET",
      price: quote.postMarketPrice,
      change: quote.postMarketChange,
      changePercent: quote.postMarketChangePercent,
      comparedWith: "REGULAR_CLOSE",
      timestamp: quote.postMarketTime,
    };
  }
  return {
    currency: quote.currency,
    regularMarketPrice: quote.regularMarketPrice,
    regularMarketPreviousClose: quote.regularMarketPreviousClose,
    regularMarketOpen: quote.regularMarketOpen,
    regularMarketDayLow: quote.regularMarketDayLow,
    regularMarketDayHigh: quote.regularMarketDayHigh,
    regularMarketVolume: quote.regularMarketVolume,
    regularMarketChange: quote.regularMarketChange,
    regularMarketChangePercent: quote.regularMarketChangePercent,
    regularMarketTime: quote.regularMarketTime,
    extended,
  };
}

export function quoteSection(
  result: CachedResult<ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>>,
  providerSymbol: string,
): QuoteSectionDto {
  const cache = result.itemCaches?.get(providerSymbol) ?? result.cache;
  const item = result.data?.get(providerSymbol) ?? null;
  if (item === null) {
    return { cache: toCacheMetadataDto(cache), data: null };
  }
  if (!item.ok) {
    return { cache: cacheWithFailure(cache, item.failure), data: null };
  }
  return {
    cache: toCacheMetadataDto({
      ...cache,
      provider: item.value.provider,
      sourceLabel: item.value.sourceLabel,
      sourceTimestamp: item.value.sourceTimestamp,
      session: item.value.session,
      fallback: item.value.fallback ?? cache.fallback ?? null,
    }),
    data: toQuoteDto(item.value),
  };
}

function providerRef(asset: AssetRecord): ProviderAssetRef {
  return {
    provider: asset.provider,
    providerId: asset.providerId,
    providerSymbol: asset.providerSymbol,
  };
}

function normalizeResolutionQuery(query: string): string {
  const normalized = query.trim();
  if (normalized.length < 1 || normalized.length > 100) {
    throw new AppError({
      code: "INVALID_REQUEST",
      status: 400,
      message: "The asset search query must contain between 1 and 100 characters.",
    });
  }
  return normalized;
}

function isCompleteCanonicalAsset(asset: AssetRecord): boolean {
  return (
    asset.enrichmentStatus === "RESOLVED" &&
    asset.name !== null &&
    asset.assetType !== "UNKNOWN" &&
    asset.nativeCurrency.trim().length > 0
  );
}

function marketHintForAsset(asset: AssetRecord): "US" | "SG" | "FOREX" | undefined {
  if (asset.assetType.startsWith("US_")) return "US";
  if (asset.assetType.startsWith("SG_")) return "SG";
  if (asset.assetType === "FOREX") return "FOREX";
  return undefined;
}

function isAssetWriteConflict(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ASSET_WRITE_CONFLICT"
  );
}

function periodForRange(
  range: ChartRange,
  now: Date,
): { readonly period1: string; readonly period2: string } {
  const end = new Date(now);
  end.setUTCDate(end.getUTCDate() + 1);
  const start = new Date(now);
  switch (range) {
    case "ONE_MONTH":
      start.setUTCMonth(start.getUTCMonth() - 1);
      break;
    case "THREE_MONTHS":
      start.setUTCMonth(start.getUTCMonth() - 3);
      break;
    case "SIX_MONTHS":
      start.setUTCMonth(start.getUTCMonth() - 6);
      break;
    case "YEAR_TO_DATE":
      start.setUTCMonth(0, 1);
      start.setUTCHours(0, 0, 0, 0);
      break;
    case "ONE_YEAR":
      start.setUTCFullYear(start.getUTCFullYear() - 1);
      break;
    case "FIVE_YEARS":
      start.setUTCFullYear(start.getUTCFullYear() - 5);
      break;
    case "MAX":
      start.setUTCFullYear(1970, 0, 1);
      start.setUTCHours(0, 0, 0, 0);
      break;
  }
  return { period1: start.toISOString(), period2: end.toISOString() };
}

export class MarketWorkspaceService {
  private readonly detail: AssetDetailService;
  private readonly clock: Clock;

  public constructor(private readonly dependencies: MarketWorkspaceDependencies) {
    this.detail = dependencies.assetDetail ?? new AssetDetailService(dependencies.marketData);
    this.clock = dependencies.clock ?? systemClock;
  }

  public async searchAssets(input: {
    readonly query: string;
    readonly marketHint?: "US" | "SG" | "FOREX";
    readonly limit: number;
  }): Promise<AssetSearchDto> {
    const result = await this.dependencies.marketData.execute({
      capability: "SEARCH",
      request: input,
    });
    return {
      query: input.query,
      candidates: (result.data ?? []).map((candidate) => ({
        ...candidate,
        existingAssetId:
          this.dependencies.assets.findByProviderSymbol(
            candidate.provider,
            candidate.providerSymbol,
          )?.id ?? null,
      })),
      cache: toCacheMetadataDto(result.cache),
    };
  }

  public async resolveAsset(
    input: AssetResolutionInput,
  ): Promise<{ readonly asset: AssetDto; readonly created: boolean }> {
    const query = normalizeResolutionQuery(input.query);
    const providerSymbol = input.providerSymbol.trim().toUpperCase();
    const existing = this.dependencies.assets.findByProviderSymbol(input.provider, providerSymbol);
    if (existing !== null && isCompleteCanonicalAsset(existing)) {
      return { asset: toAssetDto(existing), created: false };
    }

    const confirmed = await this.confirmCandidate({ ...input, query, providerSymbol }, existing);
    const asset = this.persistConfirmedCandidate(confirmed, existing);
    if (!confirmed.quoteConfirmed) {
      await this.dependencies.marketData.execute(
        { assets: [providerRef(asset)], capability: "QUOTE" },
        { assetId: asset.id },
      );
    }
    return { asset: toAssetDto(asset), created: existing === null };
  }

  public async enrichAsset(assetId: string): Promise<AssetDto> {
    const existing = this.requireAsset(assetId);
    if (isCompleteCanonicalAsset(existing)) return toAssetDto(existing);

    try {
      const confirmed = await this.confirmCandidate(
        {
          query: existing.providerSymbol,
          provider: existing.provider,
          providerSymbol: existing.providerSymbol,
          displaySymbol: existing.displaySymbol,
          marketHint: marketHintForAsset(existing),
        },
        existing,
      );
      return toAssetDto(this.persistConfirmedCandidate(confirmed, existing));
    } catch (error) {
      if (
        isAssetWriteConflict(error) ||
        (error instanceof AppError &&
          (error.code === "NOT_FOUND" || error.code === "VERSION_CONFLICT"))
      ) {
        return toAssetDto(this.requireAsset(assetId));
      }
      throw error;
    }
  }

  public async quotesForAssets(
    assets: readonly AssetRecord[],
    forceRevalidate = false,
  ): Promise<ReadonlyMap<string, QuoteSectionDto>> {
    if (assets.length === 0) return new Map();
    const result = await this.dependencies.marketData.execute(
      { assets: assets.map(providerRef), capability: "QUOTE" },
      { forceRevalidate },
    );
    return new Map(
      assets.map((asset) => [asset.id, quoteSection(result, asset.providerSymbol)] as const),
    );
  }

  public async getAssetDetail(assetId: string): Promise<AssetDetailDto> {
    const asset = this.requireAsset(assetId);
    const now = this.clock.now();
    const period = periodForRange("ONE_YEAR", now);
    const detail = await this.detail.getDetail({
      assetId: asset.id,
      asset: providerRef(asset),
      chart: { ...period, includeEvents: true, includePrePost: false, interval: "1d" },
      newsLimit: 20,
    });
    const quote = quoteSection(detail.quote, asset.providerSymbol);
    const fundamentalsData = detail.fundamentals.data;
    const analystData = detail.analystTargets.data;
    return {
      asset: toAssetDto(asset),
      quote,
      fundamentals: {
        data:
          fundamentalsData === null
            ? null
            : {
                currency: fundamentalsData.currency,
                open: fundamentalsData.open,
                previousClose: fundamentalsData.previousClose,
                dayLow: fundamentalsData.dayLow,
                dayHigh: fundamentalsData.dayHigh,
                fiftyTwoWeekLow: fundamentalsData.fiftyTwoWeekLow,
                fiftyTwoWeekHigh: fundamentalsData.fiftyTwoWeekHigh,
                volume: fundamentalsData.volume,
                averageVolume: fundamentalsData.averageVolume,
                marketCapitalization: fundamentalsData.marketCapitalization,
                trailingPe: fundamentalsData.trailingPe,
                forwardPe: fundamentalsData.forwardPe,
                trailingEps: fundamentalsData.trailingEps,
                forwardEps: fundamentalsData.forwardEps,
                dividendRate: fundamentalsData.dividendRate,
                dividendYield: fundamentalsData.dividendYield,
                exDividendDate: fundamentalsData.exDividendDate,
              },
        cache: toCacheMetadataDto(detail.fundamentals.cache),
      },
      analystTarget: {
        data:
          analystData === null
            ? null
            : {
                currency: analystData.currency,
                low: analystData.low,
                mean: analystData.mean,
                median: analystData.median,
                high: analystData.high,
                analystCount: analystData.analystCount,
                horizon: analystData.horizon,
                asOf: analystData.asOf,
                source: analystData.sourceLabel,
              },
        cache: toCacheMetadataDto(detail.analystTargets.cache),
      },
      earnings: {
        events: (detail.earnings.data?.nextDates ?? []).map((date) => ({
          date,
          isEstimate: detail.earnings.data?.isEstimate ?? null,
        })),
        cache: toCacheMetadataDto(detail.earnings.cache),
      },
      dividends: {
        events:
          detail.dividends.data?.history.events.map((event) => ({
            id: event.eventId,
            exDate: event.exDate,
            paymentDate: event.paymentDate,
            amount: event.amount,
            currency: event.currency,
          })) ?? [],
        annualTotals: detail.dividends.data?.statistics.annualTotals ?? [],
        recordedYearCount: detail.dividends.data?.statistics.recordedYearCount ?? 0,
        consecutivePaymentYears: detail.dividends.data?.statistics.consecutivePaymentYears ?? 0,
        cache: toCacheMetadataDto(detail.dividends.cache),
      },
    };
  }

  public async getChart(input: {
    readonly assetId: string;
    readonly range: ChartRange;
    readonly interval: ChartInterval;
    readonly includePrePost: boolean;
    readonly forceRevalidate?: boolean;
  }): Promise<{
    readonly assetId: string;
    readonly currency: string;
    readonly exchangeTimezone: string;
    readonly range: ChartRange;
    readonly interval: ChartInterval;
    readonly priceBasis: "RAW";
    readonly bars: NormalizedChart["bars"];
    readonly dividends: readonly {
      readonly id: string;
      readonly exDate: string;
      readonly paymentDate: string | null;
      readonly amount: string;
      readonly currency: string;
    }[];
    readonly splits: readonly {
      readonly id: string;
      readonly date: string;
      readonly numerator: string;
      readonly denominator: string;
    }[];
    readonly cache: CacheMetadataDto;
  }> {
    const asset = this.requireAsset(input.assetId);
    const period = periodForRange(input.range, this.clock.now());
    const result = await this.dependencies.marketData.execute(
      {
        capability: "CHART",
        request: {
          ...providerRef(asset),
          ...period,
          interval: input.interval,
          includeEvents: true,
          includePrePost: input.includePrePost,
        },
      },
      { assetId: asset.id, forceRevalidate: input.forceRevalidate },
    );
    return {
      assetId: asset.id,
      currency: result.data?.currency ?? asset.nativeCurrency,
      exchangeTimezone: result.data?.exchangeTimezone ?? asset.exchangeTimezone ?? "UTC",
      range: input.range,
      interval: input.interval,
      priceBasis: "RAW",
      bars: result.data?.bars ?? [],
      dividends:
        result.data?.dividends.map((event) => ({
          id: event.eventId,
          exDate: event.exDate,
          paymentDate: event.paymentDate,
          amount: event.amount,
          currency: event.currency,
        })) ?? [],
      splits:
        result.data?.splits.map((event) => ({
          id: event.eventId,
          date: event.date,
          numerator: event.numerator,
          denominator: event.denominator,
        })) ?? [],
      cache: toCacheMetadataDto(result.cache),
    };
  }

  public async getNews(
    assetId: string,
    limit: number,
  ): Promise<{
    readonly assetId: string;
    readonly items: readonly ReturnType<typeof mapNewsItem>[];
    readonly cache: CacheMetadataDto;
  }> {
    const asset = this.requireAsset(assetId);
    const result = await this.dependencies.marketData.execute(
      {
        asset: providerRef(asset),
        capability: "NEWS",
        limit,
      },
      { assetId },
    );
    return {
      assetId,
      items: (result.data ?? []).map(mapNewsItem),
      cache: toCacheMetadataDto(result.cache),
    };
  }

  public async refreshAsset(assetId: string): Promise<QuoteSectionDto> {
    const asset = this.requireAsset(assetId);
    const quotes = await this.quotesForAssets([asset], true);
    return quotes.get(assetId)!;
  }

  public async refreshAssetSections(
    assetId: string,
    sections: readonly RefreshSection[],
  ): Promise<
    readonly {
      readonly assetId: string;
      readonly section: RefreshSection;
      readonly outcome: "REFRESHED" | "RETAINED_STALE" | "UNAVAILABLE";
      readonly cache: CacheMetadataDto;
    }[]
  > {
    const asset = this.requireAsset(assetId);
    const period = periodForRange("ONE_YEAR", this.clock.now());
    return Promise.all(
      sections.map(async (section) => {
        let cache: CacheMetadata;
        switch (section) {
          case "QUOTE": {
            const result = await this.dependencies.marketData.execute(
              { assets: [providerRef(asset)], capability: "QUOTE" },
              { assetId, forceRevalidate: true },
            );
            cache = result.cache;
            break;
          }
          case "CHART": {
            const result = await this.dependencies.marketData.execute(
              {
                capability: "CHART",
                request: {
                  ...providerRef(asset),
                  ...period,
                  includeEvents: true,
                  includePrePost: false,
                  interval: "1d",
                },
              },
              { assetId, forceRevalidate: true },
            );
            cache = result.cache;
            break;
          }
          case "FUNDAMENTALS": {
            const result = await this.dependencies.marketData.execute(
              { asset: providerRef(asset), capability: "FUNDAMENTALS" },
              { assetId, forceRevalidate: true },
            );
            cache = result.cache;
            break;
          }
          case "DIVIDENDS": {
            const result = await this.dependencies.marketData.execute(
              {
                capability: "DIVIDENDS",
                request: {
                  ...providerRef(asset),
                  period1: period.period1,
                  period2: period.period2,
                },
              },
              { assetId, forceRevalidate: true },
            );
            cache = result.cache;
            break;
          }
          case "ANALYST_TARGETS": {
            const result = await this.dependencies.marketData.execute(
              { asset: providerRef(asset), capability: "ANALYST_TARGETS" },
              { assetId, forceRevalidate: true },
            );
            cache = result.cache;
            break;
          }
          case "EARNINGS": {
            const result = await this.dependencies.marketData.execute(
              { asset: providerRef(asset), capability: "EARNINGS" },
              { assetId, forceRevalidate: true },
            );
            cache = result.cache;
            break;
          }
          case "NEWS": {
            const result = await this.dependencies.marketData.execute(
              { asset: providerRef(asset), capability: "NEWS", limit: 20 },
              { assetId, forceRevalidate: true },
            );
            cache = result.cache;
            break;
          }
        }
        return {
          assetId,
          section,
          outcome:
            cache.state === "STALE"
              ? ("RETAINED_STALE" as const)
              : cache.state === "UNAVAILABLE"
                ? ("UNAVAILABLE" as const)
                : ("REFRESHED" as const),
          cache: toCacheMetadataDto(cache),
        };
      }),
    );
  }

  private requireAsset(assetId: string): AssetRecord {
    const asset = this.dependencies.assets.findById(assetId);
    if (asset === null) {
      throw new AppError({
        code: "NOT_FOUND",
        status: 404,
        message: "The requested local asset does not exist.",
      });
    }
    return asset;
  }

  private async confirmCandidate(
    input: AssetResolutionInput,
    existing: AssetRecord | null,
  ): Promise<ConfirmedCandidate> {
    const providerSymbol = input.providerSymbol.trim().toUpperCase();
    const result = await this.dependencies.marketData.execute({
      capability: "SEARCH",
      request: {
        query: normalizeResolutionQuery(input.query),
        marketHint: input.marketHint,
        limit: 10,
      },
    });
    const candidate = result.data?.find(
      (value) =>
        value.provider === input.provider &&
        value.providerSymbol.toUpperCase() === providerSymbol &&
        value.displaySymbol.localeCompare(input.displaySymbol.trim(), undefined, {
          sensitivity: "accent",
        }) === 0,
    );
    if (candidate === undefined) {
      throw new AppError({
        code: "NOT_FOUND",
        status: 404,
        message: "The selected provider identity could not be confirmed.",
      });
    }
    if (candidate.currency !== null) {
      return { candidate, currency: candidate.currency, quoteConfirmed: false };
    }

    const quoteResult = await this.dependencies.marketData.execute(
      {
        assets: [
          {
            provider: candidate.provider,
            providerId: candidate.providerId,
            providerSymbol: candidate.providerSymbol,
          },
        ],
        capability: "QUOTE",
      },
      existing === null ? {} : { assetId: existing.id },
    );
    const quote = quoteResult.data?.get(candidate.providerSymbol);
    if (
      quote === undefined ||
      !quote.ok ||
      quote.value.provider !== candidate.provider ||
      quote.value.providerSymbol.toUpperCase() !== providerSymbol ||
      quote.value.currency.trim().length === 0
    ) {
      throw new AppError({
        code: "NOT_FOUND",
        status: 404,
        message: "The selected provider identity could not be confirmed.",
      });
    }
    return { candidate, currency: quote.value.currency, quoteConfirmed: true };
  }

  private persistConfirmedCandidate(
    confirmed: ConfirmedCandidate,
    existing: AssetRecord | null,
  ): AssetRecord {
    const { candidate, currency } = confirmed;
    try {
      return this.dependencies.assets.upsertCanonical({
        ...(existing === null ? {} : { id: existing.id }),
        provider: candidate.provider,
        providerSymbol: candidate.providerSymbol,
        displaySymbol: candidate.displaySymbol,
        name: candidate.name,
        assetType: candidate.assetType,
        exchangeCode: candidate.exchangeCode,
        exchangeName: candidate.exchangeName,
        exchangeTimezone: candidate.exchangeTimezone,
        nativeCurrency: currency,
        providerId: candidate.providerId ?? null,
        metadataSource: "PROVIDER",
        enrichmentStatus: "RESOLVED",
        enrichmentErrorCode: null,
      });
    } catch (error) {
      if (isAssetWriteConflict(error)) {
        throw new AppError({
          code: "VERSION_CONFLICT",
          status: 409,
          message: "The existing asset metadata is incompatible and was left unchanged.",
          cause: error,
        });
      }
      throw error;
    }
  }
}

function mapNewsItem(item: ProviderNewsItem) {
  const article = new URL(item.articleUrl);
  return {
    id: item.providerItemId ?? `${item.providerSymbol}:${item.publishedAt}:${item.headline}`,
    headline: item.headline,
    publisher: item.publisher,
    publishedAt: item.publishedAt,
    summary: item.summary,
    articleUrl: item.articleUrl,
    articleHost: article.hostname,
    thumbnailUrl: item.thumbnailUrl,
    source: item.provider,
    classification: "PROVIDER_SOURCED" as const,
  };
}
