import { afterEach, describe, expect, it } from "vitest";

import { createMarketDataCacheKey } from "@/application/ports/cache";
import type { AssetRecordLike } from "@/application/services/user-domain-dtos";
import type { ProviderFailure } from "@/domain/market-data/types";
import { MarketCacheRepository } from "@/infrastructure/cache/market-cache-repository";
import { SqliteQuoteReader } from "@/infrastructure/market-data/sqlite-quote-reader";
import { AssetRepository } from "@/infrastructure/repositories/asset-repository";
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

function ibkrQuoteKey(symbol = asset.providerSymbol) {
  return createMarketDataCacheKey({
    provider: "IBKR",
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
        fallback: null,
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

  it("reads the newest provider-specific quote linked to a canonical Yahoo asset", async () => {
    database = createTestDatabase();
    new AssetRepository(database.client).upsertCanonical({
      ...asset,
      providerId: null,
      metadataSource: "PROVIDER",
      enrichmentErrorCode: null,
    });
    const cache = new MarketCacheRepository(database.client);
    const quote = {
      ...recordedFixtureDataset.quotes.AAPL,
      provider: "IBKR" as const,
      sourceLabel: "Interactive Brokers — real-time",
    };
    await cache.putSuccess({
      assetId: asset.id,
      key: ibkrQuoteKey(),
      payload: [["AAPL", { ok: true, value: quote }]],
      sourceAtMs: NOW - 20_000,
      fetchedAtMs: NOW - 10_000,
      freshUntilMs: NOW + 50_000,
    });

    expect(new SqliteQuoteReader(database.client, () => NOW).getQuote(asset)).toMatchObject({
      data: { regularMarketPrice: "200" },
      cache: {
        provider: "IBKR",
        sourceLabel: "Interactive Brokers — real-time",
        state: "CACHED",
      },
    });
  });

  it("prefers a healthy IBKR quote over a newer Yahoo quote in hybrid mode", async () => {
    database = createTestDatabase();
    const yahooAsset = { ...asset, provider: "YAHOO" as const };
    new AssetRepository(database.client).upsertCanonical({
      ...yahooAsset,
      providerId: null,
      metadataSource: "PROVIDER",
      enrichmentErrorCode: null,
    });
    const cache = new MarketCacheRepository(database.client);
    await cache.putSuccess({
      assetId: yahooAsset.id,
      key: ibkrQuoteKey(),
      payload: [
        [
          "AAPL",
          {
            ok: true,
            value: {
              ...recordedFixtureDataset.quotes.AAPL,
              provider: "IBKR",
              regularMarketPrice: "201",
              sourceLabel: "Interactive Brokers — real-time",
            },
          },
        ],
      ],
      sourceAtMs: NOW - 30_000,
      fetchedAtMs: NOW - 25_000,
      freshUntilMs: NOW + 35_000,
    });
    await cache.putSuccess({
      assetId: yahooAsset.id,
      key: createMarketDataCacheKey({
        provider: "YAHOO",
        kind: "QUOTE",
        canonicalSymbol: "AAPL",
        request: { symbols: ["AAPL"] },
        schemaVersion: 1,
      }),
      payload: [
        [
          "AAPL",
          {
            ok: true,
            value: {
              ...recordedFixtureDataset.quotes.AAPL,
              provider: "YAHOO",
              regularMarketPrice: "202",
              sourceLabel: "Yahoo Finance",
            },
          },
        ],
      ],
      sourceAtMs: NOW - 10_000,
      fetchedAtMs: NOW - 5_000,
      freshUntilMs: NOW + 55_000,
    });

    expect(
      new SqliteQuoteReader(database.client, () => NOW, "hybrid").getQuote(yahooAsset),
    ).toMatchObject({
      data: { regularMarketPrice: "201" },
      cache: {
        provider: "IBKR",
        sourceLabel: "Interactive Brokers — real-time",
        fallback: null,
      },
    });
  });

  it("discloses an IBKR failure when hybrid mode selects a Yahoo fallback", async () => {
    database = createTestDatabase();
    const yahooAsset = { ...asset, provider: "YAHOO" as const };
    new AssetRepository(database.client).upsertCanonical({
      ...yahooAsset,
      providerId: null,
      metadataSource: "PROVIDER",
      enrichmentErrorCode: null,
    });
    const cache = new MarketCacheRepository(database.client);
    await cache.putFailure({
      key: ibkrQuoteKey(),
      attemptedAtMs: NOW - 20_000,
      nextRetryAtMs: NOW + 40_000,
      failure: {
        provider: "IBKR",
        code: "ENTITLEMENT_REQUIRED",
        retryable: false,
        retryAfterSeconds: null,
        safeMessage: "IBKR entitlement is unavailable.",
        occurredAt: "2026-07-14T00:00:40.000Z",
      },
    });
    const yahooQuote = {
      ...recordedFixtureDataset.quotes.AAPL,
      provider: "YAHOO" as const,
      sourceLabel: "Yahoo Finance",
    };
    const yahooKey = createMarketDataCacheKey({
      provider: "YAHOO",
      kind: "QUOTE",
      canonicalSymbol: "AAPL",
      request: { symbols: ["AAPL"] },
      schemaVersion: 1,
    });
    await cache.putSuccess({
      assetId: yahooAsset.id,
      key: yahooKey,
      payload: [["AAPL", { ok: true, value: yahooQuote }]],
      sourceAtMs: NOW - 10_000,
      fetchedAtMs: NOW - 5_000,
      freshUntilMs: NOW + 55_000,
    });

    expect(
      new SqliteQuoteReader(database.client, () => NOW, "hybrid").getQuote(yahooAsset),
    ).toMatchObject({
      data: { regularMarketPrice: "200" },
      cache: {
        provider: "YAHOO",
        fallback: {
          attemptedProvider: "IBKR",
          reasonCode: "IBKR_ENTITLEMENT_REQUIRED",
        },
      },
    });
  });

  it("preserves a persisted privacy block as nonretryable and labels Yahoo fallback truthfully", async () => {
    database = createTestDatabase();
    const yahooAsset = { ...asset, provider: "YAHOO" as const };
    new AssetRepository(database.client).upsertCanonical({
      ...yahooAsset,
      providerId: null,
      metadataSource: "PROVIDER",
      enrichmentErrorCode: null,
    });
    const cache = new MarketCacheRepository(database.client);
    const privacyFailure: ProviderFailure = {
      provider: "IBKR",
      code: "PRIVACY_BLOCKED",
      retryable: false,
      retryAfterSeconds: null,
      safeMessage: "IBKR market data is disabled pending privacy review.",
      occurredAt: "2026-07-14T00:00:40.000Z",
    };
    await cache.putSuccess({
      assetId: yahooAsset.id,
      key: ibkrQuoteKey(),
      payload: [["AAPL", { ok: false, failure: privacyFailure }]],
      sourceAtMs: null,
      fetchedAtMs: NOW - 20_000,
      freshUntilMs: NOW + 40_000,
    });
    await cache.putSuccess({
      assetId: yahooAsset.id,
      key: createMarketDataCacheKey({
        provider: "YAHOO",
        kind: "QUOTE",
        canonicalSymbol: "AAPL",
        request: { symbols: ["AAPL"] },
        schemaVersion: 1,
      }),
      payload: [
        [
          "AAPL",
          {
            ok: true,
            value: {
              ...recordedFixtureDataset.quotes.AAPL,
              provider: "YAHOO",
              sourceLabel: "Yahoo Finance",
            },
          },
        ],
      ],
      sourceAtMs: NOW - 10_000,
      fetchedAtMs: NOW - 5_000,
      freshUntilMs: NOW + 55_000,
    });

    const strict = new SqliteQuoteReader(database.client, () => NOW, "ibkr").getQuote(yahooAsset);
    const hybrid = new SqliteQuoteReader(database.client, () => NOW, "hybrid").getQuote(yahooAsset);

    expect(strict).toMatchObject({
      data: null,
      cache: {
        provider: "IBKR",
        state: "UNAVAILABLE",
        lastError: {
          code: "PRIVACY_BLOCKED",
          retryable: false,
        },
      },
    });
    expect(hybrid).toMatchObject({
      data: { regularMarketPrice: "200" },
      cache: {
        provider: "YAHOO",
        fallback: {
          attemptedProvider: "IBKR",
          reasonCode: "IBKR_PRIVACY_REVIEW_REQUIRED",
        },
      },
    });
  });

  it("correlates a hybrid fallback failure to the same symbol", async () => {
    database = createTestDatabase();
    const yahooAsset = { ...asset, provider: "YAHOO" as const };
    new AssetRepository(database.client).upsertCanonical({
      ...yahooAsset,
      providerId: null,
      metadataSource: "PROVIDER",
      enrichmentErrorCode: null,
    });
    const cache = new MarketCacheRepository(database.client);
    await cache.putFailure({
      key: ibkrQuoteKey("AAPL"),
      attemptedAtMs: NOW - 20_000,
      nextRetryAtMs: NOW + 40_000,
      failure: {
        provider: "IBKR",
        code: "ENTITLEMENT_REQUIRED",
        retryable: false,
        retryAfterSeconds: null,
        safeMessage: "IBKR entitlement is unavailable for AAPL.",
        occurredAt: "2026-07-14T00:00:40.000Z",
      },
    });
    await cache.putFailure({
      key: ibkrQuoteKey("MSFT"),
      attemptedAtMs: NOW - 5_000,
      nextRetryAtMs: NOW + 55_000,
      failure: {
        provider: "IBKR",
        code: "NETWORK",
        retryable: true,
        retryAfterSeconds: null,
        safeMessage: "The gateway could not provide MSFT.",
        occurredAt: "2026-07-14T00:00:55.000Z",
      },
    });
    await cache.putSuccess({
      assetId: yahooAsset.id,
      key: createMarketDataCacheKey({
        provider: "YAHOO",
        kind: "QUOTE",
        canonicalSymbol: "AAPL",
        request: { symbols: ["AAPL"] },
        schemaVersion: 1,
      }),
      payload: [
        [
          "AAPL",
          {
            ok: true,
            value: {
              ...recordedFixtureDataset.quotes.AAPL,
              provider: "YAHOO",
              sourceLabel: "Yahoo Finance",
            },
          },
        ],
      ],
      sourceAtMs: NOW - 10_000,
      fetchedAtMs: NOW - 5_000,
      freshUntilMs: NOW + 55_000,
    });

    const result = new SqliteQuoteReader(database.client, () => NOW, "hybrid").getQuote(yahooAsset);

    expect(result.cache.fallback).toEqual({
      attemptedProvider: "IBKR",
      reasonCode: "IBKR_ENTITLEMENT_REQUIRED",
    });
    expect(JSON.stringify(result)).not.toContain("MSFT");
    expect(JSON.stringify(result)).not.toContain("IBKR_GATEWAY_UNREACHABLE");
  });

  it("does not surface a Yahoo quote in strict IBKR mode", async () => {
    database = createTestDatabase();
    const yahooAsset = { ...asset, provider: "YAHOO" as const };
    const yahooQuote = {
      ...recordedFixtureDataset.quotes.AAPL,
      provider: "YAHOO" as const,
      sourceLabel: "Yahoo Finance",
    };
    await new MarketCacheRepository(database.client).putSuccess({
      key: createMarketDataCacheKey({
        provider: "YAHOO",
        kind: "QUOTE",
        canonicalSymbol: "AAPL",
        request: { symbols: ["AAPL"] },
        schemaVersion: 1,
      }),
      payload: [["AAPL", { ok: true, value: yahooQuote }]],
      sourceAtMs: NOW - 10_000,
      fetchedAtMs: NOW - 5_000,
      freshUntilMs: NOW + 55_000,
    });

    expect(
      new SqliteQuoteReader(database.client, () => NOW, "ibkr").getQuote(yahooAsset),
    ).toMatchObject({
      data: null,
      cache: {
        provider: "IBKR",
        sourceLabel: "Interactive Brokers",
        state: "UNAVAILABLE",
      },
    });
  });

  it("rejects a Yahoo payload stored under an IBKR cache row in strict mode", async () => {
    database = createTestDatabase();
    const yahooAsset = { ...asset, provider: "YAHOO" as const };
    await new MarketCacheRepository(database.client).putSuccess({
      key: ibkrQuoteKey(),
      payload: [
        [
          "AAPL",
          {
            ok: true,
            value: {
              ...recordedFixtureDataset.quotes.AAPL,
              provider: "YAHOO",
              sourceLabel: "Yahoo Finance",
            },
          },
        ],
      ],
      sourceAtMs: NOW - 10_000,
      fetchedAtMs: NOW - 5_000,
      freshUntilMs: NOW + 55_000,
    });

    expect(
      new SqliteQuoteReader(database.client, () => NOW, "ibkr").getQuote(yahooAsset),
    ).toMatchObject({
      data: null,
      cache: {
        provider: "IBKR",
        sourceLabel: "Interactive Brokers",
        state: "UNAVAILABLE",
        lastError: null,
      },
    });
  });

  it("preserves a correlated payload-null IBKR failure in strict mode", async () => {
    database = createTestDatabase();
    const yahooAsset = { ...asset, provider: "YAHOO" as const };
    await new MarketCacheRepository(database.client).putFailure({
      key: ibkrQuoteKey(),
      attemptedAtMs: NOW - 10_000,
      nextRetryAtMs: NOW + 50_000,
      failure: {
        provider: "IBKR",
        code: "NETWORK",
        retryable: true,
        retryAfterSeconds: null,
        safeMessage: "The local IBKR gateway is unavailable.",
        occurredAt: "2026-07-14T00:00:50.000Z",
      },
    });

    expect(
      new SqliteQuoteReader(database.client, () => NOW, "ibkr").getQuote(yahooAsset),
    ).toMatchObject({
      data: null,
      cache: {
        provider: "IBKR",
        sourceLabel: "Interactive Brokers",
        state: "UNAVAILABLE",
        lastError: {
          code: "NETWORK",
          message: "The local IBKR gateway is unavailable.",
          occurredAt: "2026-07-14T00:00:50.000Z",
          retryable: true,
        },
      },
    });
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
          retryable: true,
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
