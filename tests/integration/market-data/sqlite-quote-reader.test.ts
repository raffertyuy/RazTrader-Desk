import { afterEach, describe, expect, it } from "vitest";

import { createMarketDataCacheKey } from "@/application/ports/cache";
import type { AssetRecordLike } from "@/application/services/user-domain-dtos";
import type { ProviderFailure } from "@/domain/market-data/types";
import { MarketCacheRepository } from "@/infrastructure/cache/market-cache-repository";
import { SqliteQuoteReader } from "@/infrastructure/market-data/sqlite-quote-reader";
import { recordedFixtureDataset } from "../../fixtures/market-data/recorded-market-data";
import { createTestDatabase, type TestDatabase } from "../db/test-database";

const NOW = Date.parse("2026-07-14T00:01:00.000Z");
const asset = {
  id: "11111111-1111-4111-8111-111111111111",
  displaySymbol: "AAPL",
  providerSymbol: "AAPL",
  name: "Apple Inc.",
  assetType: "US_STOCK",
  exchangeCode: "NMS",
  exchangeName: "NasdaqGS",
  exchangeTimezone: "America/New_York",
  nativeCurrency: "USD",
  provider: "FIXTURE",
  enrichmentStatus: "RESOLVED",
  createdAt: "2026-07-14T00:00:00.000Z",
  updatedAt: "2026-07-14T00:00:00.000Z",
} satisfies AssetRecordLike;

function quoteKey(symbol = asset.providerSymbol) {
  return createMarketDataCacheKey({
    provider: "FIXTURE",
    kind: "QUOTE",
    canonicalSymbol: symbol,
    request: { symbols: [symbol] },
    schemaVersion: 1,
  });
}

describe("SQLite quote reader", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  it("returns an explicit unavailable section when no matching cache payload exists", async () => {
    database = createTestDatabase();
    const cache = new MarketCacheRepository(database.client);
    await cache.putSuccess({
      key: quoteKey("OTHER"),
      payload: { malformed: true },
      sourceAtMs: NOW - 1_000,
      fetchedAtMs: NOW - 1_000,
      freshUntilMs: NOW + 60_000,
    });

    expect(new SqliteQuoteReader(database.client, () => NOW).getQuote(asset)).toEqual({
      data: null,
      cache: {
        provider: "FIXTURE",
        sourceLabel: "Synthetic fixture data (test only)",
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
      },
    });
  });

  it("maps a normalized cached quote and its provenance without exposing storage fields", async () => {
    database = createTestDatabase();
    const cache = new MarketCacheRepository(database.client);
    const quote = recordedFixtureDataset.quotes.AAPL;
    await cache.putSuccess({
      key: quoteKey(),
      payload: [["AAPL", { ok: true, value: quote }]],
      sourceAtMs: NOW - 60_000,
      fetchedAtMs: NOW - 30_000,
      freshUntilMs: NOW + 30_000,
    });

    const result = new SqliteQuoteReader(database.client, () => NOW).getQuote(asset);

    expect(result).toMatchObject({
      data: {
        regularMarketPrice: "200",
        regularMarketPreviousClose: "198",
        currency: "USD",
      },
      cache: {
        provider: "FIXTURE",
        sourceLabel: "FIXTURE — TEST DATA",
        sourceTimestamp: "2026-07-14T00:00:00.000Z",
        retrievedAt: "2026-07-14T00:00:30.000Z",
        lastSuccessfulAt: "2026-07-14T00:00:30.000Z",
        freshUntil: "2026-07-14T00:01:30.000Z",
        staleSince: null,
        state: "CACHED",
        session: "REGULAR",
        ageSeconds: 60,
        revalidating: false,
        lastError: null,
      },
    });
    expect(JSON.stringify(result)).not.toContain("payload_json");
  });

  it("preserves a stale successful quote and reports the last retryable refresh failure", async () => {
    database = createTestDatabase();
    const cache = new MarketCacheRepository(database.client);
    await cache.putSuccess({
      key: quoteKey(),
      payload: [["AAPL", { ok: true, value: recordedFixtureDataset.quotes.AAPL }]],
      sourceAtMs: NOW - 120_000,
      fetchedAtMs: NOW - 90_000,
      freshUntilMs: NOW - 60_000,
    });
    await cache.putFailure({
      key: quoteKey(),
      attemptedAtMs: NOW - 10_000,
      nextRetryAtMs: NOW + 10_000,
      failure: {
        provider: "FIXTURE",
        code: "NETWORK",
        retryable: true,
        retryAfterSeconds: null,
        safeMessage: "Fixture provider is temporarily unavailable.",
        occurredAt: "2026-07-14T00:00:50.000Z",
      },
    });

    expect(new SqliteQuoteReader(database.client, () => NOW).getQuote(asset)).toMatchObject({
      data: { regularMarketPrice: "200" },
      cache: {
        state: "STALE",
        staleSince: "2026-07-14T00:00:50.000Z",
        lastError: {
          code: "NETWORK",
          message: "Fixture provider is temporarily unavailable.",
          retryable: false,
          occurredAt: "2026-07-14T00:00:50.000Z",
        },
      },
    });
  });

  it("maps cached per-symbol failures to a safe unavailable result and normalizes private codes", async () => {
    database = createTestDatabase();
    const failure: ProviderFailure = {
      provider: "FIXTURE",
      code: "CANCELLED",
      retryable: false,
      retryAfterSeconds: null,
      safeMessage: "The quote request was cancelled.",
      occurredAt: "2026-07-14T00:00:45.000Z",
    };
    await new MarketCacheRepository(database.client).putSuccess({
      key: quoteKey(),
      payload: [["AAPL", { ok: false, failure }]],
      sourceAtMs: null,
      fetchedAtMs: NOW - 15_000,
      freshUntilMs: NOW + 15_000,
    });

    expect(new SqliteQuoteReader(database.client, () => NOW).getQuote(asset)).toMatchObject({
      data: null,
      cache: {
        state: "UNAVAILABLE",
        session: "UNKNOWN",
        ageSeconds: null,
        lastError: {
          code: "UNKNOWN",
          message: "The quote request was cancelled.",
          retryable: false,
          occurredAt: "2026-07-14T00:00:45.000Z",
        },
      },
    });
  });
});
