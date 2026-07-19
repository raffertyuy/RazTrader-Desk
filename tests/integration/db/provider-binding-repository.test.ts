import { afterEach, describe, expect, it } from "vitest";

import { AssetRepository } from "@/infrastructure/repositories/asset-repository";
import { ProviderBindingRepository } from "@/infrastructure/repositories/provider-binding-repository";

import { createTestDatabase, type TestDatabase } from "./test-database";

const ASSET_ID = "11111111-1111-4111-8111-111111111111";
const BINDING_ID = "22222222-2222-4222-8222-222222222222";
const NOW = "2026-07-18T12:00:00.000Z";

describe("provider binding repository", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  it("stores one confirmed IBKR conid without rewriting the canonical Yahoo asset", () => {
    database = createTestDatabase();
    const assets = new AssetRepository(database.client, {
      idGenerator: () => ASSET_ID,
      now: () => new Date(NOW),
    });
    const asset = assets.upsertCanonical({
      displaySymbol: "AAPL",
      providerSymbol: "AAPL",
      name: "Apple Inc.",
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
    });
    expect(asset.provider).toBe("YAHOO");

    const bindings = new ProviderBindingRepository(database.client, {
      idGenerator: () => BINDING_ID,
      now: () => new Date(NOW),
    });
    expect(
      bindings.saveResolvedByCanonicalSymbol("AAPL", {
        provider: "IBKR",
        providerSymbol: "AAPL",
        providerExternalId: "265598",
        exchangeCode: "NASDAQ",
        currency: "USD",
        identityConfidence: "CONFIRMED",
        validatedAt: NOW,
      }),
    ).toMatchObject({
      id: BINDING_ID,
      assetId: ASSET_ID,
      provider: "IBKR",
      providerExternalId: "265598",
      status: "RESOLVED",
    });
    expect(bindings.findResolvedByCanonicalSymbol("AAPL")).toMatchObject({
      provider: "IBKR",
      providerExternalId: "265598",
      currency: "USD",
    });
    expect(assets.findById(ASSET_ID)).toMatchObject({
      provider: "YAHOO",
      providerSymbol: "AAPL",
      providerId: null,
    });
  });

  it("updates the same asset/provider binding rather than duplicating it", () => {
    database = createTestDatabase();
    const assets = new AssetRepository(database.client, {
      idGenerator: () => ASSET_ID,
      now: () => new Date(NOW),
    });
    assets.upsertCanonical({
      displaySymbol: "ES3",
      providerSymbol: "ES3.SI",
      name: "SPDR STI ETF",
      assetType: "SG_ETF",
      exchangeCode: "SES",
      exchangeName: "Singapore",
      exchangeTimezone: "Asia/Singapore",
      nativeCurrency: "SGD",
      provider: "YAHOO",
      providerId: null,
      metadataSource: "PROVIDER",
      enrichmentStatus: "RESOLVED",
      enrichmentErrorCode: null,
    });
    const bindings = new ProviderBindingRepository(database.client, {
      idGenerator: () => BINDING_ID,
      now: () => new Date(NOW),
    });
    const input = {
      provider: "IBKR" as const,
      providerSymbol: "ES3.SI",
      providerExternalId: "123456",
      exchangeCode: "SGX",
      currency: "SGD",
      identityConfidence: "CONFIRMED" as const,
      validatedAt: NOW,
    };
    bindings.saveResolvedByCanonicalSymbol("ES3.SI", input);
    bindings.saveResolvedByCanonicalSymbol("ES3.SI", { ...input, providerExternalId: "654321" });

    expect(
      database.client.sqlite
        .prepare(
          "SELECT COUNT(*) AS count FROM asset_provider_bindings WHERE asset_id = ? AND provider = 'IBKR'",
        )
        .get(ASSET_ID),
    ).toEqual({ count: 1 });
    expect(bindings.findResolvedByCanonicalSymbol("ES3.SI")?.providerExternalId).toBe("654321");
  });
});
