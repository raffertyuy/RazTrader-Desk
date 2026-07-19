import { expect, test, type Page } from "@playwright/test";

import {
  installFunctionalAppRoutes,
  type FunctionalAppFixture,
} from "./support/functional-app-fixture";
import { fixtureAssetId, monitorBrowserProblems } from "./support/local-app-fixture";

const appleAssetId = "33333333-3333-4333-8333-333333333333";
const nvidiaAssetId = "10000000-0000-4000-8000-000000000001";
const berkshireAssetId = "10000000-0000-4000-8000-000000000002";

function escaped(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function marketNavigator(page: Page) {
  return page.getByRole("complementary", { name: "Market navigator" });
}

function watchlistNavigation(page: Page) {
  return marketNavigator(page).getByRole("navigation", { name: "Watchlist navigation" });
}

function watchlistLink(page: Page, symbol: string) {
  return watchlistNavigation(page)
    .getByRole("region", { name: "Watchlist navigation items" })
    .getByRole("link", { name: new RegExp(`^${escaped(symbol)}\\b`, "i") });
}

function mutations(fixture: FunctionalAppFixture) {
  return fixture.requests.filter(
    (request) => request.method !== "GET" && request.method !== "HEAD",
  );
}

test("the desktop Watchlist keeps both groups visible while selection and membership change in place", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The canonical desktop acceptance flow runs once at the supported 1280x720 viewport.",
  );
  const fixture = await installFunctionalAppRoutes(page);
  const problems = monitorBrowserProblems(page);
  const primaryRoute = `/watchlist/${fixtureAssetId}`;

  await page.goto("/watchlist");
  await expect(page).toHaveURL(primaryRoute);
  await expect(page).toHaveTitle("RazTrader Desk");

  const navigator = marketNavigator(page);
  const portfolio = navigator.getByRole("navigation", { name: "Portfolio navigation" });
  const watchlist = watchlistNavigation(page);
  const detail = page.getByRole("region", { name: "Market workspace detail" });
  await expect(portfolio.getByRole("heading", { name: "Portfolio" })).toBeVisible();
  await expect(watchlist.getByRole("heading", { name: "Watchlist" })).toBeVisible();
  await expect(portfolio.getByRole("link", { name: /^Overview\b/i })).toBeVisible();
  await expect(portfolio.getByRole("link", { name: /^MSFT\b/i })).toBeVisible();
  await expect(detail.getByRole("heading", { level: 1, name: "MSFT" })).toBeVisible();
  await expect(watchlistLink(page, "MSFT")).toHaveAttribute("aria-current", "page");
  await expect(navigator.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(detail.getByRole("link", { name: /^Back\b/i })).toHaveCount(0);
  await expect(detail.getByRole("button", { name: /^Back\b/i })).toHaveCount(0);

  await watchlistLink(page, "NVDA").click();
  await expect(page).toHaveURL(`/watchlist/${nvidiaAssetId}`);
  await expect(detail.getByRole("heading", { level: 1, name: "NVDA" })).toBeVisible();
  await expect(watchlistLink(page, "NVDA")).toHaveAttribute("aria-current", "page");

  const berkshire = watchlistLink(page, "BRK.B");
  await berkshire.focus();
  await berkshire.press("Enter");
  await expect(page).toHaveURL(`/watchlist/${berkshireAssetId}`);
  await expect(detail.getByRole("heading", { level: 1, name: "BRK.B" })).toBeVisible();
  await expect(berkshire).toHaveAttribute("aria-current", "page");
  await expect(navigator.locator('[aria-current="page"]')).toHaveCount(1);

  const microsoft = watchlistLink(page, "MSFT");
  await microsoft.focus();
  await microsoft.press("Enter");
  await expect(page).toHaveURL(primaryRoute);
  await expect(detail.getByRole("heading", { level: 1, name: "MSFT" })).toBeVisible();

  await watchlist.getByRole("button", { name: "Find", exact: true }).click();
  const search = page.getByRole("dialog", { name: "Find an asset" });
  await search.getByRole("textbox", { name: "Symbol or company name" }).fill("Apple");
  const appleResult = search.getByRole("article").filter({ hasText: "AAPL" });
  await expect(appleResult.getByText("AAPL", { exact: true })).toBeVisible();
  const mutationCountBeforeResearch = mutations(fixture).length;
  await appleResult.getByRole("button", { name: "Open research" }).click();

  await expect(page).toHaveURL(`/watchlist/${appleAssetId}`);
  await expect(detail.getByRole("heading", { level: 1, name: "AAPL" })).toBeVisible();
  await expect(detail.getByText("Not in Watchlist", { exact: true })).toBeVisible();
  await expect(detail.getByRole("button", { name: "Add to Watchlist" })).toBeVisible();
  await expect(navigator.locator('[aria-current="page"]')).toHaveCount(0);
  await expect(portfolio.getByRole("heading", { name: "Portfolio" })).toBeVisible();
  await expect(watchlist.getByRole("heading", { name: "Watchlist" })).toBeVisible();

  const researchMutations = mutations(fixture).slice(mutationCountBeforeResearch);
  expect(researchMutations).toHaveLength(1);
  expect(researchMutations[0]).toMatchObject({
    method: "POST",
    pathname: "/api/v1/assets/resolve",
    body: { query: "Apple", providerSymbol: "AAPL", marketHint: "US" },
  });

  await detail.getByRole("button", { name: "Add to Watchlist" }).click();
  await expect.poll(() => fixture.watchlistSymbols()).toContain("AAPL");
  await expect(detail.getByText("Watchlist member", { exact: true })).toBeVisible();
  await expect(watchlistLink(page, "AAPL")).toHaveAttribute("aria-current", "page");
  await expect(navigator.locator('[aria-current="page"]')).toHaveCount(1);

  const sort = watchlist.getByRole("button", { name: "Sort", exact: true });
  const manage = watchlist.getByRole("button", { name: "Manage", exact: true });
  await expect(sort).toHaveAttribute("title", "Current sort: Manual order");
  await sort.click();
  await expect(sort).toHaveAttribute("title", "Current sort: Symbol A to Z");
  await expect(manage).toBeDisabled();
  await sort.click();
  await expect(sort).toHaveAttribute("title", "Current sort: Symbol Z to A");
  await sort.click();
  await expect(sort).toHaveAttribute("title", "Current sort: Manual order");
  await expect(manage).toBeEnabled();
  await manage.click();
  await expect(manage).toHaveAttribute("aria-pressed", "true");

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

  const moveUp = watchlist.getByRole("button", { name: "Move AAPL up" });
  await moveUp.click();
  await expect.poll(() => conflictingMoveStarted).toBe(true);
  await expect(moveUp).toBeDisabled();
  releaseConflictingMove();
  await expect(
    watchlist.getByRole("alert").filter({
      hasText: "The Watchlist changed before reordering. The latest order was loaded; try again.",
    }),
  ).toBeVisible();
  expect(fixture.watchlistSymbols()).toEqual(symbolsBeforeMove);

  await expect(moveUp).toBeEnabled();
  await moveUp.click();
  await expect.poll(() => fixture.watchlistSymbols()).not.toEqual(symbolsBeforeMove);
  await expect(
    page.getByRole("status").filter({ hasText: "AAPL moved up in manual Watchlist order." }),
  ).toBeVisible();
  await watchlist.getByRole("button", { name: "Move AAPL down" }).click();
  await expect.poll(() => fixture.watchlistSymbols()).toEqual(symbolsBeforeMove);

  await watchlist.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Watchlist, active detail, and Portfolio context were refreshed." }),
  ).toBeVisible();

  await watchlist.getByRole("button", { name: "Remove AAPL from Watchlist" }).click();
  await expect.poll(() => fixture.watchlistSymbols()).not.toContain("AAPL");
  await expect(watchlistLink(page, "AAPL")).toHaveCount(0);
  await expect(detail.getByRole("heading", { level: 1, name: "AAPL" })).toBeVisible();
  await expect(detail.getByText("Not in Watchlist", { exact: true })).toBeVisible();
  await expect(detail.getByRole("button", { name: "Add to Watchlist" })).toBeVisible();
  await expect(page).toHaveURL(`/watchlist/${appleAssetId}`);
  await expect(microsoft).toBeFocused();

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
  expect(
    fixture.requests.some(
      (request) => request.pathname.includes("ledger") && request.method !== "GET",
    ),
  ).toBe(false);
  expect(problems.consoleErrors).toEqual([expect.stringContaining("412")]);
  expect(problems.pageErrors).toEqual([]);
  expect(problems.failedRequests).toEqual([]);
});
