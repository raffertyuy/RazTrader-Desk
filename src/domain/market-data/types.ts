export const marketDataCapabilities = [
  "SEARCH",
  "QUOTE",
  "CHART",
  "FUNDAMENTALS",
  "DIVIDENDS",
  "ANALYST_TARGETS",
  "EARNINGS",
  "NEWS",
  "FX",
] as const;

export type MarketDataCapability = (typeof marketDataCapabilities)[number];
export type MarketDataKind = MarketDataCapability;
export type ProviderName = "YAHOO" | "IBKR" | "FIXTURE";
export type ProviderMode = "LIVE" | "FIXTURE" | "OFFLINE";
export type AssetType = "US_STOCK" | "US_ETF" | "SG_STOCK" | "SG_ETF" | "FOREX";
export type ChartInterval =
  "1m" | "2m" | "5m" | "15m" | "30m" | "60m" | "90m" | "1h" | "1d" | "5d" | "1wk" | "1mo" | "3mo";
export type MarketSession =
  "PRE_MARKET" | "REGULAR" | "POST_MARKET" | "CLOSED" | "FOREX_WEEKDAY" | "UNKNOWN";
export type FreshnessState =
  "LIVEISH" | "DELAYED" | "FRESH" | "CACHED" | "STALE" | "UNAVAILABLE" | "NOT_APPLICABLE";

export interface ProviderRequestContext {
  readonly signal: AbortSignal;
  readonly requestId: string;
  readonly attemptedAt: string;
  readonly locale: string;
}

export interface AssetSearchRequest {
  readonly query: string;
  readonly marketHint?: "US" | "SG" | "FOREX";
  readonly limit: number;
}

export interface ProviderAssetRef {
  readonly provider: ProviderName;
  readonly providerSymbol: string;
  readonly providerId?: string | null;
}

export interface AssetCandidate extends ProviderAssetRef {
  readonly displaySymbol: string;
  readonly name: string;
  readonly assetType: AssetType;
  readonly exchangeCode: string | null;
  readonly exchangeName: string | null;
  readonly exchangeTimezone: string | null;
  readonly currency: string | null;
  readonly identityStatus: "CONFIRMED" | "PARTIAL";
}

export interface ProviderFallback {
  readonly attemptedProvider: ProviderName;
  readonly reasonCode: string;
}

export interface ProviderSourced extends ProviderAssetRef {
  readonly sourceLabel: string;
  readonly sourceTimestamp: string | null;
  readonly fallback?: ProviderFallback | null;
}

export interface NormalizedQuote extends ProviderSourced {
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
  readonly preMarketPrice: string | null;
  readonly preMarketChange: string | null;
  readonly preMarketChangePercent: string | null;
  readonly preMarketTime: string | null;
  readonly postMarketPrice: string | null;
  readonly postMarketChange: string | null;
  readonly postMarketChangePercent: string | null;
  readonly postMarketTime: string | null;
  readonly session: MarketSession;
  readonly exchangeDelayMinutes: number | null;
}

export interface ChartRequest extends ProviderAssetRef {
  readonly period1: string;
  readonly period2: string;
  readonly interval: ChartInterval;
  readonly includePrePost: boolean;
  readonly includeEvents: boolean;
}

export interface ChartBar {
  readonly time: string;
  readonly open: string;
  readonly high: string;
  readonly low: string;
  readonly close: string;
  readonly adjustedClose: string | null;
  readonly volume: string | null;
}

export interface DividendEvent {
  readonly eventId: string;
  readonly exDate: string;
  readonly paymentDate: string | null;
  readonly amount: string;
  readonly currency: string;
}

export interface SplitEvent {
  readonly eventId: string;
  readonly date: string;
  readonly numerator: string;
  readonly denominator: string;
}

export interface NormalizedChart extends ProviderSourced {
  readonly currency: string;
  readonly exchangeTimezone: string;
  readonly interval: ChartInterval;
  readonly bars: readonly ChartBar[];
  readonly dividends: readonly DividendEvent[];
  readonly splits: readonly SplitEvent[];
}

export interface DividendRequest extends ProviderAssetRef {
  readonly period1?: string;
  readonly period2?: string;
}

export interface NormalizedDividendHistory extends ProviderSourced {
  readonly currency: string;
  readonly events: readonly DividendEvent[];
}

export interface FundamentalSnapshot extends ProviderSourced {
  readonly currency: string | null;
  readonly open: string | null;
  readonly previousClose: string | null;
  readonly dayLow: string | null;
  readonly dayHigh: string | null;
  readonly fiftyTwoWeekLow: string | null;
  readonly fiftyTwoWeekHigh: string | null;
  readonly volume: string | null;
  readonly averageVolume: string | null;
  readonly marketCapitalization: string | null;
  readonly trailingPe: string | null;
  readonly forwardPe: string | null;
  readonly trailingEps: string | null;
  readonly forwardEps: string | null;
  readonly dividendRate: string | null;
  readonly dividendYield: string | null;
  readonly exDividendDate: string | null;
  readonly nextEarningsDates: readonly string[];
}

export interface AnalystTargetSnapshot extends ProviderSourced {
  readonly currency: string | null;
  readonly low: string | null;
  readonly mean: string | null;
  readonly median: string | null;
  readonly high: string | null;
  readonly analystCount: number | null;
  readonly horizon: string | null;
  readonly asOf: string | null;
}

export interface QuarterlyEarnings {
  readonly period: string;
  readonly actualEps: string | null;
  readonly estimatedEps: string | null;
}

export interface EarningsSnapshot extends ProviderSourced {
  readonly nextDates: readonly string[];
  readonly isEstimate: boolean | null;
  readonly quarterly: readonly QuarterlyEarnings[];
}

export interface ProviderNewsItem extends ProviderAssetRef {
  readonly providerItemId: string | null;
  readonly headline: string;
  readonly publisher: string;
  readonly publishedAt: string;
  readonly summary: string | null;
  readonly articleUrl: string;
  readonly thumbnailUrl: string | null;
  readonly relatedProviderSymbols: readonly string[];
}

export interface NormalizedFxQuote extends ProviderSourced {
  readonly baseCurrency: string;
  readonly quoteCurrency: string;
  readonly rate: string;
  readonly freshness: FreshnessState;
}

export interface ProviderCapabilities {
  readonly provider: ProviderName;
  readonly supportedCapabilities: readonly MarketDataCapability[];
  readonly maxQuoteBatchSize: number;
  readonly chartIntervals: readonly ChartInterval[];
  readonly supportsBatchQuotes: boolean;
  readonly supportsSearch: boolean;
  readonly supportsNews: boolean;
  readonly supportsDividends: boolean;
  readonly supportsSplits: boolean;
  readonly supportsFundamentals: boolean;
  readonly supportsAnalystTargets: boolean;
  readonly supportsEarnings: boolean;
  readonly supportsFx: boolean;
  readonly guaranteesRealtime: false;
}

export type ProviderFailureCode =
  | "INVALID_REQUEST"
  | "UNSUPPORTED_ASSET"
  | "NOT_FOUND"
  | "NO_DATA"
  | "AUTHENTICATION_REQUIRED"
  | "ENTITLEMENT_REQUIRED"
  | "AMBIGUOUS_CONTRACT"
  | "PRIVACY_BLOCKED"
  | "MAINTENANCE"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "NETWORK"
  | "UPSTREAM_UNAVAILABLE"
  | "UPSTREAM_RESPONSE_CHANGED"
  | "CANCELLED"
  | "UNKNOWN";

export interface ProviderFailure {
  readonly provider: ProviderName;
  readonly code: ProviderFailureCode;
  readonly retryable: boolean;
  readonly retryAfterSeconds: number | null;
  readonly safeMessage: string;
  readonly occurredAt: string;
}

export type ProviderItemResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: ProviderFailure };

export interface CacheMetadata {
  readonly provider: ProviderName;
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
  readonly lastFailure: ProviderFailure | null;
  readonly fallback?: ProviderFallback | null;
}

export interface CachedResult<T> {
  readonly data: T | null;
  readonly cache: CacheMetadata;
  readonly itemCaches?: ReadonlyMap<string, CacheMetadata>;
}
