import { expect, test, type Page } from "@playwright/test";

import {
  installFunctionalAppRoutes,
  type FunctionalAppFixture,
} from "./support/functional-app-fixture";
import { expectNoBrowserProblems, monitorBrowserProblems } from "./support/local-app-fixture";

const appleAssetId = "33333333-3333-4333-8333-333333333333";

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
    "The canonical desktop acceptance flow runs once at 1440x900.",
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
    /session/i,
    /source observation/i,
    /freshness/i,
    /actions/i,
  ]) {
    await expect(table.getByRole("columnheader", { name: column })).toBeVisible();
  }
  await expect
    .poll(async () => (await table.getByRole("row").count()) - 1)
    .toBeGreaterThanOrEqual(10);

  const freshnessHeader = table.getByRole("columnheader", { name: "Freshness" });
  const actionsHeader = table.getByRole("columnheader", { name: "Actions" });
  const [freshnessBox, actionsBox] = await Promise.all([
    freshnessHeader.boundingBox(),
    actionsHeader.boundingBox(),
  ]);
  expect(freshnessBox).not.toBeNull();
  expect(actionsBox).not.toBeNull();
  expect(freshnessBox!.width).toBeGreaterThanOrEqual(280);
  expect(freshnessBox!.x + freshnessBox!.width).toBeLessThanOrEqual(actionsBox!.x + 1);

  const microsoft = rowForSymbol(page, "MSFT");
  await expect(microsoft.getByRole("link", { name: /^MSFT\b/i })).toHaveAttribute(
    "href",
    "/watchlist/11111111-1111-4111-8111-111111111111",
  );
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
  expect(mutations(fixture)).toHaveLength(mutationCountBeforeResearch);

  await page.goBack();
  await expect(page).toHaveURL("/watchlist");
  await page.getByRole("button", { name: "Find asset" }).click();
  search = page.getByRole("dialog", { name: "Find an asset" });
  await search.getByRole("textbox", { name: "Symbol or company name" }).fill("AAPL");
  await expect(search.getByText("AAPL", { exact: true })).toBeVisible();
  await expect(search.getByText(/Nasdaq Global Select Market.*US STOCK.*USD/)).toBeVisible();
  await search.getByRole("button", { name: "Add to Watchlist" }).click();

  await expect(rowForSymbol(page, "AAPL")).toBeVisible();
  await expect.poll(() => fixture.watchlistSymbols()).toContain("AAPL");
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
  await page.getByRole("button", { name: "Move AAPL up" }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => fixture.watchlistSymbols()).not.toEqual(symbolsBeforeMove);
  await expect(
    page.getByRole("status").filter({ hasText: /AAPL moved to position/i }),
  ).toBeVisible();

  const sort = table.getByRole("button", { name: /sort by asset symbol ascending/i });
  await sort.click();
  await expect(
    table.getByRole("columnheader", { name: /sort by asset symbol descending/i }),
  ).toHaveAttribute("aria-sort", "ascending");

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
  expectNoBrowserProblems(problems);
});
