import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  installFunctionalAppRoutes,
  type FunctionalAppFixture,
} from "./support/functional-app-fixture";
import {
  expectNoBrowserProblems,
  expectNoHorizontalOverflow,
  fixtureAssetId,
  monitorBrowserProblems,
} from "./support/local-app-fixture";

function portfolioNavigation(page: Page): Locator {
  return page.getByRole("navigation", { name: "Portfolio navigation" });
}

function watchlistNavigation(page: Page): Locator {
  return page.getByRole("navigation", { name: "Watchlist navigation" });
}

function overviewNavigatorLink(page: Page): Locator {
  return portfolioNavigation(page)
    .locator('[data-navigator-row="portfolio-overview"]')
    .getByRole("link");
}

function positionNavigatorLink(page: Page, symbol: string): Locator {
  return portfolioNavigation(page)
    .locator('[data-navigator-row="position"]')
    .filter({ hasText: symbol })
    .getByRole("link");
}

async function expectPersistentNavigator(page: Page): Promise<void> {
  await expect(page.getByRole("complementary", { name: "Market navigator" })).toBeVisible();
  await expect(portfolioNavigation(page)).toBeVisible();
  await expect(watchlistNavigation(page)).toBeVisible();
}

async function expectNoObsoleteBackControl(page: Page): Promise<void> {
  const detail = page.getByRole("region", { name: "Market workspace detail" });
  await expect(detail.getByRole("link", { name: /^Back\b/i })).toHaveCount(0);
  await expect(detail.getByRole("button", { name: /^Back\b/i })).toHaveCount(0);
}

async function expectHistoryOmits(page: Page, values: readonly string[]): Promise<void> {
  const snapshot = await page.evaluate(
    () => `${window.location.href}\n${JSON.stringify(window.history.state)}`,
  );
  for (const value of values) expect(snapshot).not.toContain(value);
}

function portfolioTable(page: Page): Locator {
  return page.getByRole("table", { name: "Current portfolio positions" });
}

function positionRow(page: Page, symbol: string): Locator {
  return portfolioTable(page)
    .getByRole("row")
    .filter({ has: page.getByText(symbol, { exact: true }) })
    .first();
}

function positionCell(page: Page, symbol: string, index: number): Locator {
  return positionRow(page, symbol).getByRole("cell").nth(index);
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
    "The canonical mixed-currency acceptance flow runs once at 1280x720.",
  );
  const fixture = await installFunctionalAppRoutes(page);
  const problems = monitorBrowserProblems(page);

  await page.goto("/portfolio");
  await expect(page).toHaveURL("/portfolio");
  await expect(page.getByRole("heading", { level: 1, name: "Portfolio" })).toBeVisible();
  await expectPersistentNavigator(page);
  await expect(overviewNavigatorLink(page)).toHaveAttribute("aria-current", "page");
  await expectNoObsoleteBackControl(page);
  await expectNoHorizontalOverflow(page, "Portfolio Overview workspace");

  const msftNavigator = positionNavigatorLink(page, "MSFT");
  await msftNavigator.focus();
  await expect(msftNavigator).toBeFocused();
  await msftNavigator.press("Enter");
  await expect(page).toHaveURL(`/portfolio/${fixtureAssetId}`);
  await expect(
    page
      .getByRole("region", { name: "Market workspace detail" })
      .getByRole("heading", { level: 1, name: "MSFT" }),
  ).toBeVisible();
  await expect(positionNavigatorLink(page, "MSFT")).toHaveAttribute("aria-current", "page");
  await expectPersistentNavigator(page);
  await expectNoObsoleteBackControl(page);

  const nvdaNavigator = positionNavigatorLink(page, "NVDA");
  const nvdaHref = await nvdaNavigator.getAttribute("href");
  expect(nvdaHref).toMatch(/^\/portfolio\/[0-9a-f-]{36}$/i);
  if (nvdaHref === null) throw new Error("The NVDA navigator row has no position route.");
  await nvdaNavigator.click();
  await expect(page).toHaveURL(nvdaHref);
  await expect(
    page
      .getByRole("region", { name: "Market workspace detail" })
      .getByRole("heading", { level: 1, name: "NVDA" }),
  ).toBeVisible();
  await expect(positionNavigatorLink(page, "NVDA")).toHaveAttribute("aria-current", "page");

  await page.goBack();
  await expect(page).toHaveURL(`/portfolio/${fixtureAssetId}`);
  await expect(positionNavigatorLink(page, "MSFT")).toHaveAttribute("aria-current", "page");
  await expect(
    page
      .getByRole("region", { name: "Market workspace detail" })
      .getByRole("heading", { level: 1, name: "MSFT" }),
  ).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(nvdaHref);
  await expect(positionNavigatorLink(page, "NVDA")).toHaveAttribute("aria-current", "page");
  await overviewNavigatorLink(page).click();
  await expect(page).toHaveURL("/portfolio");
  await expect(overviewNavigatorLink(page)).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1, name: "Portfolio" })).toBeVisible();

  const table = portfolioTable(page);
  for (const column of [
    /position/i,
    /quantity/i,
    /average cost/i,
    /last price/i,
    /cost basis/i,
    /market value/i,
    /^realized\b/i,
    /^unrealized\b/i,
    /daily movement/i,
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
    const box = await row.boundingBox();
    expect(box?.height).toBeLessThanOrEqual(44);
  }
  const tableRegion = page.getByRole("region", {
    name: "Current portfolio positions scrollable table",
  });
  await expect(tableRegion).toBeVisible();
  expect(
    await tableRegion.evaluate((element) => element.scrollWidth > element.clientWidth),
    "the detailed holdings remain contained in their labelled horizontal scroller",
  ).toBe(true);

  const summary = page.getByRole("region", { name: "Portfolio authority summary" });
  await expect(summary).toContainText("Base totals complete");
  await expect(summary).toContainText("Converted view");
  await expect(summary).toContainText("35,054.07 SGD");
  await expect(summary).toContainText("33,154.82 SGD");
  await expect(summary).toContainText("1,899.25 SGD");
  await expect(summary).toContainText("328.48 SGD");
  await expect(summary).toContainText("18.26 SGD");
  await expect(summary.getByText("Gain", { exact: true })).toHaveCount(3);

  const native = page.getByRole("region", {
    name: "Authoritative native currency subtotals",
  });
  await expect(native.getByLabel("USD native subtotal")).toContainText("21,168.94 USD");
  await expect(native.getByLabel("USD native subtotal")).toContainText("20,313.2 USD");
  await expect(native.getByLabel("SGD native subtotal")).toContainText("6,477 SGD");
  await expect(native.getByLabel("SGD native subtotal")).toContainText("5,732 SGD");
  await expect(native.getByText("Gain", { exact: true })).toHaveCount(6);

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
  await expect(msft).toContainText("4,000 USD");
  await expect(msft).toContainText("4,483.7 USD");
  await expect(msft).toContainText("125 USD");
  await expect(msft).toContainText("483.7 USD");
  await expect(msft).toContainText("12.09%");

  for (const [symbol, label, count] of [
    ["MSFT", "Gain", 3],
    ["TSLA", "Loss", 3],
    ["BRK.B", "Unchanged", 1],
  ] as const) {
    await expect(positionRow(page, symbol).getByText(label, { exact: true })).toHaveCount(count);
  }

  await expect(positionCell(page, "MSFT", 0)).toHaveText("10");
  await expect(positionCell(page, "MSFT", 1)).toContainText("400 USD");
  await expect(positionCell(page, "MSFT", 3)).toContainText("4,000 USD");
  for (const neutralCell of [0, 1, 2, 3, 4]) {
    await expect(positionCell(page, "MSFT", neutralCell)).not.toContainText(/Gain|Loss|Unchanged/u);
  }

  await page.locator("html").evaluate((element) => {
    element.dataset.settingsAcceptanceDocument = "stable";
  });
  const portfolioGetsBeforeSave = fixture.requests.filter(
    (request) => request.method === "GET" && request.pathname === "/api/v1/portfolio",
  ).length;
  await page.getByRole("button", { name: "Open settings" }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  const themeControl = settings.getByRole("group", { name: "Theme" });
  for (const [themeLabel, theme] of [
    ["Light", "light"],
    ["Dark", "dark"],
  ] as const) {
    await themeControl.getByRole("button", { name: themeLabel, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const colors = await Promise.all(
      [
        positionRow(page, "MSFT").getByText("Gain", { exact: true }).first(),
        positionRow(page, "TSLA").getByText("Loss", { exact: true }).first(),
        positionRow(page, "BRK.B").getByText("Unchanged", { exact: true }),
      ].map((label) =>
        label.evaluate((element) => getComputedStyle(element.parentElement ?? element).color),
      ),
    );
    expect(new Set(colors).size).toBe(3);
  }

  const guardedPosition = positionNavigatorLink(page, "MSFT");
  await guardedPosition.click();
  const unsavedSettings = page.getByRole("dialog", { name: "Unsaved changes" });
  await expect(unsavedSettings).toBeVisible();
  await expect(unsavedSettings).toContainText("Leave this editor for Portfolio?");
  await expect(unsavedSettings.getByRole("button", { name: "Stay" })).toBeFocused();
  await expect(page).toHaveURL("/portfolio");
  await unsavedSettings.getByRole("button", { name: "Stay" }).click();
  await expect(settings.getByLabel("Timezone")).toBeFocused();
  await expect(settings).toBeVisible();
  await expectHistoryOmits(page, ["35054.069", "Recorded fixture", "MARKET_DATA_UNAVAILABLE"]);

  await settings.getByLabel("Base currency").selectOption("USD");
  const refreshedPortfolio = page.waitForRequest(
    (request) =>
      request.method() === "GET" && new URL(request.url()).pathname === "/api/v1/portfolio",
  );
  await settings.getByRole("button", { name: "Save settings" }).click();
  await refreshedPortfolio;
  await expect(settings.getByRole("status")).toContainText(
    "Settings saved and active workspaces updated.",
  );
  await expect(summary).toContainText("USD projection");
  await expect(summary).toContainText("25,966.72 USD");
  await expect(summary).toContainText("24,559.13 USD");
  await expect(conversions).toContainText("SGD → USD");
  await expect(conversions).toContainText("Inverted");
  await expect(page.locator("html")).toHaveAttribute("data-settings-acceptance-document", "stable");
  expect(fixture.preferences().baseCurrency).toBe("USD");
  expect(fixture.preferences().theme).toBe("DARK");
  expect(
    fixture.requests.filter(
      (request) => request.method === "GET" && request.pathname === "/api/v1/portfolio",
    ).length,
  ).toBeGreaterThan(portfolioGetsBeforeSave);

  expect(portfolioMutations(fixture)).toHaveLength(0);
  expect(
    fixture.requests.some(
      (request) => request.method === "GET" && request.pathname === "/api/v1/portfolio",
    ),
  ).toBe(true);
  expectNoBrowserProblems(problems);
});

test("unavailable Portfolio results remain unavailable rather than becoming zero", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The canonical unavailable-result flow runs once in the desktop project.",
  );
  const fixture = await installFunctionalAppRoutes(page, { unavailablePosition: true });
  const problems = monitorBrowserProblems(page);

  await page.goto("/portfolio");
  await expectPersistentNavigator(page);
  await expect(overviewNavigatorLink(page)).toHaveAttribute("aria-current", "page");
  for (const resultCellIndex of [6, 7]) {
    const resultCell = positionCell(page, "SPY", resultCellIndex);
    await expect(resultCell.getByLabel("Unavailable", { exact: true })).toHaveCount(1);
    await expect(resultCell).not.toContainText(/Gain|Loss|Unchanged|\b0\b/u);
  }

  const summary = page.getByRole("region", { name: "Portfolio authority summary" });
  for (const label of ["Unrealized", "Daily movement"]) {
    const result = summary.getByText(label, { exact: true }).locator("..");
    await expect(result.getByLabel("Unavailable")).toHaveCount(1);
    await expect(result).not.toContainText(/Gain|Loss|Unchanged|\b0\b/u);
  }

  const usdSubtotal = page.getByLabel("USD native subtotal");
  for (const label of ["Unrealized", "Daily"]) {
    const result = usdSubtotal.getByText(label, { exact: true }).locator("..");
    await expect(result.getByLabel("Unavailable")).toHaveCount(1);
    await expect(result).not.toContainText(/Gain|Loss|Unchanged|\b0\b/u);
  }
  expect(portfolioMutations(fixture)).toHaveLength(0);
  expectNoBrowserProblems(problems);
});

test("missing FX leaves every converted result unavailable while native subtotals stay exact", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The canonical incomplete-FX acceptance flow runs once at 1280x720.",
  );
  const fixture = await installFunctionalAppRoutes(page, { incompleteFx: true });
  const problems = monitorBrowserProblems(page);

  await page.goto("/portfolio");
  await expectPersistentNavigator(page);
  await expect(overviewNavigatorLink(page)).toHaveAttribute("aria-current", "page");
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
  await expect(native).toContainText("21,168.94 USD");
  await expect(native).toContainText("20,313.2 USD");
  await expect(native).toContainText("6,477 SGD");
  await expect(native).toContainText("5,732 SGD");
  expect(portfolioMutations(fixture)).toHaveLength(0);
  expectNoBrowserProblems(problems);
});
