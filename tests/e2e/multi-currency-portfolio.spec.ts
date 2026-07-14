import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  installFunctionalAppRoutes,
  type FunctionalAppFixture,
} from "./support/functional-app-fixture";
import { expectNoBrowserProblems, monitorBrowserProblems } from "./support/local-app-fixture";

function portfolioTable(page: Page): Locator {
  return page.getByRole("table", { name: "Current portfolio positions" });
}

function positionRow(page: Page, symbol: string): Locator {
  return portfolioTable(page)
    .getByRole("row")
    .filter({ has: page.getByText(symbol, { exact: true }) })
    .first();
}

function portfolioMutations(fixture: FunctionalAppFixture) {
  return fixture.requests.filter(
    (request) =>
      request.method !== "GET" &&
      request.method !== "HEAD" &&
      (request.pathname === "/api/v1/portfolio" || request.pathname.includes("ledger")),
  );
}

test("the routed Portfolio keeps native authority and discloses complete sourced FX", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The canonical mixed-currency acceptance flow runs once at 1440x900.",
  );
  const fixture = await installFunctionalAppRoutes(page);
  const problems = monitorBrowserProblems(page);

  await page.goto("/portfolio");
  await expect(page).toHaveURL("/portfolio");
  await expect(page.getByRole("heading", { level: 1, name: "Portfolio" })).toBeVisible();

  const table = portfolioTable(page);
  for (const column of [
    /position/i,
    /quantity/i,
    /average cost/i,
    /last price/i,
    /cost basis/i,
    /market value/i,
    /^realized(?: result)?$/i,
    /^unrealized(?: result)?$/i,
    /currency/i,
    /freshness/i,
    /actions/i,
  ]) {
    await expect(table.getByRole("columnheader", { name: column })).toBeVisible();
  }
  await expect(table.getByRole("row")).toHaveCount(9);
  for (const row of await table
    .getByRole("row")
    .all()
    .then((rows) => rows.slice(1))) {
    await expect(row).toBeInViewport();
    const box = await row.boundingBox();
    expect(box?.height).toBeLessThanOrEqual(44);
  }

  const summary = page.getByRole("region", { name: "Portfolio authority summary" });
  await expect(summary).toContainText("Base totals complete");
  await expect(summary).toContainText("Converted view");
  await expect(summary).toContainText("35054.069 SGD");
  await expect(summary).toContainText("33154.82 SGD");
  await expect(summary).toContainText("1899.249 SGD");
  await expect(summary).toContainText("328.48 SGD");
  await expect(summary).toContainText("18.256 SGD");

  const native = page.getByRole("region", {
    name: "Authoritative native currency subtotals",
  });
  await expect(native.getByLabel("USD native subtotal")).toContainText("21168.94 USD");
  await expect(native.getByLabel("USD native subtotal")).toContainText("20313.2 USD");
  await expect(native.getByLabel("SGD native subtotal")).toContainText("6477 SGD");
  await expect(native.getByLabel("SGD native subtotal")).toContainText("5732 SGD");

  const conversions = page.getByRole("region", {
    name: "Base currency conversion provenance",
  });
  await expect(conversions).toContainText("USD → SGD");
  await expect(conversions).toContainText("USDSGD=X");
  await expect(conversions).toContainText("Direct");
  await expect(conversions).toContainText("1.35");
  await expect(conversions).toContainText("Recorded fixture");
  await expect(conversions).toContainText("2026-07-13T08:00:00.000Z");
  await expect(conversions).toContainText("FOREX_WEEKDAY");
  await expect(conversions).toContainText("Fresh");

  const msft = positionRow(page, "MSFT");
  await expect(msft.getByRole("link", { name: "Open MSFT position" })).toHaveAttribute(
    "href",
    "/portfolio/11111111-1111-4111-8111-111111111111",
  );
  await expect(msft).toContainText("10");
  await expect(msft).toContainText("400 USD");
  await expect(msft).toContainText("448.37 USD");
  await expect(msft).toContainText("4000 USD");
  await expect(msft).toContainText("4483.7 USD");
  await expect(msft).toContainText("125 USD");
  await expect(msft).toContainText("483.7 USD");
  await expect(msft).toContainText("12.0925%");

  expect(portfolioMutations(fixture)).toHaveLength(0);
  expect(
    fixture.requests.some(
      (request) => request.method === "GET" && request.pathname === "/api/v1/portfolio",
    ),
  ).toBe(true);
  expectNoBrowserProblems(problems);
});

test("missing FX leaves every converted result unavailable while native subtotals stay exact", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The canonical incomplete-FX acceptance flow runs once at 1440x900.",
  );
  const fixture = await installFunctionalAppRoutes(page, { incompleteFx: true });
  const problems = monitorBrowserProblems(page);

  await page.goto("/portfolio");
  const summary = page.getByRole("region", { name: "Portfolio authority summary" });
  await expect(summary).toContainText("Base aggregate incomplete");
  await expect(summary).toContainText("Missing conversion: USD");
  await expect(summary.getByLabel("Unavailable")).toHaveCount(5);
  await expect(summary).not.toContainText(/\b0(?:\.0+)? SGD\b/u);
  await expect(
    page.getByRole("region", { name: "Base currency conversion provenance" }),
  ).toHaveCount(0);

  const native = page.getByRole("region", {
    name: "Authoritative native currency subtotals",
  });
  await expect(native).toContainText("21168.94 USD");
  await expect(native).toContainText("20313.2 USD");
  await expect(native).toContainText("6477 SGD");
  await expect(native).toContainText("5732 SGD");
  expect(portfolioMutations(fixture)).toHaveLength(0);
  expectNoBrowserProblems(problems);
});
