import type {
  MarketCacheRecord,
  MarketCacheRepository,
  MarketDataCacheKey,
} from "@/application/ports/cache";
import { createMarketDataCacheKey } from "@/application/ports/cache";
import {
  dispatchProviderRequest,
  MarketDataProviderError,
  type MarketDataProvider,
  type ProviderCapabilityRequest,
  type ProviderCapabilityResponse,
} from "@/application/ports/market-data-provider";
import {
  systemClock,
  uuidGenerator,
  type Clock,
  type IdGenerator,
} from "@/application/ports/system";
import type {
  AnalystTargetSnapshot,
  AssetCandidate,
  CacheMetadata,
  CachedResult,
  EarningsSnapshot,
  FundamentalSnapshot,
  MarketDataCapability,
  MarketSession,
  NormalizedChart,
  NormalizedDividendHistory,
  NormalizedFxQuote,
  NormalizedQuote,
  ProviderFailure,
  ProviderFallback,
  ProviderItemResult,
  ProviderName,
  ProviderNewsItem,
} from "@/domain/market-data/types";

export type ProviderRequestFor<C extends MarketDataCapability> = Extract<
  ProviderCapabilityRequest,
  { capability: C }
>;
export interface ProviderCapabilityDataMap {
  readonly SEARCH: readonly AssetCandidate[];
  readonly QUOTE: ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>;
  readonly CHART: NormalizedChart;
  readonly FUNDAMENTALS: FundamentalSnapshot;
  readonly DIVIDENDS: NormalizedDividendHistory;
  readonly ANALYST_TARGETS: AnalystTargetSnapshot;
  readonly EARNINGS: EarningsSnapshot;
  readonly NEWS: readonly ProviderNewsItem[];
  readonly FX: NormalizedFxQuote;
}
export type ProviderDataFor<C extends MarketDataCapability> = ProviderCapabilityDataMap[C];

export interface MarketDataReadOptions {
  readonly allowStale?: boolean;
  readonly forceRevalidate?: boolean;
  readonly ttlMs?: number;
  readonly locale?: string;
  readonly signal?: AbortSignal;
  readonly assetId?: string | null;
}

export interface MarketDataExecutor {
  execute<C extends MarketDataCapability>(
    request: ProviderRequestFor<C>,
    options?: MarketDataReadOptions,
  ): Promise<CachedResult<ProviderDataFor<C>>>;
}

export interface MarketDataServiceDependencies {
  readonly provider: MarketDataProvider;
  readonly cache: MarketCacheRepository;
  readonly clock?: Clock;
  readonly ids?: IdGenerator;
  readonly normalizerSchemaVersion?: number;
  readonly timeoutMs?: number;
  readonly sleep?: (milliseconds: number) => Promise<void>;
  readonly random?: () => number;
}

const inFlight = new Map<string, Promise<CachedResult<unknown>>>();
const FAILURE_BACKOFF_MS = [60_000, 120_000, 300_000, 900_000] as const;

function defaultTtl(capability: MarketDataCapability): number {
  switch (capability) {
    case "SEARCH":
      return 24 * 60 * 60 * 1_000;
    case "QUOTE":
      return 60_000;
    case "FX":
      return 5 * 60_000;
    case "CHART":
    case "NEWS":
      return 15 * 60_000;
    case "FUNDAMENTALS":
    case "DIVIDENDS":
    case "ANALYST_TARGETS":
    case "EARNINGS":
      return 6 * 60 * 60 * 1_000;
  }
}

function requestIdentity(request: ProviderCapabilityRequest): {
  readonly symbol: string;
  readonly signature: unknown;
} {
  switch (request.capability) {
    case "SEARCH":
      return {
        signature: {
          ...request.request,
          query: request.request.query.trim().toLocaleLowerCase("en"),
        },
        symbol: "SEARCH",
      };
    case "QUOTE": {
      const assets = [...request.assets].sort((left, right) =>
        left.providerSymbol.localeCompare(right.providerSymbol, "en"),
      );
      return {
        signature: { assets },
        symbol: assets.length === 1 ? assets[0]!.providerSymbol : "BATCH",
      };
    }
    case "CHART":
    case "DIVIDENDS":
      return { signature: request.request, symbol: request.request.providerSymbol };
    case "FUNDAMENTALS":
    case "ANALYST_TARGETS":
    case "EARNINGS":
      return { signature: request.asset, symbol: request.asset.providerSymbol };
    case "NEWS":
      return {
        signature: { asset: request.asset, limit: request.limit },
        symbol: request.asset.providerSymbol,
      };
    case "FX":
      return { signature: request.pair, symbol: request.pair.providerSymbol };
  }
}

function serialize(capability: MarketDataCapability, data: unknown): unknown {
  return capability === "QUOTE" && data instanceof Map
    ? [...data.entries()]
    : structuredClone(data);
}

function deserialize(capability: MarketDataCapability, payload: unknown): unknown {
  if (capability !== "QUOTE") {
    return structuredClone(payload);
  }
  if (!Array.isArray(payload)) {
    throw new TypeError("Cached quote payload is invalid");
  }
  return new Map(payload as [string, ProviderItemResult<NormalizedQuote>][]);
}

function providerName(value: unknown): ProviderName | null {
  return value === "YAHOO" || value === "IBKR" || value === "FIXTURE" ? value : null;
}

function providerFallback(value: unknown): ProviderFallback | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const attemptedProvider = providerName(record.attemptedProvider);
  return attemptedProvider !== null && typeof record.reasonCode === "string"
    ? { attemptedProvider, reasonCode: record.reasonCode.slice(0, 100) }
    : null;
}

function dataSource(data: unknown): {
  readonly provider: ProviderName | null;
  readonly label: string;
  readonly timestamp: string | null;
  readonly session: MarketSession;
  readonly fallback: ProviderFallback | null;
} {
  let candidate = data;
  if (data instanceof Map) {
    const firstSuccess = [...data.values()].find(
      (result): result is { readonly ok: true; readonly value: NormalizedQuote } =>
        typeof result === "object" && result !== null && "ok" in result && result.ok === true,
    );
    candidate = firstSuccess?.value;
  } else if (Array.isArray(data)) {
    candidate = data[0];
  }
  const record =
    candidate !== null && typeof candidate === "object"
      ? (candidate as Record<string, unknown>)
      : {};
  return {
    provider: providerName(record.provider),
    label: typeof record.sourceLabel === "string" ? record.sourceLabel : "Provider data",
    session: typeof record.session === "string" ? (record.session as MarketSession) : "UNKNOWN",
    timestamp: typeof record.sourceTimestamp === "string" ? record.sourceTimestamp : null,
    fallback: providerFallback(record.fallback),
  };
}

function assertProviderIntegrity(
  capability: MarketDataCapability,
  data: unknown,
  expectedProvider: ProviderName,
): void {
  const actualProviders: ProviderName[] = [];
  if (capability === "QUOTE" && data instanceof Map) {
    for (const item of data.values()) {
      if (item !== null && typeof item === "object" && "ok" in item) {
        const result = item as ProviderItemResult<NormalizedQuote>;
        actualProviders.push(result.ok ? result.value.provider : result.failure.provider);
      }
    }
  } else if (Array.isArray(data)) {
    for (const item of data) {
      if (item !== null && typeof item === "object") {
        const actual = providerName((item as Record<string, unknown>).provider);
        if (actual !== null) actualProviders.push(actual);
      }
    }
  } else if (data !== null && typeof data === "object") {
    const actual = providerName((data as Record<string, unknown>).provider);
    if (actual !== null) actualProviders.push(actual);
  }
  if (actualProviders.some((actual) => actual !== expectedProvider)) {
    throw new TypeError("Market-data provider returned data with inconsistent provenance.");
  }
}

function quoteFailure(
  data: unknown,
  provider: ProviderName,
  attemptedAt: string,
): ProviderFailure | null {
  if (!(data instanceof Map)) return null;
  const results = [...data.values()] as ProviderItemResult<NormalizedQuote>[];
  if (results.some((result) => result.ok)) return null;
  const failure = results.find((result) => !result.ok);
  return failure !== undefined && !failure.ok
    ? failure.failure
    : {
        code: "NO_DATA",
        occurredAt: attemptedAt,
        provider,
        retryable: false,
        retryAfterSeconds: null,
        safeMessage: "The market-data provider returned no quote.",
      };
}

function millisecondsToInstant(value: number | null): string | null {
  return value === null ? null : new Date(value).toISOString();
}

function metadata(
  record: MarketCacheRecord | null,
  data: unknown,
  state: CacheMetadata["state"],
  nowMs: number,
  revalidating = false,
): CacheMetadata {
  const source = dataSource(data);
  const sourceAtMs =
    record?.sourceAtMs ?? (source.timestamp === null ? null : Date.parse(source.timestamp));
  return {
    ageSeconds:
      sourceAtMs === null || !Number.isFinite(sourceAtMs)
        ? null
        : Math.max(0, Math.floor((nowMs - sourceAtMs) / 1_000)),
    freshUntil: millisecondsToInstant(record?.freshUntilMs ?? null),
    lastFailure: record?.lastFailure ?? null,
    lastSuccessfulAt: millisecondsToInstant(record?.lastSuccessAtMs ?? null),
    provider: source.provider ?? record?.key.provider ?? "YAHOO",
    retrievedAt: millisecondsToInstant(record?.fetchedAtMs ?? null),
    revalidating,
    session: source.session,
    sourceLabel: source.label,
    sourceTimestamp: source.timestamp,
    staleSince: millisecondsToInstant(record?.staleSinceMs ?? null),
    state,
    fallback: source.fallback,
  };
}

function unknownFailure(
  error: unknown,
  provider: MarketDataProvider,
  attemptedAt: string,
  callerSignal?: AbortSignal,
): ProviderFailure {
  if (error instanceof MarketDataProviderError) {
    return error.failure;
  }
  const name = error instanceof Error ? error.name : "";
  const callerCancelled = callerSignal?.aborted === true;
  const timeout = name === "TimeoutError" || name === "AbortError";
  return {
    code: callerCancelled ? "CANCELLED" : timeout ? "TIMEOUT" : "UNKNOWN",
    occurredAt: attemptedAt,
    provider: provider.name,
    retryable: !callerCancelled && timeout,
    retryAfterSeconds: null,
    safeMessage: callerCancelled
      ? "The market-data request was cancelled."
      : timeout
        ? "The market-data provider timed out."
        : "The market-data provider failed unexpectedly.",
  };
}

export class MarketDataService implements MarketDataExecutor {
  private readonly provider: MarketDataProvider;
  private readonly cache: MarketCacheRepository;
  private readonly clock: Clock;
  private readonly ids: IdGenerator;
  private readonly schemaVersion: number;
  private readonly timeoutMs: number;
  private readonly sleep: (milliseconds: number) => Promise<void>;
  private readonly random: () => number;

  public constructor(dependencies: MarketDataServiceDependencies) {
    this.provider = dependencies.provider;
    this.cache = dependencies.cache;
    this.clock = dependencies.clock ?? systemClock;
    this.ids = dependencies.ids ?? uuidGenerator;
    this.schemaVersion = dependencies.normalizerSchemaVersion ?? 1;
    this.timeoutMs = dependencies.timeoutMs ?? 8_000;
    this.sleep =
      dependencies.sleep ??
      ((milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)));
    this.random = dependencies.random ?? Math.random;
  }

  private key(request: ProviderCapabilityRequest): MarketDataCacheKey {
    const identity = requestIdentity(request);
    return createMarketDataCacheKey({
      canonicalSymbol: identity.symbol,
      kind: request.capability,
      provider: this.provider.name,
      request: identity.signature,
      schemaVersion: this.schemaVersion,
    });
  }

  private async loadProvider(
    request: ProviderCapabilityRequest,
    options: MarketDataReadOptions,
  ): Promise<ProviderCapabilityResponse> {
    let lastFailure: ProviderFailure | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const attemptedAt = this.clock.now().toISOString();
      const timeoutSignal = AbortSignal.timeout(this.timeoutMs);
      const signal =
        options.signal === undefined
          ? timeoutSignal
          : AbortSignal.any([options.signal, timeoutSignal]);
      try {
        return await dispatchProviderRequest(this.provider, request, {
          attemptedAt,
          locale: options.locale ?? "en-SG",
          requestId: this.ids.next(),
          signal,
        });
      } catch (error) {
        lastFailure = unknownFailure(error, this.provider, attemptedAt, options.signal);
        if (!lastFailure.retryable || attempt === 1) {
          break;
        }
        const minimumDelay = (lastFailure.retryAfterSeconds ?? 0) * 1_000;
        const jitter = Math.floor(this.random() * 250);
        await this.sleep(Math.max(minimumDelay, jitter));
      }
    }
    throw new MarketDataProviderError(lastFailure!);
  }

  private async refresh<C extends MarketDataCapability>(
    request: ProviderRequestFor<C>,
    key: MarketDataCacheKey,
    previous: MarketCacheRecord | null,
    options: MarketDataReadOptions,
  ): Promise<CachedResult<ProviderDataFor<C>>> {
    const nowMs = this.clock.nowMs();
    try {
      const response = await this.loadProvider(request, options);
      const data = response.data as ProviderDataFor<C>;
      assertProviderIntegrity(request.capability, data, this.provider.name);
      if (request.capability === "QUOTE") {
        const failure = quoteFailure(data, this.provider.name, this.clock.now().toISOString());
        if (failure !== null) throw new MarketDataProviderError(failure);
      }
      const source = dataSource(data);
      const ttlMs = options.ttlMs ?? defaultTtl(request.capability);
      if (!Number.isSafeInteger(ttlMs) || ttlMs < 0) {
        throw new RangeError("Market-data TTL must be a non-negative safe integer");
      }
      const record = await this.cache.putSuccess({
        assetId: options.assetId,
        fetchedAtMs: nowMs,
        freshUntilMs: nowMs + ttlMs,
        key,
        payload: serialize(request.capability, data),
        sourceAtMs: source.timestamp === null ? null : Date.parse(source.timestamp),
      });
      return { cache: metadata(record, data, "FRESH", nowMs), data };
    } catch (error) {
      const attemptedAt = this.clock.now().toISOString();
      const failure = unknownFailure(error, this.provider, attemptedAt, options.signal);
      const failureIndex = Math.min(previous?.failureCount ?? 0, FAILURE_BACKOFF_MS.length - 1);
      const failedRecord = await this.cache.putFailure({
        attemptedAtMs: nowMs,
        failure,
        key,
        nextRetryAtMs: nowMs + FAILURE_BACKOFF_MS[failureIndex]!,
      });
      if (
        previous?.payload !== null &&
        previous?.payload !== undefined &&
        options.allowStale !== false
      ) {
        try {
          const stale = deserialize(request.capability, previous.payload) as ProviderDataFor<C>;
          assertProviderIntegrity(request.capability, stale, this.provider.name);
          return { cache: metadata(failedRecord, stale, "STALE", nowMs), data: stale };
        } catch {
          await this.cache.delete(key);
        }
      }
      return { cache: metadata(failedRecord, null, "UNAVAILABLE", nowMs), data: null };
    }
  }

  public async execute<C extends MarketDataCapability>(
    request: ProviderRequestFor<C>,
    options: MarketDataReadOptions = {},
  ): Promise<CachedResult<ProviderDataFor<C>>> {
    if (
      options.ttlMs !== undefined &&
      (!Number.isSafeInteger(options.ttlMs) || options.ttlMs < 0)
    ) {
      throw new RangeError("Market-data TTL must be a non-negative safe integer");
    }
    const key = this.key(request);
    const nowMs = this.clock.nowMs();
    let cached = await this.cache.get(key);
    let data: ProviderDataFor<C> | null = null;
    if (cached?.payload !== null && cached?.payload !== undefined) {
      try {
        data = deserialize(request.capability, cached.payload) as ProviderDataFor<C>;
        assertProviderIntegrity(request.capability, data, this.provider.name);
      } catch {
        await this.cache.delete(key);
        cached = null;
        data = null;
      }
    }

    if (
      data !== null &&
      options.forceRevalidate !== true &&
      cached?.freshUntilMs !== null &&
      cached?.freshUntilMs !== undefined &&
      cached.freshUntilMs >= nowMs
    ) {
      return { cache: metadata(cached, data, "CACHED", nowMs), data };
    }
    if (
      cached?.nextRetryAtMs !== null &&
      cached?.nextRetryAtMs !== undefined &&
      cached.nextRetryAtMs > nowMs
    ) {
      return data !== null && options.allowStale !== false
        ? { cache: metadata(cached, data, "STALE", nowMs), data }
        : { cache: metadata(cached, null, "UNAVAILABLE", nowMs), data: null };
    }

    const existing = inFlight.get(key.cacheKey);
    if (existing) {
      return existing as Promise<CachedResult<ProviderDataFor<C>>>;
    }
    const refresh = this.refresh(request, key, cached, options);
    inFlight.set(key.cacheKey, refresh as Promise<CachedResult<unknown>>);
    try {
      return await refresh;
    } finally {
      if (inFlight.get(key.cacheKey) === refresh) {
        inFlight.delete(key.cacheKey);
      }
    }
  }
}
