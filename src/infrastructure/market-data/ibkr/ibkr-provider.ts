import Decimal from "decimal.js";

import {
  MarketDataProviderError,
  type MarketDataProvider,
} from "@/application/ports/market-data-provider";
import type {
  AnalystTargetSnapshot,
  AssetCandidate,
  AssetSearchRequest,
  AssetType,
  ChartBar,
  ChartInterval,
  ChartRequest,
  DividendRequest,
  EarningsSnapshot,
  FundamentalSnapshot,
  FreshnessState,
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

import {
  IbkrHttpError,
  type IbkrMarketDataClient,
  type IbkrSecurityType,
} from "./ibkr-market-data-client";
import type { IbkrBindingStore } from "../../repositories/provider-binding-repository";

if (typeof window !== "undefined") {
  throw new Error("IBKR market data is server-only and cannot be imported by client code.");
}

const ibkrChartIntervals: readonly ChartInterval[] = [
  "1m",
  "2m",
  "5m",
  "15m",
  "30m",
  "60m",
  "1h",
  "1d",
  "1wk",
  "1mo",
];

const capabilities: ProviderCapabilities = Object.freeze({
  chartIntervals: ibkrChartIntervals,
  guaranteesRealtime: false,
  maxQuoteBatchSize: 100,
  provider: "IBKR",
  supportedCapabilities: ["SEARCH", "QUOTE", "CHART", "FX"] as const,
  supportsAnalystTargets: false,
  supportsBatchQuotes: true,
  supportsDividends: false,
  supportsEarnings: false,
  supportsFundamentals: false,
  supportsFx: true,
  supportsNews: false,
  supportsSearch: true,
  supportsSplits: false,
});

const SNAPSHOT_FIELDS = ["31", "70", "71", "7295", "7296", "7741", "7762", "6509"] as const;
const CONID_PATTERN = /^\d{1,20}$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const EXCHANGE_PATTERN = /^[A-Z0-9._-]{1,32}$/;
const FX_SYMBOL_PATTERN = /^([A-Z]{3})([A-Z]{3})=X$/;

interface ResolvedContract {
  readonly conid: string;
  readonly symbol: string;
  readonly name: string;
  readonly securityType: IbkrSecurityType;
  readonly currency: string;
  readonly exchange: string | null;
  readonly exchangeTimezone: string;
  readonly assetType: AssetType;
  readonly displaySymbol: string;
}

interface ContractSearchCandidate {
  readonly conid: string;
  readonly name: string;
  readonly companyHeader: string | null;
}

function record(value: unknown): Readonly<Record<string, unknown>> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Readonly<Record<string, unknown>>)
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function conid(value: unknown): string | null {
  const candidate = typeof value === "number" ? String(value) : text(value);
  return candidate !== null && CONID_PATTERN.test(candidate) ? candidate : null;
}

function currency(value: unknown): string | null {
  const candidate = text(value)?.toUpperCase() ?? null;
  return candidate !== null && CURRENCY_PATTERN.test(candidate) ? candidate : null;
}

function normalizedTicker(value: string): string {
  return value.toUpperCase().replaceAll(".", " ").replaceAll("-", " ").replace(/\s+/g, " ").trim();
}

function decimal(
  value: unknown,
  options: { readonly allowNegative?: boolean } = {},
): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const source = String(value).trim();
  const match = source.match(/[-+]?\d[\d,]*(?:\.\d+)?/);
  if (match === null) return null;
  try {
    const parsed = new Decimal(match[0].replaceAll(",", ""));
    if (!parsed.isFinite() || (!options.allowNegative && parsed.isNegative())) return null;
    return parsed.toFixed();
  } catch {
    return null;
  }
}

function volume(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const source = String(value).trim().toUpperCase();
  const match = source.match(/(\d[\d,]*(?:\.\d+)?)\s*([KMB])?/);
  if (match === null) return null;
  const multiplier =
    match[2] === "K" ? 1_000 : match[2] === "M" ? 1_000_000 : match[2] === "B" ? 1_000_000_000 : 1;
  try {
    return new Decimal(match[1]!.replaceAll(",", "")).mul(multiplier).toFixed();
  } catch {
    return null;
  }
}

function instant(value: unknown): string | null {
  const raw =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\d+$/.test(value)
        ? Number(value)
        : NaN;
  if (!Number.isFinite(raw) || raw < 0) return null;
  const milliseconds = raw < 10_000_000_000 ? raw * 1_000 : raw;
  const date = new Date(milliseconds);
  return Number.isNaN(date.valueOf()) ? null : date.toISOString();
}

function failure(
  code: ProviderFailureCode,
  context: ProviderRequestContext,
  safeMessage: string,
  options: { readonly retryable?: boolean; readonly retryAfterSeconds?: number | null } = {},
): ProviderFailure {
  return {
    code,
    occurredAt: context.attemptedAt,
    provider: "IBKR",
    retryable: options.retryable ?? false,
    retryAfterSeconds: options.retryAfterSeconds ?? null,
    safeMessage,
  };
}

function classifyFailure(error: unknown, context: ProviderRequestContext): ProviderFailure {
  if (error instanceof MarketDataProviderError) return error.failure;
  if (context.signal.aborted) {
    return failure("CANCELLED", context, "The IBKR market-data request was cancelled.");
  }
  if (error instanceof IbkrHttpError) {
    if (error.status === 401) {
      return failure("AUTHENTICATION_REQUIRED", context, "The local IBKR gateway requires login.");
    }
    if (error.status === 403) {
      return failure(
        "ENTITLEMENT_REQUIRED",
        context,
        "The IBKR account is not entitled to the requested market data.",
      );
    }
    if (error.status === 404) {
      return failure("NOT_FOUND", context, "IBKR returned no matching market data.");
    }
    if (error.status === 429) {
      return failure("RATE_LIMITED", context, "The IBKR gateway rate-limited the request.", {
        retryable: true,
        retryAfterSeconds: error.retryAfterSeconds,
      });
    }
    if (error.status >= 500) {
      return failure("MAINTENANCE", context, "The IBKR gateway is unavailable or resetting.", {
        retryable: true,
      });
    }
  }
  if (error instanceof TypeError || (error instanceof Error && error.message.includes("INVALID"))) {
    return failure("INVALID_REQUEST", context, "The validated IBKR request was rejected locally.");
  }
  return failure("NETWORK", context, "The local IBKR gateway could not be reached.", {
    retryable: true,
  });
}

function unsupported(context: ProviderRequestContext, capability: string): never {
  throw new MarketDataProviderError(
    failure(
      "UNSUPPORTED_ASSET",
      context,
      `IBKR does not supply ${capability} for this RazTrader section.`,
    ),
  );
}

function fxPair(providerSymbol: string): { readonly base: string; readonly quote: string } | null {
  const match = providerSymbol.toUpperCase().match(FX_SYMBOL_PATTERN);
  return match === null ? null : { base: match[1]!, quote: match[2]! };
}

function requestIdentity(asset: ProviderAssetRef): {
  readonly searchSymbol: string;
  readonly securityType: IbkrSecurityType;
  readonly desiredCurrency: string;
  readonly desiredExchange: string | null;
  readonly displaySymbol: string;
  readonly assetType: AssetType;
  readonly exchangeTimezone: string;
} {
  const symbol = asset.providerSymbol.trim().toUpperCase();
  const pair = fxPair(symbol);
  if (pair !== null) {
    return {
      searchSymbol: pair.base,
      securityType: "CASH",
      desiredCurrency: pair.quote,
      desiredExchange: "IDEALPRO",
      displaySymbol: `${pair.base}/${pair.quote}`,
      assetType: "FOREX",
      exchangeTimezone: "UTC",
    };
  }
  const singapore = symbol.endsWith(".SI");
  const searchSymbol = (singapore ? symbol.slice(0, -3) : symbol).replaceAll("-", " ");
  return {
    searchSymbol,
    securityType: "STK",
    desiredCurrency: singapore ? "SGD" : "USD",
    desiredExchange: singapore ? "SGX" : null,
    displaySymbol: singapore ? symbol.slice(0, -3) : symbol,
    assetType: singapore ? "SG_STOCK" : "US_STOCK",
    exchangeTimezone: singapore ? "Asia/Singapore" : "America/New_York",
  };
}

function sectionDetails(
  raw: Readonly<Record<string, unknown>>,
): readonly Readonly<Record<string, unknown>>[] {
  return Array.isArray(raw.sections)
    ? raw.sections.flatMap((value) => (record(value) === null ? [] : [record(value)!]))
    : [];
}

function normalizeContractSearchCandidates(
  raw: unknown,
  identity: ReturnType<typeof requestIdentity>,
): readonly ContractSearchCandidate[] {
  if (!Array.isArray(raw)) {
    throw new TypeError("The IBKR contract search response is invalid.");
  }
  const result = new Map<string, ContractSearchCandidate>();
  for (const value of raw.slice(0, 100)) {
    const item = record(value);
    if (item === null) continue;
    const id = conid(item.conid ?? item.conidEx);
    const symbol = text(item.symbol)?.toUpperCase() ?? null;
    if (id === null || symbol === null) continue;
    const sections = sectionDetails(item);
    const securityTypes = new Set(
      [text(item.secType), ...sections.map((entry) => text(entry.secType))]
        .filter((entry): entry is string => entry !== null)
        .map((entry) => entry.toUpperCase()),
    );
    if (!securityTypes.has(identity.securityType)) continue;
    if (normalizedTicker(symbol) !== normalizedTicker(identity.searchSymbol)) continue;

    const companyHeader = text(item.companyHeader);
    const name =
      text(item.companyName) ??
      companyHeader?.replace(/\s+-\s+.*$/, "") ??
      (identity.securityType === "CASH"
        ? `${identity.searchSymbol}/${identity.desiredCurrency}`
        : identity.searchSymbol);
    result.set(id, {
      conid: id,
      name,
      companyHeader,
    });
  }
  return [...result.values()];
}

function exchangeCode(value: unknown): string | null {
  const candidate = text(value)?.toUpperCase() ?? null;
  return candidate !== null && EXCHANGE_PATTERN.test(candidate) ? candidate : null;
}

function validExchangeCodes(value: unknown): Set<string> {
  const raw = text(value);
  if (raw === null || raw.length > 1_024) return new Set();
  return new Set(
    raw
      .split(",")
      .map((entry) => exchangeCode(entry))
      .filter((entry): entry is string => entry !== null)
      .slice(0, 100),
  );
}

function normalizeVerifiedContract(
  raw: unknown,
  candidate: ContractSearchCandidate,
  identity: ReturnType<typeof requestIdentity>,
): ResolvedContract | null {
  const item = record(raw);
  if (item === null) {
    throw new TypeError("The IBKR contract-info response is invalid.");
  }
  const detailConid = conid(item.conid ?? item.con_id);
  const ticker = text(item.ticker ?? item.symbol ?? item.localSymbol ?? item.local_symbol);
  const securityType = text(item.secType ?? item.instrumentType ?? item.instrument_type);
  const detailCurrency = currency(item.currency);
  if (
    detailConid !== candidate.conid ||
    ticker === null ||
    normalizedTicker(ticker) !== normalizedTicker(identity.searchSymbol) ||
    securityType?.toUpperCase() !== identity.securityType ||
    detailCurrency !== identity.desiredCurrency
  ) {
    return null;
  }

  const rawListingExchange = text(item.listingExchange ?? item.listing_exchange);
  const rawRoutedExchange = text(item.exchange);
  const listingExchange = exchangeCode(rawListingExchange);
  const routedExchange = exchangeCode(rawRoutedExchange);
  if (
    (rawListingExchange !== null && listingExchange === null) ||
    (rawRoutedExchange !== null && routedExchange === null)
  ) {
    return null;
  }
  const availableExchanges = validExchangeCodes(item.validExchanges ?? item.valid_exchanges);
  if (listingExchange !== null) availableExchanges.add(listingExchange);
  if (routedExchange !== null) availableExchanges.add(routedExchange);

  let verifiedExchange: string | null;
  if (identity.desiredExchange !== null) {
    if (!availableExchanges.has(identity.desiredExchange)) return null;
    verifiedExchange = identity.desiredExchange;
  } else {
    verifiedExchange = listingExchange ?? routedExchange;
    if (verifiedExchange === null) return null;
  }

  const name = text(item.companyName ?? item.company_name) ?? candidate.name;
  const etf = /\bETF\b/i.test(`${name} ${candidate.companyHeader ?? ""}`);
  return {
    conid: candidate.conid,
    symbol: ticker.toUpperCase(),
    name,
    securityType: identity.securityType,
    currency: detailCurrency,
    exchange: verifiedExchange,
    exchangeTimezone: identity.exchangeTimezone,
    assetType:
      identity.securityType === "CASH"
        ? "FOREX"
        : identity.assetType === "SG_STOCK"
          ? etf
            ? "SG_ETF"
            : "SG_STOCK"
          : etf
            ? "US_ETF"
            : "US_STOCK",
    displaySymbol: identity.displaySymbol,
  };
}

function availability(value: unknown): {
  readonly sourceLabel: string;
  readonly freshness: FreshnessState;
  readonly entitled: boolean;
} {
  const code = text(value)?.toUpperCase().charAt(0) ?? "";
  switch (code) {
    case "R":
      return { sourceLabel: "Interactive Brokers (live)", freshness: "LIVEISH", entitled: true };
    case "D":
      return { sourceLabel: "Interactive Brokers (delayed)", freshness: "DELAYED", entitled: true };
    case "Z":
      return { sourceLabel: "Interactive Brokers (frozen)", freshness: "DELAYED", entitled: true };
    case "Y":
      return {
        sourceLabel: "Interactive Brokers (frozen delayed)",
        freshness: "DELAYED",
        entitled: true,
      };
    case "N":
      return {
        sourceLabel: "Interactive Brokers (not subscribed)",
        freshness: "UNAVAILABLE",
        entitled: false,
      };
    case "O":
      return {
        sourceLabel: "Interactive Brokers (API acknowledgement incomplete)",
        freshness: "UNAVAILABLE",
        entitled: false,
      };
    default:
      return {
        sourceLabel: "Interactive Brokers",
        freshness: "FRESH",
        entitled: true,
      };
  }
}

function snapshotMap(raw: unknown): ReadonlyMap<string, Readonly<Record<string, unknown>>> {
  if (!Array.isArray(raw)) {
    throw new TypeError("The IBKR snapshot response is invalid.");
  }
  const result = new Map<string, Readonly<Record<string, unknown>>>();
  for (const value of raw.slice(0, 100)) {
    const item = record(value);
    if (item === null) continue;
    const id = conid(item.conid ?? item.conidEx);
    if (id !== null) result.set(id, item);
  }
  return result;
}

function normalizeQuote(
  asset: ProviderAssetRef,
  contract: ResolvedContract,
  raw: Readonly<Record<string, unknown>>,
  context: ProviderRequestContext,
): NormalizedQuote {
  const timing = availability(raw["6509"] ?? raw.marketDataAvailability);
  if (!timing.entitled) {
    throw new MarketDataProviderError(
      failure(
        "ENTITLEMENT_REQUIRED",
        context,
        "The IBKR account is not entitled to the requested market data or its API acknowledgement is incomplete.",
      ),
    );
  }
  const price = decimal(raw["31"] ?? raw.lastPrice);
  const previousClose = decimal(raw["7741"] ?? raw["7296"] ?? raw.previousClose);
  const change =
    price !== null && previousClose !== null
      ? new Decimal(price).minus(previousClose).toFixed()
      : null;
  const changePercent =
    change !== null && previousClose !== null && !new Decimal(previousClose).isZero()
      ? new Decimal(change).div(previousClose).mul(100).toFixed()
      : null;
  const sourceTimestamp = instant(raw._updated ?? raw.updated);
  return {
    provider: "IBKR",
    providerId: contract.conid,
    providerSymbol: asset.providerSymbol,
    sourceLabel: timing.sourceLabel,
    sourceTimestamp,
    currency: contract.currency,
    regularMarketPrice: price,
    regularMarketPreviousClose: previousClose,
    regularMarketOpen: decimal(raw["7295"] ?? raw.open),
    regularMarketDayLow: decimal(raw["71"] ?? raw.low),
    regularMarketDayHigh: decimal(raw["70"] ?? raw.high),
    regularMarketVolume: volume(raw["7762"] ?? raw.volume),
    regularMarketChange: change,
    regularMarketChangePercent: changePercent,
    regularMarketTime: sourceTimestamp,
    preMarketPrice: null,
    preMarketChange: null,
    preMarketChangePercent: null,
    preMarketTime: null,
    postMarketPrice: null,
    postMarketChange: null,
    postMarketChangePercent: null,
    postMarketTime: null,
    session: contract.securityType === "CASH" ? "FOREX_WEEKDAY" : "UNKNOWN",
    exchangeDelayMinutes: timing.freshness === "DELAYED" ? null : 0,
  };
}

function barInterval(interval: ChartInterval): string | null {
  switch (interval) {
    case "1m":
      return "1min";
    case "2m":
      return "2min";
    case "5m":
      return "5min";
    case "15m":
      return "15min";
    case "30m":
      return "30min";
    case "60m":
    case "1h":
      return "1h";
    case "1d":
      return "1d";
    case "1wk":
      return "1w";
    case "1mo":
      return "1m";
    case "90m":
    case "5d":
    case "3mo":
      return null;
  }
}

function historyPeriod(period1: string, period2: string): string | null {
  const start = Date.parse(period1);
  const end = Date.parse(period2);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  const days = Math.ceil((end - start) / 86_400_000);
  if (days > 366) return null;
  if (days <= 7) return `${Math.max(1, days)}d`;
  if (days <= 56) return `${Math.ceil(days / 7)}w`;
  if (days <= 330) return `${Math.ceil(days / 30)}m`;
  return "1y";
}

function normalizeHistory(
  asset: ProviderAssetRef,
  contract: ResolvedContract,
  interval: ChartInterval,
  raw: unknown,
): NormalizedChart {
  const root = record(raw);
  if (root === null || !Array.isArray(root.data) || root.data.length > 1_000) {
    throw new TypeError("The IBKR historical response is invalid or exceeds 1,000 points.");
  }
  const bars = new Map<string, ChartBar>();
  for (const value of root.data) {
    const item = record(value);
    if (item === null) continue;
    const time = instant(item.t ?? item.time);
    const open = decimal(item.o ?? item.open);
    const high = decimal(item.h ?? item.high);
    const low = decimal(item.l ?? item.low);
    const close = decimal(item.c ?? item.close);
    if (time === null || open === null || high === null || low === null || close === null) continue;
    const highValue = new Decimal(high);
    const lowValue = new Decimal(low);
    if (
      highValue.lt(Decimal.max(open, close, low)) ||
      lowValue.gt(Decimal.min(open, close, high))
    ) {
      continue;
    }
    bars.set(time, {
      time,
      open,
      high,
      low,
      close,
      adjustedClose: null,
      volume: volume(item.v ?? item.volume),
    });
  }
  const ordered = [...bars.values()].sort((left, right) => left.time.localeCompare(right.time));
  const timing = availability(root.mdAvailability ?? root.marketDataAvailability);
  if (!timing.entitled) {
    throw new TypeError("IBKR historical data is not entitled.");
  }
  return {
    provider: "IBKR",
    providerId: contract.conid,
    providerSymbol: asset.providerSymbol,
    sourceLabel: timing.sourceLabel,
    sourceTimestamp: ordered.at(-1)?.time ?? null,
    currency: contract.currency,
    exchangeTimezone: contract.exchangeTimezone,
    interval,
    bars: ordered,
    dividends: [],
    splits: [],
  };
}

export interface IbkrProviderOptions {
  readonly client: Pick<
    IbkrMarketDataClient,
    "searchContracts" | "getContractInfo" | "getSnapshots" | "getHistory"
  >;
  readonly bindings?: IbkrBindingStore;
}

export class IbkrMarketDataProvider implements MarketDataProvider {
  public readonly name = "IBKR" as const;
  public readonly mode = "LIVE" as const;
  public readonly capabilities = capabilities;
  private readonly resolved = new Map<string, Promise<ResolvedContract>>();

  public constructor(private readonly options: IbkrProviderOptions) {}

  private async resolve(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<ResolvedContract> {
    const cacheKey = asset.providerSymbol.trim().toUpperCase();
    const existing = this.resolved.get(cacheKey);
    if (existing !== undefined) return existing;
    const resolution = this.resolveUncached(asset, context);
    this.resolved.set(cacheKey, resolution);
    try {
      return await resolution;
    } catch (error) {
      this.resolved.delete(cacheKey);
      throw error;
    }
  }

  private async verifyContract(
    candidate: ContractSearchCandidate,
    identity: ReturnType<typeof requestIdentity>,
    context: ProviderRequestContext,
  ): Promise<ResolvedContract | null> {
    return normalizeVerifiedContract(
      await this.options.client.getContractInfo(candidate.conid, context.signal),
      candidate,
      identity,
    );
  }

  private async resolveUncached(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<ResolvedContract> {
    const identity = requestIdentity(asset);
    try {
      if (
        asset.provider === "IBKR" &&
        asset.providerId !== undefined &&
        asset.providerId !== null &&
        CONID_PATTERN.test(asset.providerId)
      ) {
        const supplied = await this.verifyContract(
          {
            conid: asset.providerId,
            name: identity.displaySymbol,
            companyHeader: null,
          },
          identity,
          context,
        );
        if (supplied === null) {
          throw new MarketDataProviderError(
            failure(
              "NOT_FOUND",
              context,
              "The supplied IBKR contract did not match the requested asset identity.",
            ),
          );
        }
        return supplied;
      }

      const stored = this.options.bindings?.findResolvedByCanonicalSymbol(
        asset.providerSymbol.trim().toUpperCase(),
      );
      if (
        stored?.providerExternalId !== null &&
        stored?.providerExternalId !== undefined &&
        CONID_PATTERN.test(stored.providerExternalId)
      ) {
        const verifiedStored = await this.verifyContract(
          {
            conid: stored.providerExternalId,
            name: identity.displaySymbol,
            companyHeader: null,
          },
          identity,
          context,
        );
        if (verifiedStored !== null) return verifiedStored;
      }

      const candidates = normalizeContractSearchCandidates(
        await this.options.client.searchContracts(
          identity.searchSymbol,
          identity.securityType,
          context.signal,
        ),
        identity,
      );
      if (candidates.length === 0) {
        throw new MarketDataProviderError(
          failure("NOT_FOUND", context, "IBKR returned no matching supported contract."),
        );
      }
      if (candidates.length > 1) {
        throw new MarketDataProviderError(
          failure(
            "AMBIGUOUS_CONTRACT",
            context,
            "IBKR returned multiple matching contracts; RazTrader will not guess.",
          ),
        );
      }
      const resolved = await this.verifyContract(candidates[0]!, identity, context);
      if (resolved === null) {
        throw new MarketDataProviderError(
          failure(
            "NOT_FOUND",
            context,
            "The IBKR contract details did not match the requested asset identity.",
          ),
        );
      }
      this.options.bindings?.saveResolvedByCanonicalSymbol(asset.providerSymbol, {
        provider: "IBKR",
        providerSymbol: asset.providerSymbol,
        providerExternalId: resolved.conid,
        exchangeCode: resolved.exchange,
        currency: resolved.currency,
        identityConfidence: "CONFIRMED",
        validatedAt: context.attemptedAt,
      });
      return resolved;
    } catch (error) {
      throw new MarketDataProviderError(classifyFailure(error, context));
    }
  }

  public async searchAssets(
    request: AssetSearchRequest,
    context: ProviderRequestContext,
  ): Promise<readonly AssetCandidate[]> {
    const query = request.query.trim().toUpperCase();
    if (query.length === 0 || [...query].length > 100 || request.limit < 1 || request.limit > 20) {
      throw new MarketDataProviderError(
        failure("INVALID_REQUEST", context, "The IBKR asset search request is invalid."),
      );
    }
    const providerSymbol =
      request.marketHint === "FOREX"
        ? query.replace("/", "").replace("=X", "") + "=X"
        : request.marketHint === "SG" && !query.endsWith(".SI")
          ? `${query}.SI`
          : query;
    try {
      const contract = await this.resolve({ provider: "IBKR", providerSymbol }, context);
      return [
        {
          provider: "IBKR",
          providerId: contract.conid,
          providerSymbol,
          displaySymbol: contract.displaySymbol,
          name: contract.name,
          assetType: contract.assetType,
          exchangeCode: contract.exchange,
          exchangeName: contract.exchange,
          exchangeTimezone: contract.exchangeTimezone,
          currency: contract.currency,
          identityStatus: "CONFIRMED",
        },
      ];
    } catch (error) {
      if (error instanceof MarketDataProviderError && error.failure.code === "NOT_FOUND") return [];
      throw error;
    }
  }

  public async getQuotes(
    assets: readonly ProviderAssetRef[],
    context: ProviderRequestContext,
  ): Promise<ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>> {
    const result = new Map<string, ProviderItemResult<NormalizedQuote>>();
    const resolved: { readonly asset: ProviderAssetRef; readonly contract: ResolvedContract }[] =
      [];
    for (const asset of assets.slice(0, 100)) {
      try {
        resolved.push({ asset, contract: await this.resolve(asset, context) });
      } catch (error) {
        result.set(asset.providerSymbol, { ok: false, failure: classifyFailure(error, context) });
      }
    }
    if (resolved.length === 0) return result;
    try {
      const snapshots = snapshotMap(
        await this.options.client.getSnapshots(
          resolved.map(({ contract }) => contract.conid),
          SNAPSHOT_FIELDS,
          context.signal,
        ),
      );
      for (const item of resolved) {
        const raw = snapshots.get(item.contract.conid);
        if (raw === undefined) {
          result.set(item.asset.providerSymbol, {
            ok: false,
            failure: failure("NO_DATA", context, "IBKR returned no snapshot for the contract."),
          });
          continue;
        }
        try {
          result.set(item.asset.providerSymbol, {
            ok: true,
            value: normalizeQuote(item.asset, item.contract, raw, context),
          });
        } catch (error) {
          result.set(item.asset.providerSymbol, {
            ok: false,
            failure: classifyFailure(error, context),
          });
        }
      }
    } catch (error) {
      const batchFailure = classifyFailure(error, context);
      for (const item of resolved) {
        result.set(item.asset.providerSymbol, { ok: false, failure: batchFailure });
      }
    }
    return result;
  }

  public async getChart(
    request: ChartRequest,
    context: ProviderRequestContext,
  ): Promise<NormalizedChart> {
    const period = historyPeriod(request.period1, request.period2);
    const bar = barInterval(request.interval);
    if (period === null || bar === null) {
      throw new MarketDataProviderError(
        failure(
          "UNSUPPORTED_ASSET",
          context,
          "IBKR does not support this chart range or interval in the first integration milestone.",
        ),
      );
    }
    try {
      const contract = await this.resolve(request, context);
      const raw = await this.options.client.getHistory(
        { conid: contract.conid, period, bar, outsideRth: request.includePrePost },
        context.signal,
      );
      return normalizeHistory(request, contract, request.interval, raw);
    } catch (error) {
      throw new MarketDataProviderError(classifyFailure(error, context));
    }
  }

  public async getFxQuote(
    pair: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<NormalizedFxQuote> {
    const parsed = fxPair(pair.providerSymbol);
    if (parsed === null) {
      throw new MarketDataProviderError(
        failure("INVALID_REQUEST", context, "The IBKR FX pair is invalid."),
      );
    }
    try {
      const contract = await this.resolve(pair, context);
      const snapshots = snapshotMap(
        await this.options.client.getSnapshots([contract.conid], SNAPSHOT_FIELDS, context.signal),
      );
      const raw = snapshots.get(contract.conid);
      if (raw === undefined) {
        throw new MarketDataProviderError(
          failure("NO_DATA", context, "IBKR returned no FX snapshot for the contract."),
        );
      }
      const timing = availability(raw["6509"] ?? raw.marketDataAvailability);
      const rate = decimal(raw["31"] ?? raw.lastPrice);
      if (!timing.entitled) {
        throw new MarketDataProviderError(
          failure(
            "ENTITLEMENT_REQUIRED",
            context,
            "The IBKR account is not entitled to the requested FX market data.",
          ),
        );
      }
      if (rate === null || new Decimal(rate).lte(0)) {
        throw new MarketDataProviderError(
          failure("NO_DATA", context, "IBKR returned no valid FX rate."),
        );
      }
      return {
        provider: "IBKR",
        providerId: contract.conid,
        providerSymbol: pair.providerSymbol,
        sourceLabel: timing.sourceLabel,
        sourceTimestamp: instant(raw._updated ?? raw.updated),
        baseCurrency: parsed.base,
        quoteCurrency: parsed.quote,
        rate,
        freshness: timing.freshness,
      };
    } catch (error) {
      throw new MarketDataProviderError(classifyFailure(error, context));
    }
  }

  public async getFundamentals(
    _asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<FundamentalSnapshot> {
    return unsupported(context, "fundamentals");
  }

  public async getDividends(
    _request: DividendRequest,
    context: ProviderRequestContext,
  ): Promise<NormalizedDividendHistory> {
    return unsupported(context, "dividend history");
  }

  public async getAnalystTargets(
    _asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<AnalystTargetSnapshot> {
    return unsupported(context, "analyst targets");
  }

  public async getEarnings(
    _asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<EarningsSnapshot> {
    return unsupported(context, "earnings research");
  }

  public async getNews(
    _asset: ProviderAssetRef,
    _limit: number,
    context: ProviderRequestContext,
  ): Promise<readonly ProviderNewsItem[]> {
    return unsupported(context, "general company news");
  }
}
