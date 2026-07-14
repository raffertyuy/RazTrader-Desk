import { afterEach, describe, expect, it } from "vitest";

import {
  createAssetChartHandler,
  createAssetDetailHandler,
  createAssetNewsHandler,
  createAssetRefreshHandler,
  createAssetResolveHandler,
  createAssetSearchHandler,
} from "@/app/api/v1/assets/handlers";
import { fixedClock } from "@/application/ports/system";
import { AssetDetailService } from "@/application/services/asset-detail-service";
import { MarketDataService } from "@/application/services/market-data-service";
import { MarketWorkspaceService } from "@/application/services/market-workspace-service";
import { MarketCacheRepository } from "@/infrastructure/cache/market-cache-repository";
import { FixtureMarketDataProvider } from "@/infrastructure/market-data/fixtures/fixture-provider";
import { AssetRepository } from "@/infrastructure/repositories/asset-repository";
import { LedgerRepository } from "@/infrastructure/repositories/ledger-repository";
import { recordedFixtureDataset } from "@tests/fixtures/market-data/recorded-market-data";

import { createTestDatabase, type TestDatabase } from "../db/test-database";

const ORIGIN = "http://127.0.0.1:3000";
const NOW = "2026-07-14T00:00:00.000Z";
const ASSET_ID = "11111111-1111-4111-8111-111111111111";

interface SuccessEnvelope<T> {
  readonly data: T;
  readonly meta: { readonly generatedAt: string; readonly requestId: string };
}

function jsonRequest(path: string, body: unknown, origin = ORIGIN): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      host: "127.0.0.1:3000",
      origin,
      "sec-fetch-site": "same-origin",
    },
    body: JSON.stringify(body),
  });
}

function createHarness(database: TestDatabase): MarketWorkspaceService {
  const clock = fixedClock(NOW);
  const provider = new FixtureMarketDataProvider(recordedFixtureDataset, {
    attemptedAt: () => NOW,
    testFixturesEnabled: true,
  });
  const cache = new MarketCacheRepository(database.client);
  const marketData = new MarketDataService({
    cache,
    clock,
    provider,
    random: () => 0,
    sleep: async () => undefined,
  });
  const assets = new AssetRepository(database.client, {
    idGenerator: () => ASSET_ID,
    now: () => clock.now(),
  });
  return new MarketWorkspaceService({
    assetDetail: new AssetDetailService(marketData),
    assets,
    clock,
    marketData,
  });
}

async function resolveAapl(service: MarketWorkspaceService): Promise<Response> {
  return createAssetResolveHandler({ service })(
    jsonRequest("/api/v1/assets/resolve", {
      query: "AAPL",
      provider: "FIXTURE",
      providerSymbol: "AAPL",
      displaySymbol: "AAPL",
      marketHint: "US",
    }),
  );
}

describe("market asset route contracts with the deterministic runtime boundary", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  it("searches, resolves once, and exposes canonical persistence without internal fields", async () => {
    database = createTestDatabase();
    const service = createHarness(database);
    const search = createAssetSearchHandler({ service });

    const firstSearch = await search(
      new Request(`${ORIGIN}/api/v1/assets/search?q=AAPL&marketHint=US&limit=10`),
    );
    const firstBody = (await firstSearch.json()) as SuccessEnvelope<{
      readonly query: string;
      readonly candidates: readonly { readonly existingAssetId: string | null }[];
      readonly cache: { readonly provider: string; readonly state: string };
    }>;
    expect(firstSearch.status).toBe(200);
    expect(firstSearch.headers.get("cache-control")).toBe("no-store");
    expect(firstSearch.headers.get("etag")).toBeNull();
    expect(firstBody.data).toMatchObject({
      query: "AAPL",
      candidates: [
        {
          provider: "FIXTURE",
          providerSymbol: "AAPL",
          displaySymbol: "AAPL",
          exchangeCode: "NMS",
          currency: "USD",
          existingAssetId: null,
        },
      ],
      cache: { provider: "FIXTURE", state: "FRESH" },
    });

    const created = await resolveAapl(service);
    const createdBody = (await created.json()) as SuccessEnvelope<Record<string, unknown>>;
    expect(created.status).toBe(201);
    expect(createdBody.data).toEqual({
      id: ASSET_ID,
      provider: "FIXTURE",
      providerSymbol: "AAPL",
      displaySymbol: "AAPL",
      name: "Apple Inc.",
      assetType: "US_STOCK",
      exchangeCode: "NMS",
      exchangeName: "NasdaqGS",
      exchangeTimezone: "America/New_York",
      nativeCurrency: "USD",
      enrichmentStatus: "RESOLVED",
      createdAt: NOW,
      updatedAt: NOW,
      version: Date.parse(NOW),
    });
    expect(createdBody.data).not.toHaveProperty("providerId");
    expect(createdBody.data).not.toHaveProperty("metadataSource");
    expect(createdBody.data).not.toHaveProperty("enrichmentErrorCode");

    const repeated = await resolveAapl(service);
    expect(repeated.status).toBe(200);
    expect((await repeated.json()) as SuccessEnvelope<{ readonly id: string }>).toMatchObject({
      data: { id: ASSET_ID },
    });
    expect(database.client.sqlite.prepare("SELECT COUNT(*) AS count FROM assets").get()).toEqual({
      count: 1,
    });

    const secondBody = (await (
      await search(new Request(`${ORIGIN}/api/v1/assets/search?q=AAPL`))
    ).json()) as SuccessEnvelope<{
      readonly candidates: readonly { readonly existingAssetId: string | null }[];
    }>;
    expect(secondBody.data.candidates[0]?.existingAssetId).toBe(ASSET_ID);
  });

  it("composes detail, chart, news, and refresh DTOs with section-level provenance", async () => {
    database = createTestDatabase();
    const service = createHarness(database);
    expect((await resolveAapl(service)).status).toBe(201);
    const dependencies = { service };

    const detail = await createAssetDetailHandler(dependencies)(ASSET_ID);
    const detailBody = (await detail.json()) as SuccessEnvelope<Record<string, unknown>>;
    expect(detail.status).toBe(200);
    expect(detail.headers.get("cache-control")).toBe("no-store");
    expect(detailBody.data).toMatchObject({
      asset: { id: ASSET_ID, providerSymbol: "AAPL" },
      quote: {
        data: { regularMarketPrice: "200", regularMarketPreviousClose: "198" },
        cache: { provider: "FIXTURE", sourceLabel: "FIXTURE — TEST DATA", state: "CACHED" },
      },
      fundamentals: {
        data: { marketCapitalization: "3000000000000", currency: "USD" },
        cache: { provider: "FIXTURE", state: "FRESH" },
      },
      analystTarget: {
        data: { mean: "225", analystCount: 42, source: "FIXTURE — TEST DATA" },
        cache: { provider: "FIXTURE", state: "FRESH" },
      },
      earnings: {
        events: [{ date: "2026-07-30T20:00:00.000Z", isEstimate: true }],
        cache: { provider: "FIXTURE", state: "FRESH" },
      },
      dividends: {
        events: [{ id: "aapl-dividend-2026-q2", amount: "0.25", currency: "USD" }],
        annualTotals: [
          { year: 2026, amount: "0.25", currency: "USD", classification: "CALCULATED" },
        ],
        recordedYearCount: 1,
        consecutivePaymentYears: 1,
        cache: { provider: "FIXTURE", state: "FRESH" },
      },
    });

    const chart = await createAssetChartHandler(dependencies)(
      new Request(
        `${ORIGIN}/api/v1/assets/${ASSET_ID}/chart?range=ONE_YEAR&interval=1d&includePrePost=false`,
      ),
      ASSET_ID,
    );
    expect((await chart.json()) as SuccessEnvelope<Record<string, unknown>>).toMatchObject({
      data: {
        assetId: ASSET_ID,
        currency: "USD",
        exchangeTimezone: "America/New_York",
        range: "ONE_YEAR",
        interval: "1d",
        priceBasis: "RAW",
        bars: [
          { time: "2026-07-10T00:00:00.000Z", close: "198" },
          { time: "2026-07-11T00:00:00.000Z", close: "200" },
        ],
        cache: { provider: "FIXTURE", state: "CACHED" },
      },
    });

    const news = await createAssetNewsHandler(dependencies)(
      new Request(`${ORIGIN}/api/v1/assets/${ASSET_ID}/news?limit=1`),
      ASSET_ID,
    );
    expect((await news.json()) as SuccessEnvelope<Record<string, unknown>>).toMatchObject({
      data: {
        assetId: ASSET_ID,
        items: [
          {
            id: "fixture-news-1",
            headline: "Apple fixture headline",
            articleUrl: "https://finance.yahoo.com/news/apple-recorded-fixture-1",
            articleHost: "finance.yahoo.com",
            source: "FIXTURE",
            classification: "PROVIDER_SOURCED",
          },
        ],
        cache: { provider: "FIXTURE", state: "FRESH" },
      },
    });

    const refresh = await createAssetRefreshHandler(dependencies)(
      jsonRequest(`/api/v1/assets/${ASSET_ID}/refresh`, {
        sections: ["QUOTE", "DIVIDENDS", "NEWS"],
      }),
      ASSET_ID,
    );
    expect((await refresh.json()) as SuccessEnvelope<Record<string, unknown>>).toMatchObject({
      data: {
        outcomes: [
          { assetId: ASSET_ID, section: "QUOTE", outcome: "REFRESHED" },
          { assetId: ASSET_ID, section: "DIVIDENDS", outcome: "REFRESHED" },
          { assetId: ASSET_ID, section: "NEWS", outcome: "REFRESHED" },
        ],
      },
    });
  });

  it("enriches a pending canonical asset in place before a requested quote refresh", async () => {
    database = createTestDatabase();
    const clock = fixedClock(NOW);
    const assets = new AssetRepository(database.client, {
      idGenerator: () => ASSET_ID,
      now: () => clock.now(),
    });
    assets.upsertCanonical({
      id: ASSET_ID,
      provider: "FIXTURE",
      providerSymbol: "AAPL",
      displaySymbol: "AAPL",
      name: null,
      assetType: "US_STOCK",
      exchangeCode: null,
      exchangeName: null,
      exchangeTimezone: null,
      nativeCurrency: "USD",
      providerId: null,
      metadataSource: "INFERRED",
      enrichmentStatus: "PENDING",
      enrichmentErrorCode: null,
    });
    const ledger = new LedgerRepository(database.client, { now: () => clock.now() });
    ledger.create({
      assetId: ASSET_ID,
      eventType: "POSITION_SNAPSHOT",
      effectiveAt: "2026-07-01T00:00:00.000Z",
      quantity: "2",
      unitPrice: "100",
      currency: "USD",
      fees: "0",
      notesMarkdown: "Existing financial history",
      source: "MANUAL",
    });
    const ledgerBefore = ledger.listForAsset(ASSET_ID);
    const service = createHarness(database);

    const response = await createAssetRefreshHandler({ service })(
      jsonRequest(`/api/v1/assets/${ASSET_ID}/refresh`, { sections: ["QUOTE"] }),
      ASSET_ID,
    );

    expect(response.status).toBe(200);
    expect(assets.findById(ASSET_ID)).toMatchObject({
      id: ASSET_ID,
      name: "Apple Inc.",
      exchangeCode: "NMS",
      enrichmentStatus: "RESOLVED",
    });
    expect(database.client.sqlite.prepare("SELECT COUNT(*) AS count FROM assets").get()).toEqual({
      count: 1,
    });
    expect(ledger.listForAsset(ASSET_ID)).toEqual(ledgerBefore);
  });

  it("rejects hostile identity input, invalid query bounds, duplicate refreshes, and bad origins", async () => {
    database = createTestDatabase();
    const service = createHarness(database);
    const dependencies = { service };

    const hostile = await createAssetResolveHandler(dependencies)(
      jsonRequest("/api/v1/assets/resolve", {
        query: "AAPL",
        provider: "FIXTURE",
        providerSymbol: "https://attacker.test/?symbol=AAPL",
        displaySymbol: "AAPL",
      }),
    );
    expect(hostile.status).toBe(400);
    expect(JSON.stringify(await hostile.json())).not.toContain("attacker.test");
    expect(database.client.sqlite.prepare("SELECT COUNT(*) AS count FROM assets").get()).toEqual({
      count: 0,
    });

    const missingQuery = await createAssetResolveHandler(dependencies)(
      jsonRequest("/api/v1/assets/resolve", {
        provider: "FIXTURE",
        providerSymbol: "AAPL",
        displaySymbol: "AAPL",
      }),
    );
    expect(missingQuery.status).toBe(400);

    const badSearch = await createAssetSearchHandler(dependencies)(
      new Request(`${ORIGIN}/api/v1/assets/search?q=AAPL&limit=21`),
    );
    expect(badSearch.status).toBe(400);

    const badChart = await createAssetChartHandler(dependencies)(
      new Request(`${ORIGIN}/api/v1/assets/${ASSET_ID}/chart?range=TEN_YEARS`),
      ASSET_ID,
    );
    expect(badChart.status).toBe(400);

    const badNews = await createAssetNewsHandler(dependencies)(
      new Request(`${ORIGIN}/api/v1/assets/${ASSET_ID}/news?limit=51`),
      ASSET_ID,
    );
    expect(badNews.status).toBe(400);

    const duplicateRefresh = await createAssetRefreshHandler(dependencies)(
      jsonRequest(`/api/v1/assets/${ASSET_ID}/refresh`, { sections: ["QUOTE", "QUOTE"] }),
      ASSET_ID,
    );
    expect(duplicateRefresh.status).toBe(400);

    const crossOrigin = await createAssetRefreshHandler(dependencies)(
      jsonRequest(
        `/api/v1/assets/${ASSET_ID}/refresh`,
        { sections: ["QUOTE"] },
        "https://attacker.test",
      ),
      ASSET_ID,
    );
    expect(crossOrigin.status).toBe(403);
  });
});
