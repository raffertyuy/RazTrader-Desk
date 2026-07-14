import { expect, test, type Page, type Route } from "@playwright/test";

import { installFunctionalAppRoutes } from "./support/functional-app-fixture";
import { monitorBrowserProblems } from "./support/local-app-fixture";

const restoreChecksum = "b".repeat(64);
const validBackupJson = JSON.stringify({
  schema: "raz-trader-watchlist-backup",
  schemaVersion: "1.0",
  exportedAt: "2026-07-13T08:00:00.000Z",
  appVersion: "0.1.0",
  assets: [],
  watchlist: [],
  ledgerEvents: [],
  theses: [],
  personalTargets: [],
  importBatches: [],
  checksumSha256: restoreChecksum,
});
const invalidBackupJson = '{"schemaVersion":"2.0","checksumSha256":"invalid"}';

const restorePreview = {
  restoreToken: "deterministic-restore-token",
  expiresAt: "2026-07-13T08:15:00.000Z",
  schemaVersion: "1.0",
  checksumSha256: restoreChecksum,
  counts: {
    assets: 8,
    watchlistItems: 14,
    ledgerEvents: 27,
    theses: 3,
    personalTargets: 5,
    importBatches: 2,
  },
  targetHasData: true,
  replacementConfirmationRequired: true,
} as const;

const restoreResult = {
  restoredAt: "2026-07-13T08:01:00.000Z",
  schemaVersion: "1.0",
  counts: restorePreview.counts,
  replacedExisting: true,
} as const;

function responseEnvelope(data: unknown) {
  return {
    data,
    meta: {
      requestId: "99999999-9999-4999-8999-999999999999",
      generatedAt: "2026-07-13T08:00:00.000Z",
    },
  };
}

async function fulfillApiError(route: Route, code: string, status: number, message: string) {
  await route.fulfill({
    status,
    contentType: "application/json; charset=utf-8",
    body: JSON.stringify({
      error: {
        code,
        message,
        status,
        requestId: "99999999-9999-4999-8999-999999999999",
        retryable: false,
        retryAfterSeconds: null,
        issues: [],
      },
    }),
  });
}

async function openDataSafety(page: Page) {
  const trigger = page.getByRole("button", { name: "Backup" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Local backup & restore" });
  await expect(dialog).toBeVisible();
  return { trigger, dialog };
}

test("invalid restore is rejected before a focused whole-dataset replacement", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The canonical desktop restore flow runs once at the supported 1280x720 viewport.",
  );
  await installFunctionalAppRoutes(page);
  const previewBodies: string[] = [];
  let previewAttempt = 0;
  await page.route("**/api/v1/backups/restore/preview", async (route) => {
    previewAttempt += 1;
    previewBodies.push(route.request().postData() ?? "");
    if (previewAttempt === 1) {
      await fulfillApiError(
        route,
        "INVALID_BACKUP",
        422,
        "The backup failed strict schema, relationship, or checksum validation.",
      );
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json; charset=utf-8",
      body: JSON.stringify(responseEnvelope(restorePreview)),
    });
  });

  const confirmations: Array<{
    readonly body: unknown;
    readonly headers: Readonly<Record<string, string>>;
  }> = [];
  await page.route("**/api/v1/backups/restore/confirm", async (route) => {
    confirmations.push({
      body: route.request().postDataJSON() as unknown,
      headers: await route.request().allHeaders(),
    });
    await route.fulfill({
      status: 200,
      contentType: "application/json; charset=utf-8",
      body: JSON.stringify(responseEnvelope(restoreResult)),
    });
  });
  const problems = monitorBrowserProblems(page);

  await page.goto("/portfolio");
  await expect(page).toHaveURL("/portfolio");
  await expect(page.getByRole("complementary", { name: "Market navigator" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Portfolio navigation" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Watchlist navigation" })).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Portfolio navigation" })
      .locator('[data-navigator-row="portfolio-overview"]')
      .getByRole("link"),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("navigation", { name: "Primary workspace" }).getByRole("link", {
      name: "Import",
    }),
  ).toBeVisible();
  const detail = page.getByRole("region", { name: "Market workspace detail" });
  await expect(detail.getByRole("link", { name: /^Back\b/i })).toHaveCount(0);
  await expect(detail.getByRole("button", { name: /^Back\b/i })).toHaveCount(0);
  const portfolio = page.getByRole("table", { name: "Current portfolio positions" });
  await expect(portfolio.getByRole("row")).toHaveCount(9);
  const { trigger, dialog } = await openDataSafety(page);

  const exportLink = dialog.getByRole("link", { name: "Export backup" });
  await expect(exportLink).toHaveAttribute("href", "/api/v1/backups/export");
  await expect(exportLink).toHaveAttribute("download", "");
  await expect(dialog).toContainText(/portable local data/i);
  await expect(dialog).toContainText(/provider cache is not included/i);
  await expect(dialog.getByRole("button", { name: "Preview restore file" })).toBeFocused();

  const fileInput = dialog.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: "invalid-raz-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(invalidBackupJson, "utf8"),
  });
  const invalid = dialog.getByRole("alert");
  await expect(invalid).toContainText(
    "The backup failed strict schema, relationship, or checksum validation.",
  );
  await expect(dialog.getByRole("heading", { name: "Validated restore preview" })).toHaveCount(0);
  expect(confirmations).toHaveLength(0);
  await dialog.getByRole("button", { name: "Close Local backup & restore" }).click();
  await expect(dialog).toBeHidden();
  await expect(portfolio.getByRole("row")).toHaveCount(9);
  await trigger.click();
  await expect(dialog).toBeVisible();

  await fileInput.setInputFiles({
    name: "raz-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(validBackupJson, "utf8"),
  });
  await expect(dialog.getByRole("heading", { name: "Validated restore preview" })).toBeVisible();
  await expect(dialog).toContainText("Backup schema 1.0");
  await expect(dialog).toContainText(restoreChecksum);
  await expect(dialog).toContainText("8 assets");
  await expect(dialog).toContainText("14 watchlist items");
  await expect(dialog).toContainText("27 ledger events");
  await expect(dialog).toContainText("3 theses");
  await expect(dialog).toContainText("5 personal targets");
  await expect(dialog).toContainText("2 import batches");
  await expect(dialog).toContainText(/replace the whole existing local user dataset/i);
  await expect(dialog).toContainText(/safety copy.*before replacement/i);
  expect(previewBodies).toHaveLength(2);
  expect(previewBodies[0]).toContain(invalidBackupJson);
  expect(previewBodies[1]).toContain(validBackupJson);

  const restore = dialog.getByRole("button", { name: "Restore validated backup" });
  await expect(restore).toBeDisabled();
  await dialog.getByRole("checkbox", { name: /replace existing user (?:data|assets)/i }).check();
  await expect(restore).toBeEnabled();
  await restore.click();

  await expect(dialog.getByRole("status")).toContainText(
    "Backup restored atomically. A local safety copy was created first.",
  );
  expect(confirmations).toHaveLength(1);
  expect(confirmations[0]?.body).toEqual({
    restoreToken: "deterministic-restore-token",
    checksumSha256: restoreChecksum,
    replaceExistingConfirmed: true,
  });
  expect(confirmations[0]?.headers["idempotency-key"]).toMatch(/^[0-9a-f-]{36}$/i);

  await dialog.getByRole("button", { name: "Close Local backup & restore" }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.getByRole("navigation", { name: "Portfolio navigation" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Watchlist navigation" })).toBeVisible();
  expect(problems.consoleErrors).toEqual([expect.stringContaining("422 (Unprocessable Entity)")]);
  expect(problems.pageErrors).toEqual([]);
  expect(problems.failedRequests).toEqual([]);
});
