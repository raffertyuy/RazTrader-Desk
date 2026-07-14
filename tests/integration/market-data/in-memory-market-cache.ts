import type {
  MarketCacheFailureWrite,
  MarketCacheRecord,
  MarketCacheRepository,
  MarketCacheSuccessWrite,
  MarketDataCacheKey,
} from "@/application/ports/cache";

export class InMemoryMarketCacheRepository implements MarketCacheRepository {
  public readonly records = new Map<string, MarketCacheRecord>();

  public async get(key: MarketDataCacheKey): Promise<MarketCacheRecord | null> {
    return structuredClone(this.records.get(key.cacheKey) ?? null);
  }

  public async putSuccess(write: MarketCacheSuccessWrite): Promise<MarketCacheRecord> {
    const previous = this.records.get(write.key.cacheKey);
    const record: MarketCacheRecord = {
      assetId: write.assetId ?? previous?.assetId ?? null,
      failureCount: 0,
      fetchedAtMs: write.fetchedAtMs,
      freshUntilMs: write.freshUntilMs,
      key: write.key,
      lastAttemptAtMs: write.fetchedAtMs,
      lastFailure: null,
      lastSuccessAtMs: write.fetchedAtMs,
      nextRetryAtMs: null,
      payload: structuredClone(write.payload),
      sourceAtMs: write.sourceAtMs ?? null,
      staleSinceMs: null,
      updatedAtMs: write.fetchedAtMs,
    };
    this.records.set(write.key.cacheKey, record);
    return structuredClone(record);
  }

  public async putFailure(write: MarketCacheFailureWrite): Promise<MarketCacheRecord> {
    const previous = this.records.get(write.key.cacheKey);
    const record: MarketCacheRecord = {
      assetId: previous?.assetId ?? null,
      failureCount: (previous?.failureCount ?? 0) + 1,
      fetchedAtMs: previous?.fetchedAtMs ?? null,
      freshUntilMs: previous?.freshUntilMs ?? null,
      key: write.key,
      lastAttemptAtMs: write.attemptedAtMs,
      lastFailure: write.failure,
      lastSuccessAtMs: previous?.lastSuccessAtMs ?? null,
      nextRetryAtMs: write.nextRetryAtMs,
      payload: previous?.payload ?? null,
      sourceAtMs: previous?.sourceAtMs ?? null,
      staleSinceMs: previous?.staleSinceMs ?? write.attemptedAtMs,
      updatedAtMs: write.attemptedAtMs,
    };
    this.records.set(write.key.cacheKey, record);
    return structuredClone(record);
  }

  public async delete(key: MarketDataCacheKey): Promise<void> {
    this.records.delete(key.cacheKey);
  }

  public async prune(beforeMs: number): Promise<number> {
    void beforeMs;
    return 0;
  }
}
