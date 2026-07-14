import { expect, test } from "@playwright/test";

import { installFunctionalAppRoutes } from "./support/functional-app-fixture";
import {
  expectNoBrowserProblems,
  fixtureAssetId,
  monitorBrowserProblems,
} from "./support/local-app-fixture";

const chartPath = `/api/v1/assets/${fixtureAssetId}/chart`;

test("routed asset research keeps its hierarchy, provenance, and refresh contract", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The primary desktop acceptance flow runs once in Chromium.",
  );
  const fixture = await installFunctionalAppRoutes(page);
  const problems = monitorBrowserProblems(page);

  await page.goto(`/watchlist/${fixtureAssetId}`);
  await expect(page).toHaveURL(`/watchlist/${fixtureAssetId}`);
  await expect(page.getByRole("heading", { level: 1, name: "MSFT" })).toBeVisible();

  for (const name of [
    "Quote and provenance",
    "Price chart",
    "Fundamentals",
    "Analyst targets",
    "Earnings",
    "Dividend history",
    "Market news",
  ]) {
    await expect(page.getByRole("region", { name })).toBeVisible();
  }

  const quote = page.getByRole("region", { name: "Quote and provenance" });
  await expect(quote).toContainText("448.37");
  await expect(quote).toContainText("USD");
  await expect(quote.getByLabel("Market data provenance")).toContainText("Recorded fixture");
  await expect(quote.getByLabel("Market data provenance")).toContainText("Fresh");
  await expect(quote.getByLabel("Market data provenance")).toContainText("REGULAR");
  await expect(quote.getByLabel("Source observation: 2026-07-13T08:00:00.000Z")).toBeVisible();
  await quote.getByText("Provenance details", { exact: true }).click();
  await expect(quote.getByLabel("Retrieved: 2026-07-13T08:00:00.000Z")).toBeVisible();
  await expect(quote.getByLabel("Last success: 2026-07-13T08:00:00.000Z")).toBeVisible();

  const chartValues = page.getByText(/Chart values \(\d+ latest observations\)/u);
  await expect(chartValues.locator("xpath=..")).not.toHaveAttribute("open");
  await chartValues.focus();
  await chartValues.press("Enter");
  await expect(chartValues.locator("xpath=..")).toHaveAttribute("open");
  await expect(page.getByRole("region", { name: "Chart values table" })).toBeVisible();

  expect(
    fixture.requests.some(
      (request) =>
        request.method === "GET" && request.pathname === `/api/v1/assets/${fixtureAssetId}`,
    ),
  ).toBe(true);
  expect(
    fixture.requests.some((request) => request.method === "GET" && request.pathname === chartPath),
  ).toBe(true);
  expect(
    fixture.requests.some(
      (request) =>
        request.method === "GET" && request.pathname === `/api/v1/assets/${fixtureAssetId}/news`,
    ),
  ).toBe(true);

  await page.getByRole("button", { name: /refresh (?:research|sections)/i }).click();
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
