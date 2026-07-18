import type {
  FreshnessState,
  MarketSession,
  ProviderFailureCode,
  ProviderFallback,
  ProviderName,
} from "@/domain/market-data/types";

export interface AssetRecordLike {
  readonly id: string;
  readonly provider: ProviderName;
  readonly providerSymbol: string;
  readonly displaySymbol: string;
  readonly name: string | null;
  readonly assetType: "US_STOCK" | "US_ETF" | "SG_STOCK" | "SG_ETF" | "FOREX" | "UNKNOWN";
  readonly exchangeCode: string | null;
  readonly exchangeName: string | null;
  readonly exchangeTimezone: string | null;
  readonly nativeCurrency: string;
  readonly enrichmentStatus: "PENDING" | "RESOLVED" | "FAILED";
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface AssetDto {
  readonly id: string;
  readonly provider: ProviderName;
  readonly providerSymbol: string;
  readonly displaySymbol: string;
  readonly name: string | null;
  readonly assetType: AssetRecordLike["assetType"];
  readonly exchangeCode: string | null;
  readonly exchangeName: string | null;
  readonly exchangeTimezone: string | null;
  readonly nativeCurrency: string;
  readonly enrichmentStatus: AssetRecordLike["enrichmentStatus"];
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export interface ProviderIssueDto {
  readonly code: ProviderFailureCode;
  readonly message: string;
  readonly retryable: boolean;
  readonly occurredAt: string;
}

export interface CacheMetadataDto {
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
  readonly lastError: ProviderIssueDto | null;
  readonly fallback?: ProviderFallback | null;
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

export interface MarketQuoteSectionDto {
  readonly data: QuoteDto | null;
  readonly cache: CacheMetadataDto;
}

export interface QuoteReaderPort {
  getQuote(asset: AssetRecordLike): MarketQuoteSectionDto;
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  return `{${Object.entries(value as Record<string, unknown>)
    .sort(([left], [right]) => left.localeCompare(right, "en"))
    .map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`)
    .join(",")}}`;
}

export function versionFromState(value: unknown): number {
  let hash = 2_166_136_261;
  for (const character of canonicalJson(value)) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0) + 1;
}

export function versionFromInstant(value: string): number {
  const timestamp = Date.parse(value);
  if (!Number.isSafeInteger(timestamp) || timestamp < 0) {
    throw new TypeError("A portable version requires a valid non-negative instant.");
  }
  return timestamp + 1;
}

export function nextWriteInstant(now: Date, current: string): string {
  const currentMs = Date.parse(current);
  const nowMs = now.getTime();
  if (!Number.isSafeInteger(currentMs) || !Number.isSafeInteger(nowMs)) {
    throw new TypeError("Optimistic writes require valid timestamps.");
  }
  return new Date(Math.max(nowMs, currentMs + 1)).toISOString();
}

export function toAssetDto(asset: AssetRecordLike): AssetDto {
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

export function unavailableQuote(asset: AssetRecordLike): MarketQuoteSectionDto {
  const sourceLabel =
    asset.provider === "YAHOO"
      ? "Yahoo Finance"
      : asset.provider === "IBKR"
        ? "Interactive Brokers"
        : "Deterministic fixture";
  return {
    data: null,
    cache: {
      provider: asset.provider,
      sourceLabel,
      sourceTimestamp: null,
      retrievedAt: null,
      lastSuccessfulAt: null,
      freshUntil: null,
      staleSince: null,
      state: "UNAVAILABLE",
      session: "UNKNOWN",
      ageSeconds: null,
      revalidating: false,
      lastError: null,
      fallback: null,
    },
  };
}
