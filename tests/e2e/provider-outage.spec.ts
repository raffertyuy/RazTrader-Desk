import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

import { installFunctionalAppRoutes } from "./support/functional-app-fixture";
import {
  expectNoHorizontalOverflow,
  fixtureAssetId,
  monitorBrowserProblems,
} from "./support/local-app-fixture";

const providerIssue = "Provider unavailable; retained only eligible local evidence.";
const refreshFailure =
  "Market data provider unavailable. Prior eligible local evidence remains visible.";

function watchlistNavigation(page: Page): Locator {
  return page.getByRole("navigation", { name: "Watchlist navigation" });
}

function watchlistRow(page: Page, symbol: string): Locator {
  return watchlistNavigation(page).getByRole("link", {
    name: new RegExp(`^${symbol}\\b`, "i"),
  });
}

function watchlistLink(page: Page, symbol: string): Locator {
  return watchlistRow(page, symbol);
}

async function fulfillProviderFailure(route: Route): Promise<void> {
  await route.fulfill({
    status: 503,
    contentType: "application/json; charset=utf-8",
    headers: { "cache-control": "no-store" },
    body: JSON.stringify({
      error: {
        code: "MARKET_DATA_UNAVAILABLE",
        message: refreshFailure,
        status: 503,
        requestId: "88888888-8888-4888-8888-888888888888",
        retryable: true,
        retryAfterSeconds: 30,
        issues: [],
      },
    }),
  });
}

test("fresh, stale provider-error, and unavailable rows retain explicit evidence", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The provider-outage journey runs once in desktop Chromium.",
  );
  await installFunctionalAppRoutes(page);
  let failSelectedResource = true;
  await page.route(`**/api/v1/assets/${fixtureAssetId}`, async (route) => {
    if (failSelectedResource) {
      await fulfillProviderFailure(route);
      return;
    }
    await route.fallback();
  });
  await page.route("**/api/v1/watchlist/refresh", fulfillProviderFailure);
  const problems = monitorBrowserProblems(page);

  await page.goto("/watchlist");
  await expect(page).toHaveURL(`/watchlist/${fixtureAssetId}`);
  await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(true);
  await expect(page.getByRole("complementary", { name: "Market navigator" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Portfolio navigation" })).toBeVisible();
  await expect(watchlistNavigation(page)).toBeVisible();
  await expect(watchlistLink(page, "MSFT")).toHaveAttribute("aria-current", "page");

  const selectedReadError = page.getByRole("region", { name: "Workspace read error" });
  await expect(selectedReadError).toContainText("Local workspace temporarily unavailable");
  await expect(selectedReadError).toContainText("No unavailable value was replaced with zero.");
  await expect(watchlistNavigation(page).getByRole("button", { name: "Refresh" })).toBeEnabled();
  failSelectedResource = false;
  await selectedReadError.getByRole("button", { name: "Try again" }).click();
  await expect(
    page
      .getByRole("region", { name: "Market workspace detail" })
      .getByRole("heading", { level: 1, name: "MSFT" }),
  ).toBeVisible();
  await expect(watchlistLink(page, "MSFT")).toHaveAttribute("aria-current", "page");

  const fresh = watchlistRow(page, "MSFT");
  await expect(fresh).toContainText("448.37 USD");
  await expect(fresh).toContainText("Fixture · Fresh · Regular");
  await expect(fresh.locator('[title*="Source Recorded fixture"]')).toBeVisible();

  const stale = watchlistRow(page, "CFA");
  await stale.scrollIntoViewIfNeeded();
  await expect(stale).toContainText("Fixture · Stale · Closed · Provider issue");
  await expect(
    stale.locator('[title*="Source Recorded fixture · persisted local cache"]'),
  ).toBeVisible();
  const staleLink = watchlistLink(page, "CFA");
  const staleHref = await staleLink.getAttribute("href");
  expect(staleHref).toMatch(/^\/watchlist\/[0-9a-f-]{36}$/i);
  if (staleHref === null) throw new Error("The CFA navigator row has no research route.");
  await staleLink.click();
  await expect(page).toHaveURL(staleHref);
  await expect(watchlistLink(page, "CFA")).toHaveAttribute("aria-current", "page");
  const staleContext = page.getByRole("region", { name: "Quote and provenance" });
  await expect(staleContext).toContainText("Source observation");
  await expect(staleContext).toContainText("Last success");
  await expect(staleContext).toContainText("Recorded fixture · persisted local cache");
  await expect(staleContext.getByLabel("Last success: 2026-07-13T08:00:00.000Z")).toBeVisible();
  await expect(staleContext).toContainText(providerIssue);

  const unavailable = watchlistRow(page, "SPY");
  await unavailable.scrollIntoViewIfNeeded();
  await expect.poll(async () => unavailable.getByLabel("Unavailable").count()).toBeGreaterThan(0);
  await expect(unavailable).toContainText("Fixture · Unavailable · Unknown · Provider issue");
  await expect(
    unavailable.locator('[title*="Source Recorded fixture · no successful quote"]'),
  ).toBeVisible();
  await expect(unavailable).not.toContainText(/\b0(?:\.0+)?(?:\s+USD|%)/u);
  await watchlistLink(page, "SPY").click();
  await expect(watchlistLink(page, "SPY")).toHaveAttribute("aria-current", "page");
  const unavailableQuote = page.getByRole("region", { name: "Quote and provenance" });
  await expect(unavailableQuote.getByText("Unavailable", { exact: true }).first()).toBeVisible();
  await expect(unavailableQuote).not.toContainText(/\b0(?:\.0+)?(?:\s+USD|%)/u);
  await expect(page.getByRole("contentinfo", { name: "Workspace status" })).toContainText(
    "Market data provider degraded",
  );
  await expectNoHorizontalOverflow(page, "degraded market workspace");

  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: refreshFailure })).toBeVisible();
  await expect(unavailable.getByLabel("Unavailable").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh", exact: true })).toBeEnabled();
  await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(true);
  expect(problems.consoleErrors.length).toBeGreaterThanOrEqual(2);
  expect(problems.consoleErrors).toEqual(
    expect.arrayContaining([
      expect.stringContaining("503 (Service Unavailable)"),
      expect.stringContaining("503 (Service Unavailable)"),
    ]),
  );
  for (const consoleError of problems.consoleErrors) {
    expect(consoleError).toContain("503 (Service Unavailable)");
  }
  expect(problems.pageErrors).toEqual([]);
  expect(problems.failedRequests).toEqual([]);
});
