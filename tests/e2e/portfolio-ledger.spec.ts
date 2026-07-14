import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

import {
  installFunctionalAppRoutes,
  type FunctionalAppFixture,
} from "./support/functional-app-fixture";
import {
  expectNoBrowserProblems,
  fixtureAssetId,
  monitorBrowserProblems,
} from "./support/local-app-fixture";

function requireDesktopReferenceProject(testInfo: TestInfo): void {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The canonical ledger workflow runs once in desktop Chromium at the supported 1280x720 viewport.",
  );
}

function ledgerRegion(page: Page): Locator {
  return page.getByRole("region", { name: "Ledger and audit" });
}

function ledgerTable(page: Page): Locator {
  return ledgerRegion(page).getByRole("table", { name: "Ordered ledger audit" });
}

function mutationRequests(fixture: FunctionalAppFixture) {
  return fixture.requests.filter(
    (request) => request.method !== "GET" && request.method !== "HEAD",
  );
}

async function openPosition(page: Page): Promise<void> {
  await page.goto(`/portfolio/${fixtureAssetId}`);
  await expect(page).toHaveURL(`/portfolio/${fixtureAssetId}`);
  await expect(page.getByRole("heading", { level: 1, name: "MSFT" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Position metrics" })).toBeVisible();
  await expect(ledgerTable(page)).toBeVisible();
  await expect(page.getByRole("region", { name: "Position planning" })).toBeVisible();
}

async function openRecordDrawer(page: Page) {
  const opener = page.getByRole("button", { name: "Record ledger event" });
  await opener.click();
  const drawer = page.getByRole("dialog", { name: "Record ledger event" });
  await expect(drawer).toBeVisible();
  await expect(
    drawer.getByText("MSFT · 10 units · 4,000 USD basis", { exact: true }),
  ).toBeVisible();
  await expect(drawer.getByLabel("Quantity")).toBeFocused();
  return { opener, drawer };
}

test("create, edit, and confirmed delete preserve exact strings, audit arithmetic, versions, idempotency, and focus", async ({
  page,
}, testInfo) => {
  requireDesktopReferenceProject(testInfo);
  const fixture = await installFunctionalAppRoutes(page);
  const problems = monitorBrowserProblems(page);

  await openPosition(page);
  const { opener, drawer } = await openRecordDrawer(page);
  await drawer.getByLabel("Event type").selectOption("BUY");
  await drawer.getByLabel("Quantity").fill("2.500000000000000001");
  await drawer.getByLabel("Unit price").fill("450.125000000000000009");
  await drawer.getByLabel("Fees").fill("1.250000000000000007");
  await drawer.getByLabel("Effective date and time").fill("2026-07-10T10:30");
  await drawer.getByLabel("Notes (Markdown, optional)").fill("Planned **second lot**");
  const createSave = drawer.getByRole("button", { name: "Save ledger event" });
  await createSave.dblclick();
  await expect(drawer).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page.getByText("Planned second lot", { exact: true })).toBeVisible();

  const createdRow = ledgerTable(page).getByRole("row").filter({ hasText: "Planned second lot" });
  await expect(createdRow).toContainText("2");
  await expect(createdRow).toContainText("BUY");
  const createdAudit = page.getByRole("region", { name: "Audit after event 2" });
  await expect(createdAudit.getByText("12.5", { exact: true })).toBeVisible();
  await expect(createdAudit.getByText("5,126.56 USD", { exact: true })).toBeVisible();
  expect(fixture.ledgerEvents()[1]?.audit).toMatchObject({
    quantityAfter: "12.500000000000000001",
    costBasisAfter: "5126.562500000000000479625000000000000009",
  });

  const editButton = createdRow.getByRole("button", { name: "Edit buy event 2" });
  await editButton.click();
  const editDrawer = page.getByRole("dialog", { name: "Edit ledger event" });
  await expect(editDrawer.getByLabel("Quantity")).toBeFocused();
  await editDrawer.getByLabel("Quantity").fill("3");
  await editDrawer.getByLabel("Unit price").fill("451");
  await editDrawer.getByLabel("Fees").fill("1.25");
  await editDrawer.getByLabel("Notes (Markdown, optional)").fill("Edited allocation note");
  await editDrawer.getByRole("button", { name: "Save ledger changes" }).click();
  await expect(editDrawer).toBeHidden();
  await expect(ledgerTable(page).getByRole("button", { name: "Edit buy event 2" })).toBeFocused();
  await expect(page.getByText("Edited allocation note", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Audit after event 2" }).getByText("13", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Audit after event 2" })
      .getByText("5,354.25 USD", { exact: true }),
  ).toBeVisible();
  expect(fixture.ledgerEvents()[1]?.audit).toMatchObject({
    quantityAfter: "13",
    costBasisAfter: "5354.25",
  });

  const deleteButton = ledgerTable(page).getByRole("button", { name: "Delete buy event 2" });
  await deleteButton.click();
  const deleteDialog = page.getByRole("dialog", { name: "Delete ledger event?" });
  const keep = deleteDialog.getByRole("button", { name: "Keep event" });
  await expect(keep).toBeFocused();
  await page.mouse.click(1, 1);
  await expect(deleteDialog).toBeVisible();
  await deleteDialog.getByRole("button", { name: "Delete event permanently" }).click();
  await expect(deleteDialog).toBeHidden();
  await expect(page.getByText("Edited allocation note", { exact: true })).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(ledgerTable(page).getByRole("row")).toHaveCount(2);
  expect(fixture.ledgerEvents()).toHaveLength(1);

  const create = fixture.requests.find(
    (request) =>
      request.method === "POST" &&
      request.pathname.endsWith(`/positions/${fixtureAssetId}/ledger-events`),
  );
  const update = fixture.requests.find(
    (request) =>
      request.method === "PATCH" && request.pathname.startsWith("/api/v1/ledger-events/"),
  );
  const deletion = fixture.requests.find(
    (request) =>
      request.method === "DELETE" && request.pathname.startsWith("/api/v1/ledger-events/"),
  );
  expect(create?.headers["idempotency-key"]).toMatch(/^[0-9a-f-]{36}$/i);
  expect(create?.body).toEqual({
    eventType: "BUY",
    quantity: "2.500000000000000001",
    unitPrice: "450.125000000000000009",
    currency: "USD",
    fees: "1.250000000000000007",
    effectiveAt: "2026-07-10T02:30:00.000Z",
    noteMarkdown: "Planned **second lot**",
  });
  expect(
    fixture.requests.filter(
      (request) =>
        request.method === "POST" &&
        request.pathname.endsWith(`/positions/${fixtureAssetId}/ledger-events`),
    ),
  ).toHaveLength(1);
  expect(update?.headers["if-match"]).toMatch(/^"ledger-/);
  expect(update?.body).toEqual(
    expect.objectContaining({ quantity: "3", unitPrice: "451", fees: "1.25" }),
  );
  expect(deletion?.headers["if-match"]).toMatch(/^"ledger-/);
  expect(deletion?.headers["x-confirm-destructive"]).toBe("delete-ledger-event");
  expect(mutationRequests(fixture)).toHaveLength(3);
  expectNoBrowserProblems(problems);
});

test("oversell rejection preserves the exact draft and leaves the ledger projection unchanged", async ({
  page,
}, testInfo) => {
  requireDesktopReferenceProject(testInfo);
  const fixture = await installFunctionalAppRoutes(page);
  const problems = monitorBrowserProblems(page);

  await openPosition(page);
  const before = fixture.ledgerEvents();
  const { drawer } = await openRecordDrawer(page);
  await drawer.getByLabel("Event type").selectOption("SELL");
  await drawer.getByLabel("Quantity").fill("10.000000000000000001");
  await drawer.getByLabel("Unit price").fill("500");
  await drawer.getByLabel("Fees").fill("0");
  await drawer.getByLabel("Effective date and time").fill("2026-07-10T10:30");
  await drawer.getByLabel("Notes (Markdown, optional)").fill("Rejected oversell stays local");
  await drawer.getByRole("button", { name: "Save ledger event" }).click();

  await expect(drawer.getByRole("alert")).toContainText(/oversell|exceeds the available quantity/i);
  await expect(drawer.getByLabel("Quantity")).toHaveValue("10.000000000000000001");
  await expect(drawer.getByLabel("Notes (Markdown, optional)")).toHaveValue(
    "Rejected oversell stays local",
  );
  expect(fixture.ledgerEvents()).toEqual(before);

  await drawer.getByRole("button", { name: "Close ledger editor" }).click();
  const discard = page.getByRole("dialog", { name: "Discard unsaved ledger changes?" });
  await discard.getByRole("button", { name: "Discard and leave" }).click();
  await expect(drawer).toBeHidden();
  await expect(ledgerTable(page).getByRole("row")).toHaveCount(2);
  await expect(
    page.getByRole("region", { name: "Audit after event 1" }).getByText("10", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Audit after event 1" })
      .getByText("4,000 USD", { exact: true }),
  ).toBeVisible();

  expect(problems.consoleErrors).toEqual([expect.stringContaining("422 (Unprocessable Entity)")]);
  expect(problems.pageErrors).toEqual([]);
  expect(problems.failedRequests).toEqual([]);
});

test("a confirmed snapshot reset adds an audit baseline without erasing earlier history", async ({
  page,
}, testInfo) => {
  requireDesktopReferenceProject(testInfo);
  const fixture = await installFunctionalAppRoutes(page);
  const problems = monitorBrowserProblems(page);

  await openPosition(page);
  const { drawer } = await openRecordDrawer(page);
  await drawer.getByLabel("Event type").selectOption("POSITION_SNAPSHOT");
  await drawer.getByLabel("Quantity").fill("8.125");
  await drawer.getByLabel("Average unit cost").fill("425.50");
  await drawer.getByLabel("Effective date and time").fill("2026-07-11T09:15");
  await drawer.getByLabel("Notes (Markdown, optional)").fill("Confirmed inventory baseline");
  await drawer.getByLabel(/I understand this snapshot resets/i).check();
  await drawer.getByRole("button", { name: "Save ledger event" }).click();

  await expect(drawer).toBeHidden();
  await expect(ledgerTable(page).getByRole("row")).toHaveCount(3);
  await expect(page.getByText("Opening position snapshot", { exact: true })).toBeVisible();
  await expect(page.getByText("Confirmed inventory baseline", { exact: true })).toBeVisible();
  const resetAudit = page.getByRole("region", { name: "Audit after event 2" });
  await expect(resetAudit.getByText("8.125", { exact: true })).toBeVisible();
  await expect(resetAudit.getByText("3,457.19 USD", { exact: true })).toBeVisible();
  await expect(resetAudit.getByText("425.5 USD", { exact: true })).toBeVisible();
  expect(fixture.ledgerEvents()[1]?.audit).toMatchObject({
    quantityAfter: "8.125",
    costBasisAfter: "3457.1875",
    averageCostAfter: "425.5",
  });
  expect(fixture.ledgerEvents()).toHaveLength(2);

  const request = fixture.requests.find(
    (candidate) =>
      candidate.method === "POST" &&
      candidate.pathname.endsWith(`/positions/${fixtureAssetId}/ledger-events`),
  );
  expect(request?.body).toEqual({
    eventType: "POSITION_SNAPSHOT",
    quantity: "8.125",
    averageUnitCost: "425.50",
    currency: "USD",
    effectiveAt: "2026-07-11T01:15:00.000Z",
    noteMarkdown: "Confirmed inventory baseline",
    resetConfirmed: true,
  });
  expectNoBrowserProblems(problems);
});
