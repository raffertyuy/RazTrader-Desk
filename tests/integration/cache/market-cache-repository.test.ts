import { afterEach, describe, expect, it } from "vitest";

import { createMarketDataCacheKey } from "../../../src/application/ports/cache";
import { MarketCacheRepository } from "../../../src/infrastructure/cache/market-cache-repository";
import { AssetRepository } from "../../../src/infrastructure/repositories/asset-repository";
import { createTestDatabase, type TestDatabase } from "../db/test-database";

describe("market cache repository", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  it("persists normalized success payloads across repository instances", async () => {
    database = createTestDatabase();
    const assetId = "11111111-1111-4111-8111-111111111111";
    new AssetRepository(database.client).upsertCanonical({
      id: assetId,
      displaySymbol: "MSFT",
      providerSymbol: "MSFT",
      name: "Microsoft",
      assetType: "US_STOCK",
      exchangeCode: "NMS",
      exchangeName: "NasdaqGS",
      exchangeTimezone: "America/New_York",
      nativeCurrency: "USD",
      provider: "YAHOO",
      providerId: null,
      metadataSource: "PROVIDER",
      enrichmentStatus: "RESOLVED",
      enrichmentErrorCode: null,
      createdAt: "2024-01-01T00:00:00.000Z",
      updatedAt: "2024-01-01T00:00:00.000Z",
    });
    const key = createMarketDataCacheKey({
      provider: "YAHOO",
      kind: "QUOTE",
      canonicalSymbol: "msft",
      request: { fields: ["price", "currency"] },
      schemaVersion: 1,
    });
    const first = new MarketCacheRepository(database.client);

    const saved = await first.putSuccess({
      key,
      assetId,
      payload: { currency: "USD", regularMarketPrice: "420.00" },
      sourceAtMs: 1_700_000_000_000,
      fetchedAtMs: 1_700_000_001_000,
      freshUntilMs: 1_700_000_061_000,
    });
    const reopenedRepository = new MarketCacheRepository(database.client);

    expect(saved.key.cacheKey).toMatch(/^[a-f0-9]{64}$/);
    expect(await reopenedRepository.get(key)).toEqual(saved);
    expect(saved).toMatchObject({
      assetId,
      payload: { currency: "USD", regularMarketPrice: "420.00" },
      failureCount: 0,
      lastFailure: null,
    });
  });

  it("preserves the last successful payload and timestamps across failures, then clears failure metadata on success", async () => {
    database = createTestDatabase();
    const repository = new MarketCacheRepository(database.client);
    const key = createMarketDataCacheKey({
      provider: "YAHOO",
      kind: "QUOTE",
      canonicalSymbol: "MSFT",
      request: {},
      schemaVersion: 1,
    });
    const initial = await repository.putSuccess({
      key,
      payload: { regularMarketPrice: "400" },
      sourceAtMs: 1_000,
      fetchedAtMs: 2_000,
      freshUntilMs: 3_000,
    });
    const failed = await repository.putFailure({
      key,
      attemptedAtMs: 4_000,
      failure: {
        provider: "YAHOO",
        code: "NETWORK",
        retryable: true,
        retryAfterSeconds: 5,
        safeMessage: "Provider temporarily unavailable",
        occurredAt: "1970-01-01T00:00:04.000Z",
      },
      nextRetryAtMs: 9_000,
    });

    expect(failed).toMatchObject({
      payload: initial.payload,
      sourceAtMs: initial.sourceAtMs,
      fetchedAtMs: initial.fetchedAtMs,
      lastSuccessAtMs: initial.lastSuccessAtMs,
      freshUntilMs: initial.freshUntilMs,
      failureCount: 1,
      staleSinceMs: 4_000,
      nextRetryAtMs: 9_000,
      lastFailure: {
        provider: "YAHOO",
        code: "NETWORK",
        retryable: true,
        retryAfterSeconds: null,
        safeMessage: "Provider temporarily unavailable",
        occurredAt: "1970-01-01T00:00:04.000Z",
      },
    });

    const recovered = await repository.putSuccess({
      key,
      payload: { regularMarketPrice: "405" },
      sourceAtMs: 10_000,
      fetchedAtMs: 10_000,
      freshUntilMs: 70_000,
    });
    expect(recovered).toMatchObject({
      payload: { regularMarketPrice: "405" },
      failureCount: 0,
      staleSinceMs: null,
      nextRetryAtMs: null,
      lastFailure: null,
    });

    expect(await repository.prune(10_001)).toBe(1);
    expect(await repository.get(key)).toBeNull();
  });
});
