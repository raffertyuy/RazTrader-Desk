import { describe, expect, it, vi } from "vitest";

import { canonicalRequestSignature, createMarketDataCacheKey } from "@/application/ports/cache";
import { MarketDataProviderError } from "@/application/ports/market-data-provider";
import { MarketDataService } from "@/application/services/market-data-service";
import type { Clock } from "@/application/ports/system";
import { FixtureMarketDataProvider } from "@/infrastructure/market-data/fixtures/fixture-provider";
import { InMemoryMarketCacheRepository } from "@tests/integration/market-data/in-memory-market-cache";
import { recordedFixtureDataset } from "@tests/fixtures/market-data/recorded-market-data";

const quoteRequest = {
  assets: [{ provider: "FIXTURE" as const, providerSymbol: "AAPL" }],
  capability: "QUOTE" as const,
};

function harness(now = Date.parse("2026-07-14T00:00:00.000Z")) {
  let current = now;
  const clock: Clock = {
    now: () => new Date(current),
    nowMs: () => current,
  };
  const provider = new FixtureMarketDataProvider(recordedFixtureDataset, {
    testFixturesEnabled: true,
  });
  const cache = new InMemoryMarketCacheRepository();
  const service = new MarketDataService({
    cache,
    clock,
    provider,
    random: () => 0,
    sleep: async () => undefined,
  });
  return { advance: (milliseconds: number) => (current += milliseconds), cache, provider, service };
}

describe("market-data cache policy", () => {
  it("canonicalizes signature object key order and schema-versioned cache identity", () => {
    expect(canonicalRequestSignature({ a: 1, b: 2 })).toBe(
      canonicalRequestSignature({ b: 2, a: 1 }),
    );
    expect(
      createMarketDataCacheKey({
        canonicalSymbol: "AAPL",
        kind: "QUOTE",
        provider: "YAHOO",
        request: { selected: true },
        schemaVersion: 1,
      }).cacheKey,
    ).toMatch(/^[0-9a-f]{64}$/);
  });

  it("serves a fresh cache hit without another provider request", async () => {
    const { provider, service } = harness();
    const spy = vi.spyOn(provider, "getQuotes");
    expect((await service.execute(quoteRequest)).cache.state).toBe("FRESH");
    expect((await service.execute(quoteRequest)).cache.state).toBe("CACHED");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("coalesces equivalent concurrent misses into one provider request", async () => {
    const { provider, service } = harness();
    const original = provider.getQuotes.bind(provider);
    const spy = vi.spyOn(provider, "getQuotes").mockImplementation(async (...arguments_) => {
      await Promise.resolve();
      return original(...arguments_);
    });

    const [left, right] = await Promise.all([
      service.execute(quoteRequest),
      service.execute({ assets: [...quoteRequest.assets], capability: "QUOTE" }),
    ]);
    expect(left.data).not.toBeNull();
    expect(right.data).not.toBeNull();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("uses at most two attempts for retryable failures", async () => {
    const { provider, service } = harness();
    const success = provider.getQuotes.bind(provider);
    const failure = new MarketDataProviderError({
      code: "NETWORK",
      occurredAt: "2026-07-14T00:00:00.000Z",
      provider: "FIXTURE",
      retryable: true,
      retryAfterSeconds: null,
      safeMessage: "Temporary provider network failure.",
    });
    const spy = vi
      .spyOn(provider, "getQuotes")
      .mockRejectedValueOnce(failure)
      .mockImplementation(success);

    expect((await service.execute(quoteRequest)).data).not.toBeNull();
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("preserves a stale successful payload after a non-retryable failure", async () => {
    const { advance, cache, provider, service } = harness();
    const first = await service.execute(quoteRequest, { ttlMs: 1 });
    advance(2);
    vi.spyOn(provider, "getQuotes").mockRejectedValue(
      new MarketDataProviderError({
        code: "UPSTREAM_RESPONSE_CHANGED",
        occurredAt: "2026-07-14T00:00:00.002Z",
        provider: "FIXTURE",
        retryable: false,
        retryAfterSeconds: null,
        safeMessage: "Provider response validation failed.",
      }),
    );

    const stale = await service.execute(quoteRequest, { allowStale: true, ttlMs: 1 });
    expect(stale.data).toEqual(first.data);
    expect(stale.cache).toMatchObject({
      lastFailure: { code: "UPSTREAM_RESPONSE_CHANGED" },
      state: "STALE",
    });
    expect([...cache.records.values()][0]).toMatchObject({ payload: expect.any(Array) });
  });

  it("preserves a stale quote when a provider returns only per-symbol failures", async () => {
    const { advance, cache, provider, service } = harness();
    const first = await service.execute(quoteRequest, { ttlMs: 1 });
    advance(2);
    vi.spyOn(provider, "getQuotes").mockResolvedValue(
      new Map([
        [
          "AAPL",
          {
            ok: false,
            failure: {
              code: "NETWORK",
              occurredAt: "2026-07-14T00:00:00.002Z",
              provider: "FIXTURE",
              retryable: true,
              retryAfterSeconds: null,
              safeMessage: "The fixture provider is temporarily unavailable.",
            },
          },
        ],
      ]),
    );

    const stale = await service.execute(quoteRequest, { allowStale: true, ttlMs: 1 });
    expect(stale.data).toEqual(first.data);
    expect(stale.cache).toMatchObject({
      lastFailure: { code: "NETWORK", provider: "FIXTURE" },
      state: "STALE",
    });
    expect([...cache.records.values()][0]?.payload).toEqual(
      expect.arrayContaining([
        expect.arrayContaining(["AAPL", expect.objectContaining({ ok: true })]),
      ]),
    );
  });

  it("refuses to cache data labelled as a different provider", async () => {
    const { cache, provider, service } = harness();
    const fixtureQuote = recordedFixtureDataset.quotes.AAPL;
    if (fixtureQuote === undefined) throw new Error("The AAPL fixture quote is required.");
    vi.spyOn(provider, "getQuotes").mockResolvedValue(
      new Map([
        [
          "AAPL",
          {
            ok: true,
            value: {
              ...fixtureQuote,
              provider: "YAHOO",
            },
          },
        ],
      ]),
    );

    const result = await service.execute(quoteRequest);
    expect(result).toMatchObject({
      cache: { lastFailure: { code: "UNKNOWN", provider: "FIXTURE" }, state: "UNAVAILABLE" },
      data: null,
    });
    expect([...cache.records.values()][0]?.payload).toBeNull();
  });

  it("deletes a fresh cache payload labelled as a different provider instead of returning it", async () => {
    const now = Date.parse("2026-07-14T00:00:00.000Z");
    const { cache, provider, service } = harness(now);
    const fixtureQuote = recordedFixtureDataset.quotes.AAPL;
    if (fixtureQuote === undefined) throw new Error("The AAPL fixture quote is required.");
    const key = createMarketDataCacheKey({
      canonicalSymbol: "AAPL",
      kind: "QUOTE",
      provider: "FIXTURE",
      request: { assets: quoteRequest.assets },
      schemaVersion: 1,
    });
    await cache.putSuccess({
      fetchedAtMs: now,
      freshUntilMs: now + 60_000,
      key,
      payload: [
        [
          "AAPL",
          {
            ok: true,
            value: {
              ...fixtureQuote,
              provider: "YAHOO",
            },
          },
        ],
      ],
    });
    const spy = vi.spyOn(provider, "getQuotes").mockRejectedValue(
      new MarketDataProviderError({
        code: "NO_DATA",
        occurredAt: "2026-07-14T00:00:00.000Z",
        provider: "FIXTURE",
        retryable: false,
        retryAfterSeconds: null,
        safeMessage: "The fixture provider has no quote.",
      }),
    );

    const result = await service.execute(quoteRequest);

    expect(result).toMatchObject({
      cache: { lastFailure: { code: "NO_DATA", provider: "FIXTURE" }, state: "UNAVAILABLE" },
      data: null,
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(cache.records.get(key.cacheKey)?.payload).toBeNull();
  });

  it("applies failure cooldown and does not replay provider attempts", async () => {
    const { provider, service } = harness();
    const failure = new MarketDataProviderError({
      code: "NETWORK",
      occurredAt: "2026-07-14T00:00:00.000Z",
      provider: "FIXTURE",
      retryable: true,
      retryAfterSeconds: null,
      safeMessage: "Temporary provider network failure.",
    });
    const spy = vi.spyOn(provider, "getQuotes").mockRejectedValue(failure);

    expect((await service.execute(quoteRequest)).data).toBeNull();
    expect((await service.execute(quoteRequest)).data).toBeNull();
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("rejects invalid TTL policy before calling a provider", async () => {
    const { provider, service } = harness();
    const spy = vi.spyOn(provider, "getQuotes");

    await expect(service.execute(quoteRequest, { ttlMs: -1 })).rejects.toThrow(/TTL/i);
    expect(spy).not.toHaveBeenCalled();
  });
});
