import { describe, expect, it, vi } from "vitest";

import { createLedgerHandlers } from "@/app/api/v1/ledger-events/handlers";
import { createPlanningHandlers } from "@/app/api/v1/planning/handlers";
import { createPortfolioHandlers } from "@/app/api/v1/portfolio/handlers";
import { createPreferencesHandlers } from "@/app/api/v1/preferences/handlers";
import { createWatchlistHandlers } from "@/app/api/v1/watchlist/handlers";

const ORIGIN = "http://127.0.0.1:3000";
const ASSET_ID = "11111111-1111-4111-8111-111111111111";
const MEMBERSHIP_ID = "44444444-4444-4444-8444-444444444444";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const TARGET_ID = "33333333-3333-4333-8333-333333333333";
const NOW = "2026-07-14T00:00:00.000Z";

function request(
  path: string,
  options: {
    readonly method?: string;
    readonly body?: unknown;
    readonly headers?: Readonly<Record<string, string>>;
    readonly origin?: string;
  } = {},
): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: options.method ?? "GET",
    headers: {
      host: "127.0.0.1:3000",
      ...(options.body === undefined ? {} : { "content-type": "application/json" }),
      ...(options.method === undefined || options.method === "GET"
        ? {}
        : {
            origin: options.origin ?? ORIGIN,
            "sec-fetch-site": "same-origin",
          }),
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

const watchlist = {
  items: [],
  version: 1,
  updatedAt: NOW,
};

describe("local user-domain route handlers", () => {
  it("serves no-store watchlist data and applies optimistic complete reorders", async () => {
    const read = vi.fn(() => watchlist);
    const reorder = vi.fn(() => ({ ...watchlist, version: 2 }));
    const handlers = createWatchlistHandlers({
      service: {
        read,
        add: vi.fn(),
        remove: vi.fn(),
        reorder,
      },
    });
    const getResponse = await handlers.get(request("/api/v1/watchlist"));
    const etag = getResponse.headers.get("etag")!;
    expect(getResponse.headers.get("cache-control")).toBe("no-store");
    expect(await getResponse.json()).toMatchObject({ data: watchlist });

    const updated = await handlers.reorder(
      request("/api/v1/watchlist/order", {
        method: "PUT",
        headers: { "if-match": etag },
        body: { assetIds: [] },
      }),
    );
    expect(updated.status).toBe(200);
    expect(reorder).toHaveBeenCalledWith([]);

    const stale = await handlers.reorder(
      request("/api/v1/watchlist/order", {
        method: "PUT",
        headers: { "if-match": '"stale"' },
        body: { assetIds: [] },
      }),
    );
    expect(stale.status).toBe(412);
    expect(await stale.json()).toMatchObject({ error: { code: "VERSION_CONFLICT" } });
  });

  it("keeps Watchlist ETags stable across volatile quote/metadata changes and rejects membership changes", async () => {
    const membership = {
      membershipId: MEMBERSHIP_ID,
      asset: { id: ASSET_ID, name: "Apple Inc.", version: 1 },
      order: 0,
      addedAt: NOW,
      quote: { cache: { ageSeconds: 1, state: "FRESH" }, data: { regularMarketPrice: "200" } },
    };
    let current = { items: [membership], version: 10, updatedAt: NOW };
    const reorder = vi.fn(() => current);
    const handlers = createWatchlistHandlers({
      service: { read: () => current, add: vi.fn(), remove: vi.fn(), reorder },
    });

    const first = await handlers.get(request("/api/v1/watchlist"));
    const firstEtag = first.headers.get("etag")!;
    current = {
      items: [
        {
          ...membership,
          asset: { ...membership.asset, name: "Apple", version: 99 },
          quote: {
            cache: { ageSeconds: 90, state: "CACHED" },
            data: { regularMarketPrice: "201" },
          },
        },
      ],
      version: 10,
      updatedAt: "2026-07-14T00:01:30.000Z",
    };
    const afterQuoteRefresh = await handlers.get(request("/api/v1/watchlist"));
    expect(afterQuoteRefresh.headers.get("etag")).toBe(firstEtag);

    const reordered = await handlers.reorder(
      request("/api/v1/watchlist/order", {
        method: "PUT",
        headers: { "if-match": firstEtag },
        body: { assetIds: [ASSET_ID] },
      }),
    );
    expect(reordered.status).toBe(200);

    current = {
      ...current,
      items: [{ ...current.items[0]!, membershipId: "55555555-5555-4555-8555-555555555555" }],
      version: 11,
    };
    const staleMembership = await handlers.reorder(
      request("/api/v1/watchlist/order", {
        method: "PUT",
        headers: { "if-match": firstEtag },
        body: { assetIds: [ASSET_ID] },
      }),
    );
    expect(staleMembership.status).toBe(412);
    expect(reorder).toHaveBeenCalledTimes(1);
  });

  it("adds and idempotently removes watchlist membership with same-origin enforcement", async () => {
    const add = vi.fn(() => ({ item: { asset: { id: ASSET_ID } }, created: true }));
    const remove = vi.fn(() => true);
    const handlers = createWatchlistHandlers({
      service: { read: () => watchlist, add, remove, reorder: () => watchlist },
    });
    const added = await handlers.add(
      request("/api/v1/watchlist/items", {
        method: "POST",
        body: { assetId: ASSET_ID },
      }),
    );
    expect(added.status).toBe(201);
    expect(add).toHaveBeenCalledWith(ASSET_ID);

    const current = await handlers.get(request("/api/v1/watchlist"));
    const removed = await handlers.remove(
      request(`/api/v1/watchlist/items/${ASSET_ID}`, {
        method: "DELETE",
        headers: { "if-match": current.headers.get("etag")! },
      }),
      ASSET_ID,
    );
    expect(removed.status).toBe(204);
    expect(remove).toHaveBeenCalledWith(ASSET_ID);

    add.mockClear();
    const forbidden = await handlers.add(
      request("/api/v1/watchlist/items", {
        method: "POST",
        body: { assetId: ASSET_ID },
        origin: "https://attacker.test",
      }),
    );
    expect(forbidden.status).toBe(403);
    expect(add).not.toHaveBeenCalled();
  });

  it("forwards only the requested visible assets to the Watchlist refresh boundary", async () => {
    const refresh = vi.fn(async () => ({
      outcomes: [{ assetId: ASSET_ID, section: "QUOTE", outcome: "REFRESHED" }],
    }));
    const handlers = createWatchlistHandlers({
      service: { read: () => watchlist, add: vi.fn(), remove: vi.fn(), reorder: vi.fn() },
      refreshService: { refresh },
    });

    const response = await handlers.refresh(
      request("/api/v1/watchlist/refresh", {
        method: "POST",
        body: { visibleAssetIds: [ASSET_ID] },
      }),
    );

    expect(response.status).toBe(200);
    expect(refresh).toHaveBeenCalledWith([ASSET_ID]);
    expect(await response.json()).toMatchObject({
      data: { outcomes: [{ assetId: ASSET_ID, section: "QUOTE", outcome: "REFRESHED" }] },
    });
  });

  it("returns the exact position detail shape and validates portfolio base currency", async () => {
    const position = { asset: { id: ASSET_ID }, quantity: "1" };
    const handlers = createPortfolioHandlers({
      portfolio: {
        read: vi.fn(() => ({ positions: [position] })),
        getPosition: vi.fn(() => position),
      },
      ledger: { list: vi.fn(() => ({ events: [{ id: EVENT_ID }] })) },
      planning: {
        getThesis: vi.fn(() => null),
        listTargets: vi.fn(() => [{ id: TARGET_ID }]),
      },
    });
    const portfolioResponse = await handlers.getPortfolio(
      request("/api/v1/portfolio?baseCurrency=USD"),
    );
    expect(portfolioResponse.status).toBe(200);
    const detail = await handlers.getPosition(request(`/api/v1/positions/${ASSET_ID}`), ASSET_ID);
    expect(await detail.json()).toMatchObject({
      data: {
        position,
        ledger: [{ id: EVENT_ID }],
        thesis: null,
        targets: [{ id: TARGET_ID }],
      },
    });
    const invalid = await handlers.getPortfolio(request("/api/v1/portfolio?baseCurrency=usd"));
    expect(invalid.status).toBe(400);
  });

  it("requires a bounded idempotency key and replays ledger-create service results", async () => {
    const list = vi.fn(() => ({ assetId: ASSET_ID, events: [], version: 1 }));
    const create = vi.fn(() => ({
      statusCode: 201,
      replayed: false,
      response: {
        event: { id: EVENT_ID },
        position: { asset: { id: ASSET_ID } },
        watchlistMembershipAdded: true,
      },
    }));
    const handlers = createLedgerHandlers({
      service: {
        list,
        readEvent: vi.fn(),
        create,
        update: vi.fn(),
        delete: vi.fn(),
      },
    });
    const body = {
      eventType: "BUY",
      quantity: "1",
      unitPrice: "10",
      currency: "USD",
      fees: "0",
      effectiveAt: NOW,
      noteMarkdown: null,
    };
    const missing = await handlers.create(
      request(`/api/v1/positions/${ASSET_ID}/ledger-events`, { method: "POST", body }),
      ASSET_ID,
    );
    expect(missing.status).toBe(400);

    const created = await handlers.create(
      request(`/api/v1/positions/${ASSET_ID}/ledger-events`, {
        method: "POST",
        headers: { "idempotency-key": "ledger-create-key-0001" },
        body,
      }),
      ASSET_ID,
    );
    expect(created.status).toBe(201);
    expect(create).toHaveBeenCalledWith(ASSET_ID, body, "ledger-create-key-0001");
  });

  it("enforces ledger If-Match and destructive confirmation before mutation", async () => {
    const audit = {
      quantityBefore: "150",
      quantityChange: "-30",
      quantityAfter: "120",
      costBasisBefore: "1700",
      costBasisChange: "-340",
      costBasisAfter: "1360",
      averageCostBefore: "11.333333333333333333333333333333333333333333333333",
      averageCostAfter: "11.333333333333333333333333333333333333333333333333",
      netProceeds: "450",
      soldCostBasis: "340",
      realizedChange: "110",
      realizedAfter: "110",
    };
    const listData = { assetId: ASSET_ID, events: [{ id: EVENT_ID, audit }], version: 1 };
    const readEvent = vi.fn(() => ({
      event: { id: EVENT_ID },
      updatedAt: NOW,
      list: listData,
    }));
    const update = vi.fn(() => ({
      event: { id: EVENT_ID },
      position: {},
      watchlistMembershipAdded: false,
    }));
    const remove = vi.fn(() => ({ deletedEventId: EVENT_ID, position: null }));
    const handlers = createLedgerHandlers({
      service: { list: () => listData, readEvent, create: vi.fn(), update, delete: remove },
    });
    const listed = await handlers.list(
      request(`/api/v1/positions/${ASSET_ID}/ledger-events`),
      ASSET_ID,
    );
    expect(listed.headers.get("cache-control")).toBe("no-store");
    expect(listed.headers.get("etag")).not.toBeNull();
    expect(await listed.json()).toMatchObject({
      data: { events: [{ id: EVENT_ID, audit }] },
    });
    const sameList = await handlers.list(
      request(`/api/v1/positions/${ASSET_ID}/ledger-events`),
      ASSET_ID,
    );
    expect(sameList.headers.get("etag")).toBe(listed.headers.get("etag"));
    const eventInput = {
      eventType: "SELL",
      quantity: "1",
      unitPrice: "10",
      currency: "USD",
      fees: "0",
      effectiveAt: NOW,
      noteMarkdown: null,
    };
    const patched = await handlers.update(
      request(`/api/v1/ledger-events/${EVENT_ID}`, {
        method: "PATCH",
        headers: { "if-match": listed.headers.get("etag")! },
        body: eventInput,
      }),
      EVENT_ID,
    );
    expect(patched.status).toBe(200);

    const unconfirmed = await handlers.remove(
      request(`/api/v1/ledger-events/${EVENT_ID}`, {
        method: "DELETE",
        headers: { "if-match": listed.headers.get("etag")! },
      }),
      EVENT_ID,
    );
    expect(unconfirmed.status).toBe(400);
    expect(remove).not.toHaveBeenCalled();
  });

  it("patches preferences only with the ETag from the corresponding read", async () => {
    const current = { theme: "SYSTEM", baseCurrency: "SGD", updatedAt: NOW, version: 1 };
    const update = vi.fn(() => ({ ...current, theme: "DARK", version: 2 }));
    const handlers = createPreferencesHandlers({
      service: { get: () => current, update },
    });
    const getResponse = await handlers.get(request("/api/v1/preferences"));
    const patched = await handlers.patch(
      request("/api/v1/preferences", {
        method: "PATCH",
        headers: { "if-match": getResponse.headers.get("etag")! },
        body: { theme: "DARK" },
      }),
    );
    expect(patched.status).toBe(200);
    expect(update).toHaveBeenCalledWith({ theme: "DARK" });
  });

  it("serves and mutates thesis/targets with exact optimistic resource checks", async () => {
    const thesis = { id: EVENT_ID, assetId: ASSET_ID, entryRationaleMarkdown: "Core" };
    const target = { id: TARGET_ID, assetId: ASSET_ID, status: "ACTIVE" };
    const getThesis = vi.fn(() => thesis);
    const getTarget = vi.fn(() => target);
    const handlers = createPlanningHandlers({
      service: {
        getThesis,
        saveThesis: vi.fn(() => ({ thesis, created: false })),
        deleteThesis: vi.fn(),
        listTargets: vi.fn(() => [target]),
        getTarget,
        createTarget: vi.fn(() => target),
        updateTarget: vi.fn(() => ({ ...target, status: "MET" })),
        deleteTarget: vi.fn(() => true),
      },
    });
    const read = await handlers.getThesis(
      request(`/api/v1/positions/${ASSET_ID}/thesis`),
      ASSET_ID,
    );
    const input = {
      entryRationaleMarkdown: "Core",
      fundamentalThesisMarkdown: null,
      technicalSetupMarkdown: null,
      risksMarkdown: null,
      intendedHoldingPeriod: null,
      exitConditionsMarkdown: null,
      invalidationConditionsMarkdown: null,
      reviewDate: null,
    };
    const saved = await handlers.putThesis(
      request(`/api/v1/positions/${ASSET_ID}/thesis`, {
        method: "PUT",
        headers: { "if-match": read.headers.get("etag")! },
        body: input,
      }),
      ASSET_ID,
    );
    expect(saved.status).toBe(200);

    const targets = await handlers.listTargets(
      request(`/api/v1/positions/${ASSET_ID}/targets`),
      ASSET_ID,
    );
    expect(await targets.json()).toMatchObject({ data: [{ id: TARGET_ID }] });
  });
});
