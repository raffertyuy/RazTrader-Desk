/**
 * An exact decimal value from the API. Presentation code must not coerce this
 * value for authoritative financial calculations.
 */
export type DecimalString = string;

export type MarketDataProvider = "YAHOO" | "IBKR" | "FIXTURE";
export type MarketHint = "US" | "SG" | "FOREX";
export type AssetType = "US_STOCK" | "US_ETF" | "SG_STOCK" | "SG_ETF" | "FOREX" | "UNKNOWN";
export type ResolvedAssetType = Exclude<AssetType, "UNKNOWN">;
export type AssetEnrichmentStatus = "PENDING" | "RESOLVED" | "FAILED";
export type AssetIdentityStatus = "CONFIRMED" | "PARTIAL";
export type MarketSession =
  "PRE_MARKET" | "REGULAR" | "POST_MARKET" | "CLOSED" | "FOREX_WEEKDAY" | "UNKNOWN";
export type FreshnessState =
  "LIVEISH" | "DELAYED" | "FRESH" | "CACHED" | "STALE" | "UNAVAILABLE" | "NOT_APPLICABLE";

export type ProviderIssueCode =
  | "AUTHENTICATION_REQUIRED"
  | "ENTITLEMENT_REQUIRED"
  | "AMBIGUOUS_CONTRACT"
  | "MAINTENANCE"
  | "AUTHENTICATION_REQUIRED"
  | "ENTITLEMENT_REQUIRED"
  | "AMBIGUOUS_CONTRACT"
  | "MAINTENANCE"
  | "AUTHENTICATION_REQUIRED"
  | "ENTITLEMENT_REQUIRED"
  | "AMBIGUOUS_CONTRACT"
  | "MAINTENANCE"
  | "AUTHENTICATION_REQUIRED"
  | "ENTITLEMENT_REQUIRED"
  | "AMBIGUOUS_CONTRACT"
  | "MAINTENANCE"
  | "AUTHENTICATION_REQUIRED"
  | "ENTITLEMENT_REQUIRED"
  | "AMBIGUOUS_CONTRACT"
  | "MAINTENANCE"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "NETWORK"
  | "UPSTREAM_UNAVAILABLE"
  | "UPSTREAM_RESPONSE_CHANGED"
  | "NOT_FOUND"
  | "NO_DATA"
  | "UNKNOWN";

export interface ProviderIssueDto {
  readonly code: ProviderIssueCode;
  readonly message: string;
  readonly retryable: boolean;
  readonly occurredAt: string;
}

export interface ProviderFallbackDto {
  readonly attemptedProvider: MarketDataProvider;
  readonly reasonCode: string;
}

export interface CacheMetadataDto {
  readonly provider: MarketDataProvider;
  readonly sourceLabel: string;
  readonly sourceTimestamp: string | null;
  readonly retrievedAt: string | null;
  readonly lastSuccessfulAt: string | null;
  readonly freshUntil: string | null;
  readonly staleSince: string | null;
  readonly state: FreshnessState;
  readonly session: MarketSession;
  readonly ageSeconds: number | null;
  readonly revalidating: boolean;
  readonly lastError: ProviderIssueDto | null;
  readonly fallback?: ProviderFallbackDto | null;
}

export interface MarketDataSectionDto<T> {
  readonly data: T | null;
  readonly cache: CacheMetadataDto;
}

export interface AssetDto {
  readonly id: string;
  readonly provider: MarketDataProvider;
  readonly providerSymbol: string;
  readonly displaySymbol: string;
  readonly name: string | null;
  readonly assetType: AssetType;
  readonly exchangeCode: string | null;
  readonly exchangeName: string | null;
  readonly exchangeTimezone: string | null;
  readonly nativeCurrency: string;
  readonly enrichmentStatus: AssetEnrichmentStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export interface AssetSearchResultDto {
  readonly provider: MarketDataProvider;
  readonly providerSymbol: string;
  readonly displaySymbol: string;
  readonly name: string;
  readonly assetType: AssetType;
  readonly exchangeCode: string | null;
  readonly exchangeName: string | null;
  readonly exchangeTimezone: string | null;
  readonly currency: string | null;
  readonly identityStatus: AssetIdentityStatus;
  readonly existingAssetId: string | null;
}

export type AssetCandidateDto = AssetSearchResultDto;

export interface AssetSearchDto {
  readonly query: string;
  readonly candidates: readonly AssetCandidateDto[];
  readonly cache: CacheMetadataDto;
}

export interface ResolveAssetRequestDto {
  readonly provider: MarketDataProvider;
  readonly providerSymbol: string;
  readonly displaySymbol: string;
  readonly marketHint?: MarketHint;
}

export interface ExtendedQuoteDto {
  readonly session: "PRE_MARKET" | "POST_MARKET";
  readonly price: DecimalString | null;
  readonly change: DecimalString | null;
  readonly changePercent: DecimalString | null;
  readonly comparedWith: "REGULAR_PREVIOUS_CLOSE" | "REGULAR_CLOSE";
  readonly timestamp: string | null;
}

export interface QuoteDto {
  readonly currency: string;
  readonly regularMarketPrice: DecimalString | null;
  readonly regularMarketPreviousClose: DecimalString | null;
  readonly regularMarketOpen: DecimalString | null;
  readonly regularMarketDayLow: DecimalString | null;
  readonly regularMarketDayHigh: DecimalString | null;
  readonly regularMarketVolume: DecimalString | null;
  readonly regularMarketChange: DecimalString | null;
  readonly regularMarketChangePercent: DecimalString | null;
  readonly regularMarketTime: string | null;
  readonly extended: ExtendedQuoteDto | null;
}

export type QuoteSectionDto = MarketDataSectionDto<QuoteDto>;

export interface WatchlistItemDto {
  readonly asset: AssetDto;
  readonly order: number;
  readonly addedAt: string;
  readonly quote: QuoteSectionDto;
}

export interface WatchlistSnapshotDto {
  readonly items: readonly WatchlistItemDto[];
  readonly version: number;
  readonly updatedAt: string;
}

export interface WatchlistAddRequestDto {
  readonly assetId: string;
}

export interface WatchlistOrderRequestDto {
  readonly assetIds: readonly string[];
}

export interface FundamentalMetricsDto {
  readonly currency: string | null;
  readonly open: DecimalString | null;
  readonly previousClose: DecimalString | null;
  readonly dayLow: DecimalString | null;
  readonly dayHigh: DecimalString | null;
  readonly fiftyTwoWeekLow: DecimalString | null;
  readonly fiftyTwoWeekHigh: DecimalString | null;
  readonly volume: DecimalString | null;
  readonly averageVolume: DecimalString | null;
  readonly marketCapitalization: DecimalString | null;
  readonly trailingPe: DecimalString | null;
  readonly forwardPe: DecimalString | null;
  readonly trailingEps: DecimalString | null;
  readonly forwardEps: DecimalString | null;
  readonly dividendRate: DecimalString | null;
  readonly dividendYield: DecimalString | null;
  readonly exDividendDate: string | null;
}

export interface AnalystTargetDto {
  readonly currency: string | null;
  readonly low: DecimalString | null;
  readonly mean: DecimalString | null;
  readonly median: DecimalString | null;
  readonly high: DecimalString | null;
  readonly analystCount: number | null;
  readonly source: string;
  readonly asOf: string | null;
  readonly horizon: string | null;
}

export interface EarningsEventDto {
  readonly date: string;
  readonly isEstimate: boolean | null;
}

export interface DividendEventDto {
  readonly id: string;
  readonly exDate: string;
  readonly paymentDate: string | null;
  readonly amount: DecimalString;
  readonly currency: string;
}

export interface DividendAnnualTotalDto {
  readonly year: number;
  readonly amount: DecimalString;
  readonly currency: string;
  readonly classification: "CALCULATED";
}

export interface AssetDetailDto {
  readonly asset: AssetDto;
  readonly quote: QuoteSectionDto;
  readonly fundamentals: MarketDataSectionDto<FundamentalMetricsDto>;
  readonly analystTarget: MarketDataSectionDto<AnalystTargetDto>;
  readonly earnings: {
    readonly events: readonly EarningsEventDto[];
    readonly cache: CacheMetadataDto;
  };
  readonly dividends: {
    readonly events: readonly DividendEventDto[];
    readonly annualTotals: readonly DividendAnnualTotalDto[];
    readonly recordedYearCount: number;
    readonly consecutivePaymentYears: number;
    readonly cache: CacheMetadataDto;
  };
}

export type ChartRange =
  "ONE_MONTH" | "THREE_MONTHS" | "SIX_MONTHS" | "YEAR_TO_DATE" | "ONE_YEAR" | "FIVE_YEARS" | "MAX";

export type ChartInterval =
  "1m" | "2m" | "5m" | "15m" | "30m" | "60m" | "90m" | "1h" | "1d" | "5d" | "1wk" | "1mo" | "3mo";

export interface ChartBarDto {
  readonly time: string;
  readonly open: DecimalString;
  readonly high: DecimalString;
  readonly low: DecimalString;
  readonly close: DecimalString;
  readonly adjustedClose: DecimalString | null;
  readonly volume: DecimalString | null;
}

export interface SplitEventDto {
  readonly id: string;
  readonly date: string;
  readonly numerator: DecimalString;
  readonly denominator: DecimalString;
}

export interface ChartDto {
  readonly assetId: string;
  readonly currency: string;
  readonly exchangeTimezone: string;
  readonly range: ChartRange;
  readonly interval: ChartInterval;
  readonly priceBasis: "RAW" | "ADJUSTED";
  readonly bars: readonly ChartBarDto[];
  readonly dividends: readonly DividendEventDto[];
  readonly splits: readonly SplitEventDto[];
  readonly cache: CacheMetadataDto;
}

export interface NewsItemDto {
  readonly id: string;
  readonly headline: string;
  readonly publisher: string;
  readonly publishedAt: string;
  readonly summary: string | null;
  readonly articleUrl: string;
  readonly articleHost: string;
  readonly thumbnailUrl: string | null;
  readonly source: string;
  readonly classification: "PROVIDER_SOURCED";
}

export interface NewsDto {
  readonly assetId: string;
  readonly items: readonly NewsItemDto[];
  readonly cache: CacheMetadataDto;
}

export type RefreshSection =
  "QUOTE" | "CHART" | "FUNDAMENTALS" | "DIVIDENDS" | "ANALYST_TARGETS" | "EARNINGS" | "NEWS";

export interface RefreshOutcomeDto {
  readonly assetId: string;
  readonly section: RefreshSection;
  readonly outcome: "REFRESHED" | "RETAINED_STALE" | "UNAVAILABLE";
  readonly cache: CacheMetadataDto;
}

export interface RefreshOutcomesDto {
  readonly outcomes: readonly RefreshOutcomeDto[];
}
