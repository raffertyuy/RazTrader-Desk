import { expect, test, type Page } from "@playwright/test";

import { tableLayoutStorageKey } from "@/components/ui/table-layout";

import {
  installFunctionalAppRoutes,
  type FunctionalAppFixture,
} from "./support/functional-app-fixture";
import { monitorBrowserProblems } from "./support/local-app-fixture";

const appleAssetId = "33333333-3333-4333-8333-333333333333";
const watchlistLayoutKey = tableLayoutStorageKey("watchlist");

function watchlistTable(page: Page) {
  return page.getByRole("table", { name: "Watchlist comparison" });
}

function rowForSymbol(page: Page, symbol: string) {
  const table = watchlistTable(page);
  return table
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: new RegExp(`^${symbol}\\b`, "i") }) })
    .first();
}

function mutations(fixture: FunctionalAppFixture) {
  return fixture.requests.filter(
    (request) => request.method !== "GET" && request.method !== "HEAD",
  );
}

test("the routed desktop Watchlist preserves dense comparison, provenance, and canonical mutations", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The canonical desktop acceptance flow runs once at the supported 1280x720 viewport.",
  );
  const fixture = await installFunctionalAppRoutes(page);
  const problems = monitorBrowserProblems(page);

  await page.goto("/watchlist");
  await expect(page).toHaveURL("/watchlist");
  await expect(page).toHaveTitle("RazTrader Desk");
  await expect(
    page
      .getByRole("navigation", { name: "Primary workspace" })
      .getByText("RazTrader Desk", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Watchlist" })).toBeVisible();

  const table = watchlistTable(page);
  for (const column of [
    /asset/i,
    /market/i,
    /currency/i,
    /last price/i,
    /regular move/i,
    /extended/i,
    /data status/i,
    /actions/i,
  ]) {
    await expect(table.getByRole("columnheader", { name: column })).toBeVisible();
  }
  await expect
    .poll(async () => (await table.getByRole("row").count()) - 1)
    .toBeGreaterThanOrEqual(10);

  const dataStatusHeader = table.getByRole("columnheader", { name: /data status/i });
  const actionsHeader = table.getByRole("columnheader", { name: "Actions" });
  const scrollRegion = page.getByRole("region", {
    name: "Watchlist comparison scrollable table",
  });
  const [dataStatusBox, actionsBox] = await Promise.all([
    dataStatusHeader.boundingBox(),
    actionsHeader.boundingBox(),
  ]);
  expect(dataStatusBox).not.toBeNull();
  expect(actionsBox).not.toBeNull();
  expect(dataStatusBox!.width).toBeGreaterThanOrEqual(300);
  expect(await scrollRegion.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  await scrollRegion.evaluate((node) => {
    node.scrollLeft = node.scrollWidth;
  });
  await expect.poll(() => scrollRegion.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
  const [scrolledDataStatusBox, scrolledActionsBox] = await Promise.all([
    dataStatusHeader.boundingBox(),
    actionsHeader.boundingBox(),
  ]);
  expect(scrolledDataStatusBox).not.toBeNull();
  expect(scrolledActionsBox).not.toBeNull();
  expect(scrolledDataStatusBox!.x).toBeLessThan(dataStatusBox!.x);
  expect(Math.abs(scrolledActionsBox!.x - actionsBox!.x)).toBeLessThanOrEqual(1);
  await scrollRegion.evaluate((node) => {
    node.scrollLeft = 0;
  });

  const extendedResize = table.getByRole("separator", { name: "Resize Extended column" });
  await expect(extendedResize).toHaveAttribute("aria-valuenow", "168");
  await extendedResize.focus();
  await extendedResize.press("Shift+ArrowRight");
  await expect(extendedResize).toHaveAttribute("aria-valuenow", "200");
  await expect
    .poll(() => page.evaluate((key) => window.localStorage.getItem(key), watchlistLayoutKey))
    .toContain('"extended":200');

  await page.reload();
  await expect(
    watchlistTable(page).getByRole("separator", { name: "Resize Extended column" }),
  ).toHaveAttribute("aria-valuenow", "200");
  await page.getByRole("button", { name: "Reset column widths" }).click();
  await expect(
    watchlistTable(page).getByRole("separator", { name: "Resize Extended column" }),
  ).toHaveAttribute("aria-valuenow", "168");
  await expect
    .poll(() => page.evaluate((key) => window.localStorage.getItem(key), watchlistLayoutKey))
    .toBeNull();

  await page.evaluate(
    ({ key }) => window.localStorage.setItem(key, '{"version":1,"widths":{"extended":"wide"}}'),
    { key: watchlistLayoutKey },
  );
  await page.reload();
  await expect(
    watchlistTable(page).getByRole("separator", { name: "Resize Extended column" }),
  ).toHaveAttribute("aria-valuenow", "168");

  const microsoft = rowForSymbol(page, "MSFT");
  await expect(microsoft.getByRole("link", { name: /^MSFT\b/i })).toHaveAttribute(
    "href",
    "/watchlist/11111111-1111-4111-8111-111111111111",
  );
  await expect(microsoft).toContainText("Microsoft Corporation");
  await expect(microsoft).not.toContainText("Name unavailable");
  await expect(microsoft).toContainText("448.37 USD");
  await expect(microsoft).toContainText("REGULAR");
  await expect(microsoft).toContainText("Recorded fixture");
  await expect(microsoft).toContainText("2026-07-13T08:00:00.000Z");
  await expect(microsoft).toContainText("FRESH");
  const microsoftProvenance = microsoft.getByLabel("Market data provenance");
  await expect(microsoftProvenance).toContainText("Source Recorded fixture");
  await expect(microsoftProvenance).toContainText("Session REGULAR");
  await expect(
    microsoftProvenance.getByLabel("Source observation: 2026-07-13T08:00:00.000Z"),
  ).toBeVisible();

  await page.getByRole("button", { name: "Find asset" }).click();
  let search = page.getByRole("dialog", { name: "Find an asset" });
  await search.getByRole("textbox", { name: "Symbol or company name" }).fill("MSFT");
  await expect(search.getByText(/Nasdaq Global Select Market.*US STOCK.*USD/)).toBeVisible();
  const mutationCountBeforeResearch = mutations(fixture).length;
  await search.getByRole("button", { name: "Open research" }).click();
  await expect(page).toHaveURL("/watchlist/11111111-1111-4111-8111-111111111111");
  const researchMutations = mutations(fixture).slice(mutationCountBeforeResearch);
  expect(researchMutations).toHaveLength(1);
  expect(researchMutations[0]).toMatchObject({
    method: "POST",
    pathname: "/api/v1/assets/resolve",
    body: { query: "MSFT", providerSymbol: "MSFT", marketHint: "US" },
  });

  await page.goBack();
  await expect(page).toHaveURL("/watchlist");
  await page.getByRole("button", { name: "Find asset" }).click();
  search = page.getByRole("dialog", { name: "Find an asset" });
  await search.getByRole("textbox", { name: "Symbol or company name" }).fill("Apple");
  await expect(search.getByText("AAPL", { exact: true })).toBeVisible();
  await expect(search.getByText(/Nasdaq Global Select Market.*US STOCK.*USD/)).toBeVisible();
  await search.getByRole("button", { name: "Add to Watchlist" }).click();

  await expect(rowForSymbol(page, "AAPL")).toBeVisible();
  await expect.poll(() => fixture.watchlistSymbols()).toContain("AAPL");
  expect(
    fixture.requests.some(
      (request) =>
        request.method === "POST" &&
        request.pathname === "/api/v1/assets/resolve" &&
        JSON.stringify(request.body).includes('"query":"Apple"') &&
        JSON.stringify(request.body).includes('"providerSymbol":"AAPL"'),
    ),
  ).toBe(true);
  expect(
    fixture.requests.some(
      (request) =>
        request.method === "POST" &&
        request.pathname === "/api/v1/watchlist/items" &&
        JSON.stringify(request.body).includes(appleAssetId),
    ),
  ).toBe(true);
  expect(
    fixture.requests.some(
      (request) => request.pathname.includes("ledger") && request.method !== "GET",
    ),
  ).toBe(false);

  const symbolsBeforeMove = fixture.watchlistSymbols();
  let releaseConflictingMove!: () => void;
  const conflictingMoveReleased = new Promise<void>((resolve) => {
    releaseConflictingMove = resolve;
  });
  let firstMove = true;
  let conflictingMoveStarted = false;
  await page.route("**/api/v1/watchlist/order", async (route) => {
    if (!firstMove) {
      await route.fallback();
      return;
    }
    firstMove = false;
    conflictingMoveStarted = true;
    await conflictingMoveReleased;
    await route.fulfill({
      status: 412,
      contentType: "application/json",
      body: JSON.stringify({
        error: {
          code: "PRECONDITION_FAILED",
          message: "The Watchlist membership changed.",
          status: 412,
          issues: [],
        },
      }),
    });
  });

  await page.getByRole("button", { name: "Move AAPL up" }).click();
  await expect.poll(() => conflictingMoveStarted).toBe(true);
  const moveButtons = watchlistTable(page).getByRole("button", { name: /^Move .+ (up|down)$/ });
  await expect.poll(() => moveButtons.count()).toBeGreaterThan(0);
  for (let index = 0; index < (await moveButtons.count()); index += 1) {
    await expect(moveButtons.nth(index)).toBeDisabled();
  }
  await expect(page.getByRole("status").filter({ hasText: /AAPL moved to position/i })).toHaveCount(
    0,
  );
  releaseConflictingMove();
  await expect(
    page.getByRole("alert").filter({ hasText: "The latest order was loaded; try again." }),
  ).toBeVisible();
  expect(fixture.watchlistSymbols()).toEqual(symbolsBeforeMove);
  await expect(page.getByRole("button", { name: "Move AAPL up" })).toBeEnabled();

  await page.getByRole("button", { name: "Move AAPL up" }).click();
  await expect.poll(() => fixture.watchlistSymbols()).not.toEqual(symbolsBeforeMove);
  await expect(
    page.getByRole("status").filter({ hasText: /AAPL moved to position/i }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Move AAPL down" }).click();
  await expect.poll(() => fixture.watchlistSymbols()).toEqual(symbolsBeforeMove);

  const sort = table.getByRole("button", { name: /sort by asset symbol ascending/i });
  await sort.click();
  await expect(
    table.getByRole("columnheader", { name: /sort by asset symbol descending/i }),
  ).toHaveAttribute("aria-sort", "ascending");
  await expect(table.getByRole("button", { name: /^Move / })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Manual order" })).toBeVisible();
  await page.getByRole("button", { name: "Manual order" }).click();
  await expect(table.getByRole("button", { name: /^Move / }).first()).toBeVisible();

  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Visible quotes refreshed." }),
  ).toBeVisible();

  await rowForSymbol(page, "AAPL")
    .getByRole("button", { name: "Remove AAPL from Watchlist" })
    .click();
  await expect(rowForSymbol(page, "AAPL")).toHaveCount(0);
  await expect(
    page.getByRole("status").filter({ hasText: /portfolio history was preserved/i }),
  ).toBeVisible();

  const reorder = fixture.requests.find(
    (request) => request.method === "PUT" && request.pathname === "/api/v1/watchlist/order",
  );
  const removal = fixture.requests.find(
    (request) =>
      request.method === "DELETE" && request.pathname === `/api/v1/watchlist/items/${appleAssetId}`,
  );
  expect(reorder?.headers["if-match"]).toMatch(/^"watchlist-/);
  expect(removal?.headers["if-match"]).toMatch(/^"watchlist-/);
  expect(
    fixture.requests.some(
      (request) => request.method === "POST" && request.pathname === "/api/v1/watchlist/refresh",
    ),
  ).toBe(true);
  expect(problems.consoleErrors).toEqual([expect.stringContaining("412 (Precondition Failed)")]);
  expect(problems.pageErrors).toEqual([]);
  expect(problems.failedRequests).toEqual([]);
});
