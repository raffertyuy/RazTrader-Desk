import { expect, test, type Route } from "@playwright/test";

import { installFunctionalAppRoutes } from "./support/functional-app-fixture";
import { monitorBrowserProblems } from "./support/local-app-fixture";

function diagnosticsBody(state: "GATEWAY_UNREACHABLE" | "LOGIN_REQUIRED") {
  return JSON.stringify({
    data: {
      state,
      checkedAt: "2026-07-18T12:00:00.000Z",
      authenticated: false,
      gatewayOrigin: "https://127.0.0.1:5000",
      loginUrl: state === "LOGIN_REQUIRED" ? "https://127.0.0.1:5000/" : null,
      retryAfterSeconds: null,
      safeMessage:
        state === "LOGIN_REQUIRED"
          ? "Open the local IBKR gateway login page and authenticate."
          : "The local IBKR Client Portal Gateway could not be reached.",
      fallbackActive: true,
    },
    meta: {
      requestId: "99999999-9999-4999-8999-999999999999",
      generatedAt: "2026-07-18T12:00:00.000Z",
    },
  });
}

async function fulfillDiagnostics(route: Route, state: "GATEWAY_UNREACHABLE" | "LOGIN_REQUIRED") {
  await route.fulfill({
    status: 200,
    contentType: "application/json; charset=utf-8",
    headers: { "cache-control": "no-store" },
    body: diagnosticsBody(state),
  });
}

test("settings explains degraded IBKR status and exposes only the fixed local login action", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-chromium",
    "The IBKR diagnostics journey runs once in desktop Chromium.",
  );
  await installFunctionalAppRoutes(page);
  let statusReads = 0;
  await page.route("**/api/v1/ibkr/status", async (route) => {
    statusReads += 1;
    await fulfillDiagnostics(route, statusReads === 1 ? "GATEWAY_UNREACHABLE" : "LOGIN_REQUIRED");
  });
  const problems = monitorBrowserProblems(page);

  await page.goto("/watchlist");
  await page.getByRole("button", { name: "Open settings" }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings).toBeVisible();
  await expect(settings).toContainText("Interactive Brokers");
  await expect(settings).toContainText("GATEWAY UNREACHABLE");
  await expect(settings).toContainText("Yahoo Finance fallback is active");
  await expect(settings).toContainText("https://127.0.0.1:5000");
  await expect(settings.getByRole("link", { name: "Open local IBKR login" })).toHaveCount(0);

  await settings.getByRole("button", { name: "Refresh IBKR status" }).click();
  await expect(settings).toContainText("LOGIN REQUIRED");
  const login = settings.getByRole("link", { name: "Open local IBKR login" });
  await expect(login).toHaveAttribute("href", "https://127.0.0.1:5000/");
  await expect(login).toHaveAttribute("target", "_blank");
  await expect(login).toHaveAttribute("rel", /noopener/);

  expect(problems.consoleErrors).toEqual([]);
  expect(problems.pageErrors).toEqual([]);
  expect(problems.failedRequests).toEqual([]);
});
