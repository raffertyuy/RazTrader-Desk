import { afterEach, describe, expect, it } from "vitest";

import {
  AssetRepository,
  type AssetWrite,
} from "../../../src/infrastructure/repositories/asset-repository";
import {
  WatchlistOrderConflictError,
  WatchlistRepository,
} from "../../../src/infrastructure/repositories/watchlist-repository";
import { createTestDatabase, type TestDatabase } from "../db/test-database";

const FIRST_ASSET_ID = "11111111-1111-4111-8111-111111111111";
const SECOND_ASSET_ID = "22222222-2222-4222-8222-222222222222";
const NOW = "2024-01-01T00:00:00.000Z";

function asset(overrides: Partial<AssetWrite> = {}): AssetWrite {
  return {
    id: FIRST_ASSET_ID,
    displaySymbol: "MSFT",
    providerSymbol: "MSFT",
    name: "Microsoft Corporation",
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
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

describe("asset and ordered watchlist repositories", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  it("upserts by canonical provider identity without replacing the stable asset ID", () => {
    database = createTestDatabase();
    const assets = new AssetRepository(database.client);

    const created = assets.upsertCanonical(asset());
    const updated = assets.upsertCanonical(
      asset({
        id: SECOND_ASSET_ID,
        displaySymbol: "msft",
        name: "Microsoft",
        updatedAt: "2024-01-02T00:00:00.000Z",
      }),
    );

    expect(created.id).toBe(FIRST_ASSET_ID);
    expect(updated).toMatchObject({
      id: FIRST_ASSET_ID,
      provider: "YAHOO",
      providerSymbol: "MSFT",
      name: "Microsoft",
    });
    expect(assets.findByCanonicalIdentity("yahoo", "msft")?.id).toBe(FIRST_ASSET_ID);
    expect(assets.list()).toHaveLength(1);
  });

  it("keeps a contiguous exact order and preserves assets and history when membership is removed", () => {
    database = createTestDatabase();
    const assets = new AssetRepository(database.client);
    const watchlist = new WatchlistRepository(database.client);
    assets.upsertCanonical(asset());
    assets.upsertCanonical(
      asset({
        id: SECOND_ASSET_ID,
        displaySymbol: "D05",
        providerSymbol: "D05.SI",
        name: "DBS Group",
        assetType: "SG_STOCK",
        nativeCurrency: "SGD",
        exchangeCode: "SES",
        exchangeName: "Singapore",
        exchangeTimezone: "Asia/Singapore",
      }),
    );

    watchlist.ensureMembership({
      id: "31111111-1111-4111-8111-111111111111",
      assetId: FIRST_ASSET_ID,
      createdAt: NOW,
    });
    watchlist.ensureMembership({
      id: "32222222-2222-4222-8222-222222222222",
      assetId: SECOND_ASSET_ID,
      createdAt: NOW,
    });
    expect(
      watchlist.ensureMembership({
        id: "33333333-3333-4333-8333-333333333333",
        assetId: FIRST_ASSET_ID,
        createdAt: NOW,
      }).id,
    ).toBe("31111111-1111-4111-8111-111111111111");

    expect(
      watchlist.reorder([SECOND_ASSET_ID, FIRST_ASSET_ID]).map((entry) => entry.assetId),
    ).toEqual([SECOND_ASSET_ID, FIRST_ASSET_ID]);
    expect(() => watchlist.reorder([SECOND_ASSET_ID])).toThrow(WatchlistOrderConflictError);

    database.client.sqlite
      .prepare(
        `INSERT INTO ledger_events (
          id, asset_id, event_type, event_order, effective_at_ms, quantity_text,
          unit_price_text, currency, fees_text, source, created_at_ms, updated_at_ms
        ) VALUES (?, ?, 'POSITION_SNAPSHOT', 1, ?, '1.00', '10.00', 'USD', '0', 'MANUAL', ?, ?)`,
      )
      .run(
        "41111111-1111-4111-8111-111111111111",
        FIRST_ASSET_ID,
        Date.parse(NOW),
        Date.parse(NOW),
        Date.parse(NOW),
      );

    expect(watchlist.remove(FIRST_ASSET_ID)).toBe(true);
    expect(watchlist.list()).toMatchObject([{ assetId: SECOND_ASSET_ID, sortOrder: 0 }]);
    expect(assets.findById(FIRST_ASSET_ID)).not.toBeNull();
    expect(
      database.client.sqlite.prepare("SELECT COUNT(*) AS count FROM ledger_events").get(),
    ).toEqual({ count: 1 });
  });
});
