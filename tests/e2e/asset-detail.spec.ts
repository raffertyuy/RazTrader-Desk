import { expect, test, type Page } from "@playwright/test";

import { installFunctionalAppRoutes } from "./support/functional-app-fixture";
import {
  expectNoBrowserProblems,
  fixtureAssetId,
  monitorBrowserProblems,
} from "./support/local-app-fixture";

const nvidiaAssetId = "10000000-0000-4000-8000-000000000001";
const berkshireAssetId = "10000000-0000-4000-8000-000000000002";
const chartPath = `/api/v1/assets/${fixtureAssetId}/chart`;

function escaped(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function watchlistLink(page: Page, symbol: string) {
  return page
    .getByRole("navigation", { name: "Watchlist navigation" })
    .getByRole("region", { name: "Watchlist navigation items" })
    .getByRole("link", { name: new RegExp(`^${escaped(symbol)}\\b`, "i") });
}

test("routed asset research keeps matching identity, hierarchy, provenance, and refresh in the persistent frame", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The primary desktop acceptance flow runs once in Chromium.",
  );
  const fixture = await installFunctionalAppRoutes(page, {
    responseDelayByAssetId: {
      [fixtureAssetId]: 300,
      [nvidiaAssetId]: 300,
    },
  });
  const problems = monitorBrowserProblems(page);

  await page.goto(`/watchlist/${fixtureAssetId}`);
  const navigator = page.getByRole("complementary", { name: "Market navigator" });
  const portfolio = navigator.getByRole("navigation", { name: "Portfolio navigation" });
  const watchlist = navigator.getByRole("navigation", { name: "Watchlist navigation" });
  const detail = page.getByRole("region", { name: "Market workspace detail" });
  await expect(portfolio.getByRole("heading", { name: "Portfolio" })).toBeVisible();
  await expect(watchlist.getByRole("heading", { name: "Watchlist" })).toBeVisible();

  await watchlistLink(page, "NVDA").click();
  await expect(page).toHaveURL(`/watchlist/${nvidiaAssetId}`);
  await expect
    .poll(() =>
      fixture.requests.some(
        (request) =>
          request.method === "GET" && request.pathname === `/api/v1/assets/${nvidiaAssetId}`,
      ),
    )
    .toBe(true);
  const berkshire = watchlistLink(page, "BRK.B");
  await berkshire.focus();
  await berkshire.press("Enter");
  await expect(page).toHaveURL(`/watchlist/${berkshireAssetId}`);
  await expect(detail.getByRole("heading", { level: 1, name: "BRK.B" })).toBeVisible();
  await expect(detail.getByRole("region", { name: "BRK.B asset research" })).toBeVisible();
  await expect(berkshire).toHaveAttribute("aria-current", "page");
  await expect(navigator.locator('[aria-current="page"]')).toHaveCount(1);

  const microsoft = watchlistLink(page, "MSFT");
  await microsoft.focus();
  await microsoft.press("Enter");
  await expect(page).toHaveURL(`/watchlist/${fixtureAssetId}`);
  await expect(detail.getByRole("heading", { level: 1, name: "MSFT" })).toBeVisible();
  await expect(detail.getByRole("region", { name: "MSFT asset research" })).toBeVisible();
  await expect(microsoft).toHaveAttribute("aria-current", "page");
  await expect(navigator.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(detail.getByRole("link", { name: /^Back\b/i })).toHaveCount(0);
  await expect(detail.getByRole("button", { name: /^Back\b/i })).toHaveCount(0);

  for (const name of [
    "Quote and provenance",
    "Price chart",
    "Fundamentals",
    "Analyst targets",
    "Earnings",
    "Dividend history",
    "Market news",
  ]) {
    await expect(detail.getByRole("region", { name })).toBeVisible();
  }

  const quote = detail.getByRole("region", { name: "Quote and provenance" });
  await expect(quote).toContainText("448.37");
  await expect(quote).toContainText("USD");
  await expect(quote.getByLabel("Market data provenance")).toContainText("Recorded fixture");
  await expect(quote.getByLabel("Market data provenance")).toContainText("Fresh");
  await expect(quote.getByLabel("Market data provenance")).toContainText("REGULAR");
  await expect(quote.getByLabel("Source observation: 2026-07-13T08:00:00.000Z")).toBeVisible();
  await quote.getByText("Provenance details", { exact: true }).click();
  await expect(quote.getByLabel("Retrieved: 2026-07-13T08:00:00.000Z")).toBeVisible();
  await expect(quote.getByLabel("Last success: 2026-07-13T08:00:00.000Z")).toBeVisible();

  const chartValues = detail.getByText(/Chart values \(\d+ latest observations\)/u);
  await expect(chartValues.locator("xpath=..")).not.toHaveAttribute("open");
  await chartValues.focus();
  await chartValues.press("Enter");
  await expect(chartValues.locator("xpath=..")).toHaveAttribute("open");
  await expect(detail.getByRole("region", { name: "Chart values table" })).toBeVisible();

  for (const assetId of [fixtureAssetId, nvidiaAssetId, berkshireAssetId]) {
    expect(
      fixture.requests.some(
        (request) => request.method === "GET" && request.pathname === `/api/v1/assets/${assetId}`,
      ),
    ).toBe(true);
  }
  expect(
    fixture.requests.some((request) => request.method === "GET" && request.pathname === chartPath),
  ).toBe(true);
  expect(
    fixture.requests.some(
      (request) =>
        request.method === "GET" && request.pathname === `/api/v1/assets/${fixtureAssetId}/news`,
    ),
  ).toBe(true);

  await detail.getByRole("button", { name: "Refresh research" }).click();
  await expect
    .poll(() =>
      fixture.requests.find(
        (request) =>
          request.method === "POST" &&
          request.pathname === `/api/v1/assets/${fixtureAssetId}/refresh`,
      ),
    )
    .toMatchObject({
      body: {
        sections: [
          "QUOTE",
          "CHART",
          "FUNDAMENTALS",
          "DIVIDENDS",
          "ANALYST_TARGETS",
          "EARNINGS",
          "NEWS",
        ],
      },
    });
  await expect(quote).toContainText("Recorded fixture");
  expectNoBrowserProblems(problems);
});
