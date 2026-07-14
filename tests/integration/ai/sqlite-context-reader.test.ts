import { afterEach, describe, expect, it } from "vitest";

import { createMarketDataCacheKey } from "@/application/ports/cache";
import type { Clock } from "@/application/ports/system";
import { AiContextService } from "@/application/services/ai-context-service";
import { personalTargetInputSchema } from "@/domain/planning/personal-target";
import { MarketCacheRepository } from "@/infrastructure/cache/market-cache-repository";
import { SqliteAiContextReader } from "@/infrastructure/ai/sqlite-ai-context-reader";
import { SqliteQuoteReader } from "@/infrastructure/market-data/sqlite-quote-reader";
import { AssetRepository } from "@/infrastructure/repositories/asset-repository";
import { LedgerRepository } from "@/infrastructure/repositories/ledger-repository";
import { PlanningRepository } from "@/infrastructure/repositories/planning-repository";
import { WatchlistRepository } from "@/infrastructure/repositories/watchlist-repository";
import { recordedFixtureDataset } from "../../fixtures/market-data/recorded-market-data";
import { createTestDatabase, type TestDatabase } from "../db/test-database";

const INSTANT = "2026-07-14T00:01:00.000Z";
const NOW = Date.parse(INSTANT);
const clock: Clock = {
  now: () => new Date(INSTANT),
  nowMs: () => NOW,
};

function cacheKey(kind: "QUOTE" | "NEWS", symbol: string, request: unknown) {
  return createMarketDataCacheKey({
    provider: "FIXTURE",
    kind,
    canonicalSymbol: symbol,
    request,
    schemaVersion: 1,
  });
}

describe("SQLite-backed AI context reader", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  it("composes portable local user data with cached provider provenance and completeness", async () => {
    database = createTestDatabase();
    const assets = new AssetRepository(database.client, { now: () => new Date(INSTANT) });
    const apple = assets.upsertCanonical({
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
      providerId: null,
      metadataSource: "PROVIDER",
      enrichmentStatus: "RESOLVED",
      enrichmentErrorCode: null,
    });
    const missing = assets.upsertCanonical({
      id: "22222222-2222-4222-8222-222222222222",
      displaySymbol: "MISSING",
      providerSymbol: "MISSING",
      name: null,
      assetType: "US_STOCK",
      exchangeCode: null,
      exchangeName: null,
      exchangeTimezone: null,
      nativeCurrency: "USD",
      provider: "FIXTURE",
      providerId: null,
      metadataSource: "USER",
      enrichmentStatus: "PENDING",
      enrichmentErrorCode: null,
    });
    const watchlist = new WatchlistRepository(database.client, { now: clock.now });
    watchlist.add(apple.id);
    watchlist.add(missing.id);

    const ledger = new LedgerRepository(database.client, { now: clock.now });
    ledger.create({
      assetId: apple.id,
      eventType: "POSITION_SNAPSHOT",
      effectiveAt: "2026-07-01T00:00:00.000Z",
      quantity: "2",
      unitPrice: "100",
      currency: "USD",
      fees: "0",
      notesMarkdown: "Imported opening position",
      source: "MANUAL",
    });
    const planning = new PlanningRepository(database.client, { now: clock.now });
    planning.saveThesis(apple.id, {
      entryRationaleMarkdown: "Durable moat",
      fundamentalThesisMarkdown: "Services growth",
      technicalSetupMarkdown: null,
      risksMarkdown: "Valuation",
      intendedHoldingPeriod: "3–5 years",
      exitConditionsMarkdown: "Thesis breaks",
      invalidationConditionsMarkdown: "Margin collapse",
      reviewDate: "2026-08-01",
    });
    planning.createTarget(
      apple.id,
      personalTargetInputSchema.parse({
        value: "240",
        currency: "USD",
        targetAt: "2027-01-01T00:00:00.000Z",
        horizon: "12 months",
        status: "ACTIVE",
        notesMarkdown: "Personal target, not analyst consensus",
      }),
    );

    const cache = new MarketCacheRepository(database.client);
    await cache.putSuccess({
      key: cacheKey("QUOTE", "AAPL", { symbols: ["AAPL"] }),
      assetId: apple.id,
      payload: [["AAPL", { ok: true, value: recordedFixtureDataset.quotes.AAPL }]],
      sourceAtMs: NOW - 60_000,
      fetchedAtMs: NOW - 30_000,
      freshUntilMs: NOW + 30_000,
    });
    await cache.putSuccess({
      key: cacheKey("NEWS", "AAPL", { limit: 10 }),
      assetId: apple.id,
      payload: recordedFixtureDataset.news.AAPL,
      sourceAtMs: NOW - 60_000,
      fetchedAtMs: NOW - 30_000,
      freshUntilMs: NOW + 30_000,
    });
    await cache.putSuccess({
      key: cacheKey("NEWS", "AAPL", { limit: 20 }),
      assetId: apple.id,
      payload: recordedFixtureDataset.news.AAPL,
      sourceAtMs: NOW - 120_000,
      fetchedAtMs: NOW - 90_000,
      freshUntilMs: NOW - 60_000,
    });

    const reader = new SqliteAiContextReader({
      assets,
      watchlist,
      ledger,
      planning,
      quotes: new SqliteQuoteReader(database.client, clock.nowMs),
      database: database.client,
      clock,
    });
    const snapshot = await reader.readSnapshot();

    expect(snapshot.watchlist).toHaveLength(2);
    expect(snapshot.positions).toEqual([
      expect.objectContaining({
        assetId: apple.id,
        quantity: "2",
        averageCost: "100",
        costBasis: "200",
        marketValue: "400",
        unrealizedProfitLoss: "200",
        calculatedAt: INSTANT,
      }),
    ]);
    expect(snapshot.ledgerEvents).toEqual([
      expect.objectContaining({
        assetId: apple.id,
        eventType: "POSITION_SNAPSHOT",
        notesMarkdown: "Imported opening position",
      }),
    ]);
    expect(snapshot.theses).toEqual([
      expect.objectContaining({
        assetId: apple.id,
        entryRationale: "Durable moat",
        reviewAt: "2026-08-01T00:00:00.000Z",
      }),
    ]);
    expect(snapshot.personalTargets).toEqual([
      expect.objectContaining({ assetId: apple.id, value: "240", status: "ACTIVE" }),
    ]);
    expect(snapshot.cachedQuotes).toEqual([
      expect.objectContaining({
        assetId: apple.id,
        providerSymbol: "AAPL",
        price: "200",
        session: "REGULAR",
        freshness: expect.objectContaining({ status: "CACHED", provider: "FIXTURE" }),
      }),
    ]);
    expect(snapshot.cachedNews).toEqual([
      expect.objectContaining({
        id: "fixture-news-1",
        assetIds: [apple.id],
        headline: "Apple fixture headline",
        freshness: expect.objectContaining({ status: "CACHED", provider: "FIXTURE" }),
      }),
    ]);
    expect(snapshot.completeness).toEqual({
      marketDataComplete: false,
      missingAssetIds: [missing.id],
      warnings: ["One or more active assets do not have a usable cached quote."],
    });

    const document = await new AiContextService({ reader, clock }).generate();
    expect(document.positions[0]?.contentClass).toBe("CALCULATED");
    expect(document.ledgerEvents[0]?.contentClass).toBe("USER_ENTERED");
    expect(document.theses[0]?.contentClass).toBe("USER_ENTERED");
    expect(document.personalTargets[0]?.contentClass).toBe("USER_ENTERED");
    expect(document.cachedQuotes[0]?.contentClass).toBe("PROVIDER_SOURCED");
    expect(document.cachedNews[0]?.contentClass).toBe("PROVIDER_SOURCED");
  });

  it("reports the empty local store without inventing provider data", async () => {
    database = createTestDatabase();
    const reader = new SqliteAiContextReader({
      assets: new AssetRepository(database.client),
      watchlist: new WatchlistRepository(database.client),
      ledger: new LedgerRepository(database.client),
      planning: new PlanningRepository(database.client),
      quotes: new SqliteQuoteReader(database.client, clock.nowMs),
      database: database.client,
      clock,
    });

    await expect(reader.readSnapshot()).resolves.toMatchObject({
      watchlist: [],
      positions: [],
      ledgerEvents: [],
      cachedQuotes: [],
      cachedNews: [],
      completeness: {
        marketDataComplete: true,
        missingAssetIds: [],
        warnings: ["No normalized local news cache entry is currently available."],
      },
    });
  });
});
