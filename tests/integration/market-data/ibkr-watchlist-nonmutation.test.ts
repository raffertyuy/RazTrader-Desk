import { afterEach, describe, expect, it } from "vitest";

import { fixedClock } from "@/application/ports/system";
import { MarketDataService } from "@/application/services/market-data-service";
import { MarketWorkspaceService } from "@/application/services/market-workspace-service";
import { PortfolioService } from "@/application/services/portfolio-service";
import { MarketCacheRepository } from "@/infrastructure/cache/market-cache-repository";
import {
  IbkrMarketDataClient,
  type IbkrHistoryRequest,
  type IbkrMarketDataTransport,
} from "@/infrastructure/market-data/ibkr/ibkr-market-data-client";
import { IbkrMarketDataProvider } from "@/infrastructure/market-data/ibkr/ibkr-provider";
import { SqliteQuoteReader } from "@/infrastructure/market-data/sqlite-quote-reader";
import { AssetRepository } from "@/infrastructure/repositories/asset-repository";
import { LedgerRepository } from "@/infrastructure/repositories/ledger-repository";
import { ProviderBindingRepository } from "@/infrastructure/repositories/provider-binding-repository";
import { WatchlistRepository } from "@/infrastructure/repositories/watchlist-repository";
import { loadConfig } from "@/lib/config/env";

import { createTestDatabase, insertValidAsset, type TestDatabase } from "../db/test-database";

const AAPL_ID = "11111111-1111-4111-8111-111111111111";
const DBS_ID = "22222222-2222-4222-8222-222222222222";
const AAPL_MEMBERSHIP_ID = "31111111-1111-4111-8111-111111111111";
const DBS_MEMBERSHIP_ID = "32222222-2222-4222-8222-222222222222";
const BUY_ID = "41111111-1111-4111-8111-111111111111";
const SELL_ID = "42222222-2222-4222-8222-222222222222";
const BINDING_ID = "51111111-1111-4111-8111-111111111111";
const NOW = "2026-07-19T12:00:00.000Z";
const NOW_MS = Date.parse(NOW);

type BrokerOperation = Readonly<{
  method: "GET" | "POST";
  path: string;
}>;

const reviewedQuoteOperations = new Set([
  "GET /iserver/accounts",
  "GET /iserver/secdef/search",
  "GET /iserver/contract/265598/info",
  "GET /iserver/marketdata/snapshot",
]);

function createFakeBrokerTransport(operations: BrokerOperation[]): IbkrMarketDataTransport {
  const observe = (method: BrokerOperation["method"], path: string): void => {
    operations.push({ method, path });
  };

  return {
    async bootstrap() {
      observe("GET", "/iserver/accounts");
    },
    async keepAlive() {
      observe("POST", "/tickle");
    },
    async searchContracts(symbol, securityType) {
      observe("GET", "/iserver/secdef/search");
      expect({ symbol, securityType }).toEqual({ symbol: "AAPL", securityType: "STK" });
      return [
        {
          conid: 265598,
          symbol: "AAPL",
          companyName: "Apple Inc.",
          sections: [{ secType: "STK" }],
        },
      ];
    },
    async readContractInfo(conid) {
      observe("GET", `/iserver/contract/${conid}/info`);
      return {
        conid: 265598,
        ticker: "AAPL",
        secType: "STK",
        currency: "USD",
        listingExchange: "NASDAQ",
        exchange: "SMART",
        validExchanges: "SMART,NASDAQ",
        companyName: "Apple Inc.",
      };
    },
    async readSnapshots(conids, fields) {
      observe("GET", "/iserver/marketdata/snapshot");
      expect(conids).toEqual(["265598"]);
      expect(fields).toContain("31");
      return [
        {
          conid: 265598,
          "31": "225.50",
          "70": "227.00",
          "71": "220.00",
          "7295": "221.00",
          "7741": "224.00",
          "7762": "1234567",
          "6509": "R",
          _updated: NOW_MS,
        },
      ];
    },
    async readHistory(request: IbkrHistoryRequest) {
      observe("GET", "/iserver/marketdata/history");
      throw new Error(`Unexpected history request for ${request.conid}`);
    },
  };
}

function insertLedgerEvents(database: TestDatabase): void {
  const insert = database.client.sqlite.prepare(
    `INSERT INTO ledger_events (
       id, asset_id, event_type, event_order, effective_at_ms, quantity_text,
       unit_price_text, currency, fees_text, notes_markdown, source, import_batch_id,
       created_at_ms, updated_at_ms
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 'USD', ?, ?, 'MANUAL', NULL, ?, ?)`,
  );
  insert.run(
    BUY_ID,
    AAPL_ID,
    "BUY",
    1,
    NOW_MS - 20_000,
    "10",
    "100",
    "1",
    "Local buy",
    NOW_MS - 20_000,
    NOW_MS - 20_000,
  );
  insert.run(
    SELL_ID,
    AAPL_ID,
    "SELL",
    2,
    NOW_MS - 10_000,
    "2",
    "120",
    "1",
    "Local sell",
    NOW_MS - 10_000,
    NOW_MS - 10_000,
  );
}

function protectedStateBytes(
  database: TestDatabase,
  ledger: LedgerRepository,
  portfolio: PortfolioService,
): Readonly<Record<string, Buffer>> {
  const portfolioSnapshot = portfolio.read("USD");
  const stableJson = (value: unknown): Buffer => Buffer.from(JSON.stringify(value), "utf8");

  return {
    watchlistMembershipAndOrder: stableJson(
      database.client.sqlite
        .prepare(
          `SELECT id, asset_id, sort_order, created_at_ms
             FROM watchlist_memberships
            ORDER BY sort_order, id`,
        )
        .all(),
    ),
    ledgerEvents: stableJson(
      database.client.sqlite
        .prepare(
          `SELECT id, asset_id, event_type, event_order, effective_at_ms, quantity_text,
                  unit_price_text, currency, fees_text, notes_markdown, source, import_batch_id,
                  created_at_ms, updated_at_ms
             FROM ledger_events
            ORDER BY asset_id, effective_at_ms, event_order`,
        )
        .all(),
    ),
    projectedPortfolioQuantities: stableJson(
      portfolioSnapshot.positions.map((position) => ({
        assetId: position.asset.id,
        quantity: position.quantity,
      })),
    ),
    accountingRecords: stableJson({
      ledgerProjections: ledger.listProjectedPositions(),
      portfolio: portfolioSnapshot.positions.map((position) => ({
        assetId: position.asset.id,
        averageUnitCost: position.averageUnitCost,
        costBasis: position.costBasis,
        realizedResult: position.realizedResult,
        currency: position.currency,
        ledgerVersion: position.ledgerVersion,
      })),
    }),
  };
}

describe("IBKR-backed local Watchlist refresh non-mutation boundary", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  it("updates only market-data state and leaves local Watchlist and portfolio accounting byte-for-byte unchanged", async () => {
    database = createTestDatabase();
    insertValidAsset(database.client, {
      id: AAPL_ID,
      display_symbol: "AAPL",
      provider_symbol: "AAPL",
      name: "Apple Inc.",
    });
    insertValidAsset(database.client, {
      id: DBS_ID,
      display_symbol: "D05",
      provider_symbol: "D05.SI",
      name: "DBS Group Holdings Ltd",
      asset_type: "SG_STOCK",
      exchange_code: "SES",
      exchange_name: "Singapore",
      exchange_timezone: "Asia/Singapore",
      native_currency: "SGD",
    });

    const assets = new AssetRepository(database.client);
    const watchlist = new WatchlistRepository(database.client);
    watchlist.ensureMembership({
      id: AAPL_MEMBERSHIP_ID,
      assetId: AAPL_ID,
      createdAt: NOW,
    });
    watchlist.ensureMembership({
      id: DBS_MEMBERSHIP_ID,
      assetId: DBS_ID,
      createdAt: NOW,
    });
    watchlist.reorder([DBS_ID, AAPL_ID]);
    insertLedgerEvents(database);

    const clock = fixedClock(NOW);
    const ledger = new LedgerRepository(database.client);
    const quoteReader = new SqliteQuoteReader(database.client, () => NOW_MS, "hybrid");
    const portfolio = new PortfolioService({
      assets,
      ledger,
      preferences: { get: () => ({ baseCurrency: "USD" }) },
      quotes: quoteReader,
      clock,
    });
    const operations: BrokerOperation[] = [];
    const client = new IbkrMarketDataClient(loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" }).ibkr, {
      governor: { acquire: async () => undefined },
      nowMs: () => NOW_MS,
      sleep: async () => undefined,
      transport: createFakeBrokerTransport(operations),
    });
    const provider = new IbkrMarketDataProvider({
      client,
      bindings: new ProviderBindingRepository(database.client, {
        idGenerator: () => BINDING_ID,
        now: () => new Date(NOW_MS),
      }),
    });
    const marketData = new MarketDataService({
      cache: new MarketCacheRepository(database.client),
      clock,
      ids: { next: () => "61111111-1111-4111-8111-111111111111" },
      provider,
      sleep: async () => undefined,
    });
    const workspace = new MarketWorkspaceService({ assets, clock, marketData });

    expect(portfolio.read("USD").positions[0]).toMatchObject({
      asset: { id: AAPL_ID },
      currentPrice: null,
      quantity: "8",
    });
    const before = protectedStateBytes(database, ledger, portfolio);

    expect(watchlist.list().map((entry) => entry.assetId)).toEqual([DBS_ID, AAPL_ID]);
    const outcomes = await workspace.refreshAssetSections(AAPL_ID, ["QUOTE"]);

    expect(outcomes).toMatchObject([
      {
        assetId: AAPL_ID,
        section: "QUOTE",
        outcome: "REFRESHED",
        cache: { provider: "IBKR" },
      },
    ]);
    expect(portfolio.read("USD").positions[0]).toMatchObject({
      asset: { id: AAPL_ID },
      currentPrice: "225.5",
      quantity: "8",
    });

    const after = protectedStateBytes(database, ledger, portfolio);
    for (const [name, beforeBytes] of Object.entries(before)) {
      expect(after[name], `${name} changed during an IBKR quote refresh`).toBeDefined();
      expect(after[name]!.equals(beforeBytes), `${name} changed byte-for-byte`).toBe(true);
    }

    expect(operations).toEqual([
      { method: "GET", path: "/iserver/accounts" },
      { method: "GET", path: "/iserver/secdef/search" },
      { method: "GET", path: "/iserver/contract/265598/info" },
      { method: "GET", path: "/iserver/marketdata/snapshot" },
      { method: "GET", path: "/iserver/marketdata/snapshot" },
    ]);
    expect(
      operations.every(({ method, path }) => reviewedQuoteOperations.has(`${method} ${path}`)),
    ).toBe(true);
    expect(
      operations.some(({ path }) =>
        /\/(?:portfolio|positions?|balances?|trades?|orders?|ledger)(?:\/|$)/i.test(path),
      ),
    ).toBe(false);
  });
});
