import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

import { installFunctionalAppRoutes } from "./support/functional-app-fixture";
import { monitorBrowserProblems } from "./support/local-app-fixture";

const providerIssue = "Provider unavailable; retained only eligible local evidence.";
const refreshFailure =
  "Market data provider unavailable. Prior eligible local evidence remains visible.";

function watchlistTable(page: Page): Locator {
  return page.getByRole("table", { name: "Watchlist comparison" });
}

function watchlistRow(page: Page, symbol: string): Locator {
  return watchlistTable(page)
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: new RegExp(`^${symbol}\\b`, "i") }) })
    .first();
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
  await page.route("**/api/v1/watchlist/refresh", fulfillProviderFailure);
  const problems = monitorBrowserProblems(page);

  await page.goto("/watchlist");
  await expect(page).toHaveURL("/watchlist");
  await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(true);

  const fresh = watchlistRow(page, "MSFT");
  await expect(fresh).toContainText("448.37 USD");
  await expect(fresh).toContainText("Recorded fixture");
  await expect(fresh).toContainText("2026-07-13T08:00:00.000Z");
  await expect(fresh).toContainText("REGULAR");
  await expect(fresh).toContainText("FRESH");

  const stale = watchlistRow(page, "CFA");
  await expect(stale).toContainText("Recorded fixture · persisted local cache");
  await expect(stale.getByLabel("Last success: 2026-07-13T08:00:00.000Z")).toBeVisible();
  await expect(stale).toContainText("CLOSED");
  await expect(stale).toContainText("STALE");
  await stale.getByRole("button", { name: "Inspect CFA market details" }).click();
  const staleContext = page.getByRole("complementary", { name: "CFA market context" });
  await expect(staleContext).toContainText("Source observation");
  await expect(staleContext).toContainText("Last success");
  await expect(staleContext).toContainText(providerIssue);

  const unavailable = watchlistRow(page, "SPY");
  await expect.poll(async () => unavailable.getByLabel("Unavailable").count()).toBeGreaterThan(0);
  await expect(unavailable).toContainText("Recorded fixture · no successful quote");
  await expect(unavailable).toContainText("UNKNOWN");
  await expect(unavailable).toContainText("UNAVAILABLE");
  await expect(unavailable).not.toContainText(/\b0(?:\.0+)?(?:\s+USD|%)/u);
  await expect(page.getByRole("contentinfo", { name: "Workspace status" })).toContainText(
    "Market data provider degraded",
  );

  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: refreshFailure })).toBeVisible();
  await expect(stale.getByLabel("Last success: 2026-07-13T08:00:00.000Z")).toBeVisible();
  await expect(unavailable.getByLabel("Unavailable").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh", exact: true })).toBeEnabled();
  await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(true);
  expect(problems.consoleErrors).toEqual([expect.stringContaining("503 (Service Unavailable)")]);
  expect(problems.pageErrors).toEqual([]);
  expect(problems.failedRequests).toEqual([]);
});
