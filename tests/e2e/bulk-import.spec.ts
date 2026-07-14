import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  installFunctionalAppRoutes,
  type FunctionalAppFixture,
} from "./support/functional-app-fixture";
import {
  expectNoBrowserProblems,
  expectNoHorizontalOverflow,
  monitorBrowserProblems,
} from "./support/local-app-fixture";

const sampleCsv = readFileSync(resolve("tests/fixtures/imports/initial-positions.csv"), "utf8");
const sampleSha256 = createHash("sha256").update(sampleCsv).digest("hex");
const expectedSampleSha256 = "03b85d4f46dcb41c9fe0da8b525a1c5d3db78f12ef48158beb0df870a14cad58";
const invalidCsv = [
  "symbol,shares,avg_cost,date,notes,asset_type",
  'BROKEN,-1,not-a-price,,"Invalid row must never be confirmed",us_stock',
].join("\n");
const confirmPath = "/api/v1/imports/positions/confirm";

interface ImportResponseEnvelope {
  readonly data: {
    readonly buyCount: number;
    readonly sellCount: number;
    readonly snapshotCount: number;
    readonly watchlistMembershipCount: number;
    readonly acceptedCount: number;
    readonly skippedCount: number;
    readonly resetCount: number;
    readonly nativeCostBasisByCurrency: readonly {
      readonly currency: string;
      readonly amount: string;
    }[];
  };
}

function stages(page: Page): Locator {
  return page.getByRole("navigation", { name: "Import stages" });
}

function sourceRegion(page: Page): Locator {
  return page.getByRole("region", { name: "Import source" });
}

function previewTable(page: Page): Locator {
  return page.getByRole("table", { name: "Position import preview" });
}

async function expectStage(page: Page, name: "Source" | "Preview" | "Confirm" | "Result") {
  await expect(stages(page).getByText(name, { exact: true })).toHaveAttribute(
    "aria-current",
    "step",
  );
}

async function uploadSource(page: Page, csv: string, name = "initial-positions.csv") {
  const source = sourceRegion(page);
  await source.locator('input[type="file"]').setInputFiles({
    name,
    mimeType: "text/csv",
    buffer: Buffer.from(csv, "utf8"),
  });
  await expect(source.getByLabel("CSV content")).toHaveValue(csv);
}

async function previewSource(
  page: Page,
  csv: string,
  mode: "ADD_NEW_ONLY" | "RESET_MATCHING" = "ADD_NEW_ONLY",
) {
  await uploadSource(page, csv);
  await sourceRegion(page).getByLabel("Import mode").selectOption(mode);
  await sourceRegion(page).getByRole("button", { name: "Preview import" }).click();
  await expectStage(page, "Preview");
  return previewTable(page);
}

function importConfirmRequests(fixture: FunctionalAppFixture) {
  return fixture.requests.filter(
    (request) => request.method === "POST" && request.pathname === confirmPath,
  );
}

test("the dedicated desktop route previews and atomically confirms the exact sample bytes", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The canonical desktop import flow runs once at the supported 1280x720 viewport.",
  );
  expect(sampleSha256).toBe(expectedSampleSha256);
  const fixture = await installFunctionalAppRoutes(page);
  const problems = monitorBrowserProblems(page);

  await page.goto("/portfolio/import");
  await expect(page).toHaveURL("/portfolio/import");
  await expect(page.getByRole("heading", { level: 1, name: "Import positions" })).toBeVisible();
  for (const name of ["Source", "Preview", "Confirm", "Result"] as const) {
    await expect(stages(page).getByText(name, { exact: true })).toBeVisible();
  }
  await expectStage(page, "Source");
  await expectNoHorizontalOverflow(page, "desktop import source");

  const table = await previewSource(page, sampleCsv);
  await expect(table.getByRole("row")).toHaveCount(15);
  for (const heading of [
    "Row",
    "Original symbol",
    "Canonical symbol",
    "Asset type",
    "Shares",
    "Average cost",
    "Currency",
    "Effective timestamp",
    "Decision",
    "Notes preview",
  ]) {
    await expect(table.getByRole("columnheader", { name: heading, exact: true })).toBeVisible();
  }
  await expect(page.getByText("14 rows", { exact: true })).toBeVisible();
  await expect(page.getByText("14 create", { exact: true })).toBeVisible();
  await expect(page.getByText("0 skip", { exact: true })).toBeVisible();
  await expect(page.getByText("0 reset", { exact: true })).toBeVisible();
  await expect(page.getByText("0 invalid", { exact: true })).toBeVisible();

  const brkRow = table.getByRole("row").filter({ hasText: "BRK.B" });
  await expect(brkRow.getByRole("cell", { name: "BRK.B", exact: true })).toBeVisible();
  await expect(brkRow.getByRole("cell", { name: "BRK-B", exact: true })).toBeVisible();
  await expect(brkRow).toContainText("US stock");
  await expect(brkRow).toContainText("USD");
  await expect(brkRow).toContainText("Currency origin: inferred");
  await expect(brkRow).toContainText("Set at confirmation");
  await expect(brkRow).toContainText("Date origin: confirmation time");
  const es3Row = table.getByRole("row").filter({ hasText: "ES3.SI" });
  await expect(es3Row.getByRole("cell", { name: "ES3", exact: true })).toBeVisible();
  await expect(es3Row.getByRole("cell", { name: "ES3.SI", exact: true })).toBeVisible();
  await expect(es3Row).toContainText("SG stock");
  await expect(es3Row).toContainText("SGD");
  await expect(es3Row).toContainText("Currency origin: inferred");
  await expect(table).toContainText("5.432");
  await expect(table).toContainText("Long-term core big tech, DCA on dips, no exit target");

  const scrollRegion = page.getByRole("region", { name: "Position import preview table" });
  await expect(scrollRegion).toBeVisible();
  await expect(scrollRegion).toHaveAccessibleDescription(
    /scroll inside to review all columns and rows/i,
  );
  await expect(table.getByRole("columnheader", { name: "Notes preview" })).toBeVisible();
  expect(
    await scrollRegion.evaluate((element) => element.scrollWidth > element.clientWidth),
    "the wide audit table should scroll only inside its labelled desktop region",
  ).toBe(true);
  await expectNoHorizontalOverflow(page, "desktop import preview");
  expect(importConfirmRequests(fixture)).toHaveLength(0);

  const previewRequest = fixture.requests.find(
    (request) =>
      request.method === "POST" && request.pathname === "/api/v1/imports/positions/preview",
  );
  expect(previewRequest?.body).toMatchObject({
    csvText: sampleCsv,
    mode: "ADD_NEW_ONLY",
    fileName: "initial-positions.csv",
  });

  await page.getByRole("button", { name: "Continue to confirmation" }).click();
  await expectStage(page, "Confirm");
  const confirmation = page.getByRole("region", { name: "Import confirmation" });
  await expect(confirmation.getByText("Snapshots to create").locator("..")).toContainText("14");
  await expect(confirmation.getByText("Position resets").locator("..")).toContainText("0");
  await expect(confirmation).toContainText("initial-positions.csv");
  await expect(confirmation).toContainText(/exact original (?:CSV )?bytes/i);

  const responsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" && new URL(response.url()).pathname === confirmPath,
  );
  await confirmation.getByRole("button", { name: "Import 14 snapshots" }).click();
  const response = (await (await responsePromise).json()) as ImportResponseEnvelope;
  expect(response.data).toMatchObject({
    acceptedCount: 14,
    skippedCount: 0,
    resetCount: 0,
    snapshotCount: 14,
    watchlistMembershipCount: 14,
    buyCount: 0,
    sellCount: 0,
    nativeCostBasisByCurrency: [
      { currency: "USD", amount: "137413.15" },
      { currency: "SGD", amount: "543.20" },
    ],
  });

  await expectStage(page, "Result");
  const result = page.getByRole("region", { name: "Import result" });
  await expect(result.getByRole("heading", { name: "Import completed locally" })).toBeVisible();
  await expect(result).toContainText("14 snapshots");
  await expect(result).toContainText("14 watchlist memberships");
  await expect(result).toContainText("0 skipped");
  await expect(result.getByText("Buy events").locator("..")).toContainText("0");
  await expect(result.getByText("Sell events").locator("..")).toContainText("0");
  await expect(result).toContainText(/snapshots do not (?:record|change) realized results/i);
  await expect(
    result
      .getByRole("listitem")
      .filter({ hasText: "USD" })
      .getByText("137,413.15", { exact: true }),
  ).toBeVisible();
  await expect(
    result.getByRole("listitem").filter({ hasText: "SGD" }).getByText("543.2", { exact: true }),
  ).toBeVisible();

  const confirm = importConfirmRequests(fixture)[0];
  expect(confirm?.body).toMatchObject({
    csvText: sampleCsv,
    previewToken: "deterministic-preview-token",
    contentSha256: expectedSampleSha256,
    mode: "ADD_NEW_ONLY",
    fileName: "initial-positions.csv",
    resetConfirmed: false,
  });
  expect(confirm?.headers["idempotency-key"]).toMatch(/^[0-9a-f-]{36}$/i);
  expectNoBrowserProblems(problems);
});

test("safe re-import, reset acknowledgement, invalid rows, and reload remain explicit", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The canonical import decision matrix runs once at the supported 1280x720 viewport.",
  );
  const fixture = await installFunctionalAppRoutes(page);
  const problems = monitorBrowserProblems(page);

  await page.goto("/portfolio/import");
  await uploadSource(page, sampleCsv);
  const returnToPortfolio = page.getByRole("link", { name: "Return to Portfolio" });
  await returnToPortfolio.click();
  const dirtyImportGuard = page.getByRole("dialog", { name: "Unsaved changes" });
  await expect(dirtyImportGuard).toBeVisible();
  await expect(dirtyImportGuard).toContainText("Leave this editor for Portfolio?");
  await expect(dirtyImportGuard.getByRole("button", { name: "Stay" })).toBeFocused();
  await expect(page).toHaveURL("/portfolio/import");
  await dirtyImportGuard.getByRole("button", { name: "Stay" }).click();
  await expect(sourceRegion(page).getByLabel("CSV content")).toBeFocused();
  await expect(sourceRegion(page).getByLabel("CSV content")).toHaveValue(sampleCsv);
  const protectedHistory = await page.evaluate(
    () => `${window.location.href}\n${JSON.stringify(window.history.state)}`,
  );
  expect(protectedHistory).not.toContain("Long-term core big tech, DCA on dips, no exit target");
  expect(protectedHistory).not.toContain(expectedSampleSha256);
  expect(protectedHistory).not.toContain("deterministic-preview-token");

  await returnToPortfolio.click();
  await dirtyImportGuard.getByRole("button", { name: "Discard and leave" }).click();
  await expect(page).toHaveURL("/portfolio");
  await expect(page.getByRole("navigation", { name: "Portfolio navigation" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Watchlist navigation" })).toBeVisible();
  const importEntry = page
    .getByRole("navigation", { name: "Primary workspace" })
    .getByRole("link", { name: "Import" });
  await importEntry.click();
  await expect(page).toHaveURL("/portfolio/import");
  await expect(sourceRegion(page).getByLabel("CSV content")).toHaveValue("");

  await previewSource(page, sampleCsv);
  await page.getByRole("button", { name: "Continue to confirmation" }).click();
  await page.getByRole("button", { name: "Import 14 snapshots" }).click();
  await expectStage(page, "Result");
  const confirmsAfterFirstImport = importConfirmRequests(fixture).length;

  await page.reload();
  await expectStage(page, "Source");
  await expect(sourceRegion(page).getByLabel("CSV content")).toHaveValue("");
  await expect(
    page.getByText(/previous import preview could not be restored safely/i),
  ).toBeVisible();
  await expect(page.getByText(/choose the source again/i)).toBeVisible();
  expect(importConfirmRequests(fixture)).toHaveLength(confirmsAfterFirstImport);

  let table = await previewSource(page, sampleCsv);
  await expect(page.getByText("0 create", { exact: true })).toBeVisible();
  await expect(page.getByText("14 skip", { exact: true })).toBeVisible();
  await expect(table.getByText("SKIP EXISTING", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Continue to confirmation" }).click();
  await page.getByRole("button", { name: "Import 0 snapshots" }).click();
  const safeResult = page.getByRole("region", { name: "Import result" });
  await expect(safeResult).toContainText("0 snapshots");
  await expect(safeResult).toContainText("14 watchlist memberships");
  await expect(safeResult).toContainText("14 skipped");

  await page.reload();
  table = await previewSource(page, sampleCsv, "RESET_MATCHING");
  await expect(page.getByText("14 reset", { exact: true })).toBeVisible();
  await expect(page.getByText("0 invalid", { exact: true })).toBeVisible();
  await expect(table.getByText("RESET", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Continue to confirmation" }).click();
  const resetConfirmation = page.getByRole("region", { name: "Import confirmation" });
  const reset = resetConfirmation.getByRole("button", { name: "Import 14 snapshots" });
  await expect(reset).toBeDisabled();
  await resetConfirmation.getByLabel(/I confirm 14 matching position resets/i).check();
  await expect(reset).toBeEnabled();
  await reset.click();
  await expect(page.getByRole("region", { name: "Import result" })).toContainText("14 reset");
  expect(importConfirmRequests(fixture).at(-1)?.body).toMatchObject({
    csvText: sampleCsv,
    contentSha256: expectedSampleSha256,
    mode: "RESET_MATCHING",
    resetConfirmed: true,
  });

  await page.reload();
  table = await previewSource(page, invalidCsv);
  await expect(page.getByText("1 invalid", { exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "Import issues" })).toContainText("INVALID_DECIMAL");
  const invalid = table.getByRole("row").filter({ hasText: "BROKEN" });
  await expect(invalid).toContainText("INVALID");
  await expect(invalid.getByText("Unavailable").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue to confirmation" })).toBeDisabled();
  expect(importConfirmRequests(fixture)).toHaveLength(confirmsAfterFirstImport + 2);
  expectNoBrowserProblems(problems);
});
