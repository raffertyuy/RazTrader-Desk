import { describe, expect, it, vi } from "vitest";

import type { AssetRecord, AssetRepositoryPort, NewAsset } from "@/application/ports/repositories";
import { fixedClock } from "@/application/ports/system";
import { MarketDataService } from "@/application/services/market-data-service";
import { MarketWorkspaceService } from "@/application/services/market-workspace-service";
import { FixtureMarketDataProvider } from "@/infrastructure/market-data/fixtures/fixture-provider";
import { recordedFixtureDataset } from "@tests/fixtures/market-data/recorded-market-data";
import { InMemoryMarketCacheRepository } from "@tests/integration/market-data/in-memory-market-cache";

const NOW = "2026-07-14T00:00:00.000Z";
const ASSET_ID = "11111111-1111-4111-8111-111111111111";

function pendingAsset(overrides: Partial<AssetRecord> = {}): AssetRecord {
  return {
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
    createdAt: "2026-07-01T00:00:00.000Z",
    updatedAt: "2026-07-01T00:00:00.000Z",
    ...overrides,
  };
}

class MemoryAssetRepository implements AssetRepositoryPort {
  readonly writes: NewAsset[] = [];
  private records: AssetRecord[];

  constructor(
    records: readonly AssetRecord[] = [],
    private readonly rejectCurrencyChange = false,
  ) {
    this.records = [...records];
  }

  findById(id: string): AssetRecord | null {
    return this.records.find((asset) => asset.id === id) ?? null;
  }

  findByProviderSymbol(
    provider: AssetRecord["provider"],
    providerSymbol: string,
  ): AssetRecord | null {
    return (
      this.records.find(
        (asset) =>
          asset.provider === provider &&
          asset.providerSymbol === providerSymbol.trim().toUpperCase(),
      ) ?? null
    );
  }

  upsertCanonical(input: NewAsset): AssetRecord {
    this.writes.push(input);
    const existing = this.findByProviderSymbol(input.provider, input.providerSymbol);
    if (
      this.rejectCurrencyChange &&
      existing !== null &&
      existing.nativeCurrency !== input.nativeCurrency
    ) {
      throw Object.assign(new Error("currency conflict"), { code: "ASSET_WRITE_CONFLICT" });
    }
    const record: AssetRecord = {
      ...input,
      id: existing?.id ?? input.id ?? ASSET_ID,
      createdAt: existing?.createdAt ?? NOW,
      updatedAt: NOW,
    };
    this.records = [...this.records.filter((asset) => asset.id !== record.id), record];
    return record;
  }

  listAll(): readonly AssetRecord[] {
    return this.records;
  }

  listByIds(ids: readonly string[]): readonly AssetRecord[] {
    const selected = new Set(ids);
    return this.records.filter((asset) => selected.has(asset.id));
  }
}

function harness(
  options: {
    readonly assets?: MemoryAssetRepository;
    readonly partialCurrency?: boolean;
    readonly searchUnavailable?: boolean;
  } = {},
) {
  const candidate = recordedFixtureDataset.assets.find((asset) => asset.providerSymbol === "AAPL")!;
  const provider = new FixtureMarketDataProvider(
    {
      ...recordedFixtureDataset,
      assets: [
        options.partialCurrency
          ? { ...candidate, currency: null, identityStatus: "PARTIAL" as const }
          : candidate,
      ],
    },
    {
      attemptedAt: () => NOW,
      capabilityFailures: options.searchUnavailable
        ? { SEARCH: "UPSTREAM_UNAVAILABLE" }
        : undefined,
      testFixturesEnabled: true,
    },
  );
  const marketData = new MarketDataService({
    cache: new InMemoryMarketCacheRepository(),
    clock: fixedClock(NOW),
    provider,
    random: () => 0,
    sleep: async () => undefined,
  });
  const assets = options.assets ?? new MemoryAssetRepository();
  return {
    assets,
    provider,
    service: new MarketWorkspaceService({ assets, marketData, clock: fixedClock(NOW) }),
  };
}

describe("MarketWorkspaceService asset resolution", () => {
  it("reuses the bounded original SEARCH cache and confirms partial currency with one QUOTE", async () => {
    const { assets, provider, service } = harness({ partialCurrency: true });
    const search = vi.spyOn(provider, "searchAssets");
    const quote = vi.spyOn(provider, "getQuotes");

    await service.searchAssets({ query: "Apple", marketHint: "US", limit: 10 });
    const first = await service.resolveAsset({
      query: "Apple",
      provider: "FIXTURE",
      providerSymbol: "AAPL",
      displaySymbol: "AAPL",
      marketHint: "US",
    });
    const repeated = await service.resolveAsset({
      query: "Apple",
      provider: "FIXTURE",
      providerSymbol: "AAPL",
      displaySymbol: "AAPL",
      marketHint: "US",
    });

    expect(first).toMatchObject({
      created: true,
      asset: { id: ASSET_ID, nativeCurrency: "USD", enrichmentStatus: "RESOLVED" },
    });
    expect(repeated).toMatchObject({ created: false, asset: { id: ASSET_ID } });
    expect(search).toHaveBeenCalledTimes(1);
    expect(search).toHaveBeenCalledWith(
      { query: "Apple", marketHint: "US", limit: 10 },
      expect.any(Object),
    );
    expect(quote).toHaveBeenCalledTimes(1);
    expect(assets.listAll()).toHaveLength(1);
  });

  it("enriches an existing pending identity in place and preserves its canonical ID", async () => {
    const assets = new MemoryAssetRepository([pendingAsset()]);
    const { service } = harness({ assets });

    const result = await service.resolveAsset({
      query: "Apple",
      provider: "FIXTURE",
      providerSymbol: "AAPL",
      displaySymbol: "AAPL",
      marketHint: "US",
    });

    expect(result).toMatchObject({
      created: false,
      asset: {
        id: ASSET_ID,
        name: "Apple Inc.",
        exchangeCode: "NMS",
        enrichmentStatus: "RESOLVED",
      },
    });
    expect(assets.listAll()).toHaveLength(1);
  });

  it("leaves a pending asset unchanged when background enrichment cannot reach the provider", async () => {
    const original = pendingAsset();
    const assets = new MemoryAssetRepository([original]);
    const { service } = harness({ assets, searchUnavailable: true });

    await expect(service.enrichAsset(ASSET_ID)).resolves.toMatchObject({
      id: ASSET_ID,
      name: null,
      enrichmentStatus: "PENDING",
    });
    expect(assets.writes).toHaveLength(0);
    expect(assets.findById(ASSET_ID)).toEqual(original);
  });

  it("does not overwrite a ledger-protected native currency during background enrichment", async () => {
    const original = pendingAsset({ nativeCurrency: "SGD" });
    const assets = new MemoryAssetRepository([original], true);
    const { service } = harness({ assets });

    await expect(service.enrichAsset(ASSET_ID)).resolves.toMatchObject({
      id: ASSET_ID,
      nativeCurrency: "SGD",
      enrichmentStatus: "PENDING",
    });
    expect(assets.writes).toHaveLength(1);
    expect(assets.findById(ASSET_ID)).toEqual(original);
  });
});
