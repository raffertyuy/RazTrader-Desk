import { createRequire } from "node:module";

import { defineConfig, devices } from "@playwright/test";

const require = createRequire(import.meta.url);
const nextCli = require.resolve("next/dist/bin/next");
const port = Number(process.env.RAZ_E2E_PORT ?? 3000);
const baseURL = `http://127.0.0.1:${port}`;
const dataDirectory = process.env.RAZ_E2E_DATA_DIR ?? ".data/e2e";
const productionServer = process.env.RAZ_E2E_PRODUCTION === "true";
const referenceRun = process.env.RAZ_E2E_REFERENCE === "true";
const externalServer = process.env.RAZ_E2E_EXTERNAL_SERVER === "true";
const runtimeSecurityTests = /runtime-security\.spec\.ts/;

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "test-results",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: referenceRun || process.env.CI ? 1 : 4,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  use: {
    baseURL,
    trace: referenceRun ? "off" : "retain-on-failure",
    screenshot: referenceRun ? "off" : "only-on-failure",
    video: referenceRun ? "off" : "retain-on-failure",
    serviceWorkers: "block",
    locale: "en-SG",
    timezoneId: "Asia/Singapore",
  },
  webServer: {
    command: `"${process.execPath}" "${nextCli}" ${productionServer ? "start" : "dev"} --hostname 127.0.0.1 --port ${port}`,
    url: `${baseURL}/api/v1/health`,
    reuseExistingServer: externalServer || (!referenceRun && !process.env.CI),
    timeout: 120_000,
    stdout: productionServer ? "ignore" : "pipe",
    stderr: "pipe",
    env: {
      ...process.env,
      RAZ_DATA_DIR: dataDirectory,
      DATABASE_URL: `file:./${dataDirectory.replaceAll("\\", "/")}/raz-trader.sqlite`,
      RAZ_MARKET_DATA_MODE: "fixture",
      RAZ_ENABLE_TEST_FIXTURES: "true",
    },
  },
  projects: [
    {
      name: "runtime-chromium",
      testMatch: runtimeSecurityTests,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
        hasTouch: false,
        isMobile: false,
        locale: "en-US",
        timezoneId: "Asia/Singapore",
        serviceWorkers: "block",
      },
    },
    {
      name: "desktop-chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
        hasTouch: false,
        isMobile: false,
        locale: "en-US",
        timezoneId: "Asia/Singapore",
        serviceWorkers: "allow",
      },
    },
  ],
});
