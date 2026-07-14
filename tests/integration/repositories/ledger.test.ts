import { afterEach, describe, expect, it } from "vitest";

import { LedgerProjectionError } from "../../../src/domain/accounting/ledger-projector";
import { AssetRepository } from "../../../src/infrastructure/repositories/asset-repository";
import {
  LedgerConflictError,
  LedgerRepository,
} from "../../../src/infrastructure/repositories/ledger-repository";
import { WatchlistRepository } from "../../../src/infrastructure/repositories/watchlist-repository";
import { createTestDatabase, type TestDatabase } from "../db/test-database";

const ASSET_ID = "11111111-1111-4111-8111-111111111111";
const CREATED_AT = "2024-01-01T00:00:00.000Z";

describe("ledger repository", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  function createRepository(): LedgerRepository {
    database = createTestDatabase();
    new AssetRepository(database.client).upsertCanonical({
      id: ASSET_ID,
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
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
    });
    return new LedgerRepository(database.client);
  }

  it("allocates stable event order, preserves exact decimal text, and automatically adds membership", () => {
    const repository = createRepository();

    const snapshot = repository.create({
      id: "21111111-1111-4111-8111-111111111111",
      assetId: ASSET_ID,
      eventType: "POSITION_SNAPSHOT",
      effectiveAt: "2024-01-02T00:00:00.000Z",
      quantity: "10.00",
      unitPrice: "100.00",
      currency: "USD",
      fees: "0",
      notesMarkdown: "Opening lot",
      source: "MANUAL",
      importBatchId: null,
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
      watchlistMembershipId: "31111111-1111-4111-8111-111111111111",
    });
    const buy = repository.create({
      id: "22222222-2222-4222-8222-222222222222",
      assetId: ASSET_ID,
      eventType: "BUY",
      effectiveAt: "2024-01-03T00:00:00.000Z",
      quantity: "2.500",
      unitPrice: "120.00",
      currency: "USD",
      fees: "1.25",
      notesMarkdown: null,
      source: "MANUAL",
      importBatchId: null,
      createdAt: "2024-01-03T00:00:00.000Z",
      updatedAt: "2024-01-03T00:00:00.000Z",
      watchlistMembershipId: "32222222-2222-4222-8222-222222222222",
    });

    expect(snapshot.event.eventOrder).toBe(1);
    expect(buy.event.eventOrder).toBe(2);
    expect(new WatchlistRepository(database!.client).list()).toHaveLength(1);
    expect(
      database!.client.sqlite
        .prepare("SELECT quantity_text, unit_price_text FROM ledger_events WHERE id = ?")
        .get(buy.event.id),
    ).toEqual({ quantity_text: "2.500", unit_price_text: "120.00" });
    expect(repository.projectForAsset(ASSET_ID).quantity).toBe("12.5");
  });

  it("trial-projects create, update, and delete and rolls back downstream oversells", () => {
    const repository = createRepository();
    repository.create({
      id: "21111111-1111-4111-8111-111111111111",
      assetId: ASSET_ID,
      eventType: "POSITION_SNAPSHOT",
      effectiveAt: "2024-01-01T00:00:00.000Z",
      quantity: "10",
      unitPrice: "100",
      currency: "USD",
      fees: "0",
      notesMarkdown: null,
      source: "MANUAL",
      importBatchId: null,
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
      watchlistMembershipId: "31111111-1111-4111-8111-111111111111",
    });
    const sell = repository.create({
      id: "22222222-2222-4222-8222-222222222222",
      assetId: ASSET_ID,
      eventType: "SELL",
      effectiveAt: "2024-01-03T00:00:00.000Z",
      quantity: "5",
      unitPrice: "110",
      currency: "USD",
      fees: "0",
      notesMarkdown: null,
      source: "MANUAL",
      importBatchId: null,
      createdAt: "2024-01-03T00:00:00.000Z",
      updatedAt: "2024-01-03T00:00:00.000Z",
      watchlistMembershipId: "32222222-2222-4222-8222-222222222222",
    }).event;

    expect(() =>
      repository.update(sell.id, {
        eventType: "SELL",
        effectiveAt: "2024-01-03T00:00:00.000Z",
        quantity: "11",
        unitPrice: "110",
        currency: "USD",
        fees: "0",
        notesMarkdown: null,
        expectedUpdatedAt: sell.updatedAt,
        updatedAt: "2024-01-04T00:00:00.000Z",
      }),
    ).toThrow(LedgerProjectionError);
    expect(repository.getById(sell.id)?.quantity).toBe("5");

    const updated = repository.update(sell.id, {
      eventType: "SELL",
      effectiveAt: "2024-01-02T00:00:00.000Z",
      quantity: "4",
      unitPrice: "110",
      currency: "USD",
      fees: "0",
      notesMarkdown: "Backdated",
      expectedUpdatedAt: sell.updatedAt,
      updatedAt: "2024-01-04T00:00:00.000Z",
    });
    expect(updated.event.eventOrder).toBe(2);
    expect(updated.projection.quantity).toBe("6");
    expect(() =>
      repository.update(sell.id, {
        eventType: "SELL",
        effectiveAt: "2024-01-02T00:00:00.000Z",
        quantity: "3",
        unitPrice: "110",
        currency: "USD",
        fees: "0",
        notesMarkdown: null,
        expectedUpdatedAt: sell.updatedAt,
        updatedAt: "2024-01-05T00:00:00.000Z",
      }),
    ).toThrow(LedgerConflictError);

    expect(
      repository.delete(sell.id, { expectedUpdatedAt: updated.event.updatedAt }).quantity,
    ).toBe("10");
    expect(repository.listForAsset(ASSET_ID)).toHaveLength(1);
  });
});
