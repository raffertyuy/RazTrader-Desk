import { expect, test } from "@playwright/test";

import {
  expectNoBrowserProblems,
  installDeterministicAppRoutes,
  monitorBrowserProblems,
} from "./support/local-app-fixture";

const developmentEvalToken = "'unsafe-eval'";

test("the active runtime serves the workspace with its environment-specific security policy", async ({
  page,
}) => {
  await installDeterministicAppRoutes(page);
  const problems = monitorBrowserProblems(page);

  const response = await page.goto("/watchlist", { waitUntil: "domcontentloaded" });

  expect(response, "the workspace navigation response").not.toBeNull();
  expect(response?.ok(), "the workspace navigation status").toBe(true);
  await expect(page.getByRole("heading", { level: 1, name: "Watchlist" })).toBeVisible();

  const policy = response?.headers()["content-security-policy"];
  expect(policy, "the workspace Content-Security-Policy response header").toBeDefined();
  expect(policy).toContain("script-src 'self' 'unsafe-inline'");
  expect(policy).toContain("worker-src 'none'");
  expect(policy).toContain("manifest-src 'none'");

  const navigation = page.getByRole("navigation", { name: "Primary workspace" });
  await expect(navigation.getByRole("link", { name: "Watchlist" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(navigation.getByRole("link", { name: "Portfolio" })).toBeVisible();
  await expect(navigation.getByRole("link", { name: "Import" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    "the supported desktop viewport must not gain page-level horizontal overflow",
  ).toBe(true);

  if (process.env.RAZ_E2E_PRODUCTION === "true") {
    expect(policy).not.toContain(developmentEvalToken);
  } else {
    expect(policy).toContain(`script-src 'self' 'unsafe-inline' ${developmentEvalToken}`);
  }

  await page.waitForLoadState("networkidle");
  expectNoBrowserProblems(problems);
});

test("the local HTTP mutation guard ignores spoofed forwarded target metadata", async ({
  baseURL,
  request,
}) => {
  expect(baseURL).toBeDefined();
  const localOrigin = new URL(baseURL ?? "http://127.0.0.1").origin;

  const initial = await request.get("/api/v1/preferences");
  expect(initial.ok()).toBe(true);
  const initialEtag = initial.headers().etag;
  expect(initialEtag).toBeDefined();
  if (initialEtag === undefined) {
    throw new Error("The preferences response did not include its required ETag.");
  }
  const initialBody = (await initial.json()) as {
    readonly data: { readonly theme: "LIGHT" | "DARK" | "SYSTEM" };
  };
  const changedTheme = initialBody.data.theme === "DARK" ? "LIGHT" : "DARK";

  const forgedScheme = await request.patch("/api/v1/preferences", {
    headers: {
      "content-type": "application/json",
      "if-match": initialEtag,
      origin: localOrigin.replace(/^http:/u, "https:"),
      "sec-fetch-site": "same-origin",
      "x-forwarded-host": "attacker.test",
      "x-forwarded-proto": "https",
    },
    data: { theme: changedTheme },
  });
  expect(forgedScheme.status()).toBe(403);
  await expect(forgedScheme.json()).resolves.toMatchObject({
    error: { code: "ORIGIN_NOT_ALLOWED" },
  });

  const afterRejection = await request.get("/api/v1/preferences");
  expect(afterRejection.ok()).toBe(true);
  expect(afterRejection.headers().etag).toBe(initialEtag);

  const forwardedButMatching = await request.patch("/api/v1/preferences", {
    headers: {
      "content-type": "application/json",
      "if-match": initialEtag,
      origin: localOrigin,
      "sec-fetch-site": "same-origin",
      "x-forwarded-host": "attacker.test",
      "x-forwarded-proto": "https",
    },
    data: { theme: changedTheme },
  });
  expect(forwardedButMatching.ok()).toBe(true);

  const afterAccepted = await request.get("/api/v1/preferences");
  expect(afterAccepted.ok()).toBe(true);
  await expect(afterAccepted.json()).resolves.toMatchObject({
    data: { theme: changedTheme },
  });
});
