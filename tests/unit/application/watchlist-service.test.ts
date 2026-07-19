import { describe, expect, it, vi } from "vitest";

import { fixedClock } from "@/application/ports/system";
import { unavailableQuote, type AssetRecordLike } from "@/application/services/user-domain-dtos";
import {
  getDefaultWatchlistRefreshService,
  getDefaultWatchlistService,
  setDefaultWatchlistRefreshService,
  setDefaultWatchlistService,
  WatchlistService,
  type WatchlistEntryRecord,
  type WatchlistRepositoryPort,
} from "@/application/services/watchlist-service";

const ASSET_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ASSET_ID = "22222222-2222-4222-8222-222222222222";
const ENTRY_ID = "33333333-3333-4333-8333-333333333333";
const NOW = "2026-07-14T00:00:00.000Z";

function asset(overrides: Partial<AssetRecordLike> = {}): AssetRecordLike {
  return {
    id: ASSET_ID,
    provider: "FIXTURE",
    providerSymbol: "MSFT",
    displaySymbol: "MSFT",
    name: "Microsoft",
    assetType: "US_STOCK",
    exchangeCode: "NMS",
    exchangeName: "Nasdaq",
    exchangeTimezone: "America/New_York",
    nativeCurrency: "USD",
    enrichmentStatus: "RESOLVED",
    createdAt: "2026-07-01T00:00:00.000Z",
    updatedAt: NOW,
    ...overrides,
  };
}

function entry(
  assetRecord = asset(),
  overrides: Partial<WatchlistEntryRecord> = {},
): WatchlistEntryRecord {
  return {
    id: ENTRY_ID,
    assetId: assetRecord.id,
    sortOrder: 0,
    createdAt: "2026-07-10T00:00:00.000Z",
    asset: assetRecord,
    ...overrides,
  };
}

function repository(records: readonly WatchlistEntryRecord[] = []) {
  return {
    list: vi.fn(() => records),
    findByAssetId: vi.fn<(assetId: string) => WatchlistEntryRecord | null>(() => null),
    ensureMembership: vi.fn(() => records[0] ?? entry()),
    reorder: vi.fn(() => records),
    remove: vi.fn(() => false),
  } satisfies WatchlistRepositoryPort;
}

describe("WatchlistService", () => {
  it("fails closed before defaults are registered, then returns registered services", () => {
    expect(() => getDefaultWatchlistService()).toThrowError(
      expect.objectContaining({ code: "SERVICE_UNAVAILABLE", status: 503 }),
    );
    expect(() => getDefaultWatchlistRefreshService()).toThrowError(
      expect.objectContaining({ code: "SERVICE_UNAVAILABLE", retryable: true }),
    );

    const service = new WatchlistService({
      assets: { findById: () => null },
      repository: repository(),
    });
    const refresh = { refresh: vi.fn() };
    setDefaultWatchlistService(service);
    setDefaultWatchlistRefreshService(refresh);

    expect(getDefaultWatchlistService()).toBe(service);
    expect(getDefaultWatchlistRefreshService()).toBe(refresh);
    expect(service.read()).toMatchObject({ items: [], updatedAt: "1970-01-01T00:00:00.000Z" });
  });

  it("adds a resolved asset with generated provenance and reports idempotent membership", () => {
    const record = asset();
    const membership = entry(record);
    const store = repository([membership]);
    const quote = unavailableQuote(record);
    const service = new WatchlistService({
      assets: { findById: () => record },
      repository: store,
      quotes: { getQuote: vi.fn(() => quote) },
      clock: fixedClock(NOW),
      ids: { next: () => ENTRY_ID },
    });

    expect(service.add(ASSET_ID)).toMatchObject({
      created: true,
      item: { asset: { id: ASSET_ID }, quote },
    });
    expect(store.ensureMembership).toHaveBeenCalledWith({
      id: ENTRY_ID,
      assetId: ASSET_ID,
      createdAt: NOW,
    });

    store.findByAssetId.mockReturnValue(membership);
    expect(service.add(ASSET_ID).created).toBe(false);
  });

  it("rejects an unknown asset and delegates both remove outcomes", () => {
    const store = repository();
    store.remove.mockReturnValueOnce(true).mockReturnValueOnce(false);
    const service = new WatchlistService({
      assets: { findById: () => null },
      repository: store,
    });

    expect(() => service.add(OTHER_ASSET_ID)).toThrowError(
      expect.objectContaining({ code: "NOT_FOUND", status: 404 }),
    );
    expect(service.remove(ASSET_ID)).toBe(true);
    expect(service.remove(ASSET_ID)).toBe(false);
  });

  it("projects the newest membership or asset timestamp and falls back to unavailable quotes", () => {
    const firstAsset = asset({ updatedAt: "2026-07-12T00:00:00.000Z" });
    const secondAsset = asset({
      id: OTHER_ASSET_ID,
      providerSymbol: "D05.SI",
      displaySymbol: "D05",
      nativeCurrency: "SGD",
      updatedAt: "2026-07-15T00:00:00.000Z",
    });
    const records = [
      entry(firstAsset, { createdAt: "2026-07-13T00:00:00.000Z" }),
      entry(secondAsset, {
        id: "44444444-4444-4444-8444-444444444444",
        sortOrder: 1,
        createdAt: "2026-07-11T00:00:00.000Z",
      }),
    ];
    const snapshot = new WatchlistService({
      assets: { findById: () => null },
      repository: repository(records),
    }).read();

    expect(snapshot.updatedAt).toBe("2026-07-15T00:00:00.000Z");
    expect(snapshot.items.map((item) => item.quote.data)).toEqual([null, null]);
    expect(snapshot.items.map((item) => item.order)).toEqual([0, 1]);
  });

  it("versions only stable ordered membership fields", () => {
    const baseEntry = entry();
    const firstQuotes = { getQuote: vi.fn(() => unavailableQuote(baseEntry.asset)) };
    const first = new WatchlistService({
      assets: { findById: () => null },
      repository: repository([baseEntry]),
      quotes: firstQuotes,
    }).read();
    const volatileAsset = asset({
      name: "Renamed by provider",
      updatedAt: "2026-07-16T00:00:00.000Z",
    });
    const volatileEntry = entry(volatileAsset);
    const volatileQuote = unavailableQuote(volatileAsset);
    const second = new WatchlistService({
      assets: { findById: () => null },
      repository: repository([volatileEntry]),
      quotes: {
        getQuote: vi.fn(() => ({
          ...volatileQuote,
          cache: { ...volatileQuote.cache, ageSeconds: 99 },
        })),
      },
    }).read();

    expect(second.version).toBe(first.version);
    expect(second.updatedAt).not.toBe(first.updatedAt);

    const recreated = new WatchlistService({
      assets: { findById: () => null },
      repository: repository([
        entry(volatileAsset, {
          id: "55555555-5555-4555-8555-555555555555",
          createdAt: "2026-07-17T00:00:00.000Z",
        }),
      ]),
    }).read();
    expect(recreated.version).not.toBe(first.version);
  });

  it("maps only repository order conflicts and preserves unexpected failures", () => {
    const store = repository([entry()]);
    const service = new WatchlistService({
      assets: { findById: () => null },
      repository: store,
    });

    expect(service.reorder([ASSET_ID]).items).toHaveLength(1);

    const conflict = Object.assign(new Error("conflict"), { code: "WATCHLIST_ORDER_CONFLICT" });
    store.reorder.mockImplementationOnce(() => {
      throw conflict;
    });
    expect(() => service.reorder([ASSET_ID])).toThrowError(
      expect.objectContaining({ code: "VERSION_CONFLICT", status: 409, cause: conflict }),
    );

    for (const failure of [null, "failure", { code: "OTHER" }]) {
      store.reorder.mockImplementationOnce(() => {
        throw failure;
      });
      try {
        service.reorder([ASSET_ID]);
        throw new Error("Expected reorder to fail.");
      } catch (error) {
        expect(error).toBe(failure);
      }
    }
  });
});
