import { createHash } from "node:crypto";

import type { MarketDataKind, ProviderFailure, ProviderName } from "@/domain/market-data/types";

export interface MarketDataCacheKey {
  readonly cacheKey: string;
  readonly provider: ProviderName;
  readonly kind: MarketDataKind;
  readonly canonicalSymbol: string;
  readonly requestSignature: string;
  readonly schemaVersion: number;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, entry]) => entry !== undefined)
        .sort(([left], [right]) => left.localeCompare(right, "en"))
        .map(([key, entry]) => [key, canonicalize(entry)]),
    );
  }
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  throw new TypeError("Cache signatures accept only JSON-compatible values");
}

export function canonicalRequestSignature(request: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(canonicalize(request)))
    .digest("hex");
}

export function createMarketDataCacheKey(input: {
  readonly provider: ProviderName;
  readonly kind: MarketDataKind;
  readonly canonicalSymbol: string;
  readonly request: unknown;
  readonly schemaVersion: number;
}): MarketDataCacheKey {
  if (!Number.isSafeInteger(input.schemaVersion) || input.schemaVersion <= 0) {
    throw new RangeError("Cache schema version must be a positive safe integer");
  }
  const canonicalSymbol = input.canonicalSymbol.trim().toUpperCase();
  if (canonicalSymbol.length === 0 || canonicalSymbol.length > 32) {
    throw new TypeError("Cache canonical symbol must contain 1 to 32 characters");
  }
  const requestSignature = canonicalRequestSignature(input.request);
  const tuple = [
    input.provider,
    input.kind,
    canonicalSymbol,
    requestSignature,
    String(input.schemaVersion),
  ].join("\u001f");
  return {
    cacheKey: createHash("sha256").update(tuple).digest("hex"),
    canonicalSymbol,
    kind: input.kind,
    provider: input.provider,
    requestSignature,
    schemaVersion: input.schemaVersion,
  };
}

export interface MarketCacheRecord {
  readonly key: MarketDataCacheKey;
  readonly assetId: string | null;
  readonly payload: unknown | null;
  readonly sourceAtMs: number | null;
  readonly fetchedAtMs: number | null;
  readonly lastSuccessAtMs: number | null;
  readonly freshUntilMs: number | null;
  readonly lastAttemptAtMs: number | null;
  readonly staleSinceMs: number | null;
  readonly failureCount: number;
  readonly nextRetryAtMs: number | null;
  readonly lastFailure: ProviderFailure | null;
  readonly updatedAtMs: number;
}

export interface MarketCacheSuccessWrite {
  readonly key: MarketDataCacheKey;
  readonly assetId?: string | null;
  readonly payload: unknown;
  readonly sourceAtMs?: number | null;
  readonly fetchedAtMs: number;
  readonly freshUntilMs: number;
}

export interface MarketCacheFailureWrite {
  readonly key: MarketDataCacheKey;
  readonly attemptedAtMs: number;
  readonly failure: ProviderFailure;
  readonly nextRetryAtMs: number;
}

export interface MarketCacheRepository {
  get(key: MarketDataCacheKey): Promise<MarketCacheRecord | null>;
  putSuccess(write: MarketCacheSuccessWrite): Promise<MarketCacheRecord>;
  putFailure(write: MarketCacheFailureWrite): Promise<MarketCacheRecord>;
  delete(key: MarketDataCacheKey): Promise<void>;
  prune(beforeMs: number): Promise<number>;
}
