import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

interface PackageManifest {
  readonly scripts: Readonly<Record<string, string>>;
}

const manifest = JSON.parse(readFileSync("package.json", "utf8")) as PackageManifest;

describe("local runtime command contract", () => {
  it("defaults normal development and production to IPv4 loopback port 3000", () => {
    expect(manifest.scripts.dev).toBe("next dev --hostname 127.0.0.1 --port 3000");
    expect(manifest.scripts.start).toBe("next start --hostname 127.0.0.1 --port 3000");
  });

  it("keeps LAN startup warned and defaults it to the same port", () => {
    expect(manifest.scripts["dev:lan"]).toBe("tsx scripts/run-next-lan.ts dev");
    expect(manifest.scripts["start:lan"]).toBe("tsx scripts/run-next-lan.ts start");

    const warningSource = readFileSync("scripts/warn-lan.ts", "utf8");
    const lanRunnerSource = readFileSync("scripts/run-next-lan.ts", "utf8");
    expect(warningSource).toContain("unauthenticated local application");
    expect(warningSource).toContain("Do not expose it directly to the public internet");
    expect(lanRunnerSource).toContain('RAZ_LAN_MODE: "true"');
    expect(lanRunnerSource).toContain('"--hostname", "0.0.0.0"');
  });

  it("removes fixed-origin setup and aligns the browser-runner fallback", () => {
    const environmentExample = readFileSync(".env.example", "utf8");
    const browserRunner = readFileSync("playwright.config.ts", "utf8");
    const playwrightRunner = readFileSync("scripts/run-playwright.ts", "utf8");

    expect(environmentExample).not.toContain("RAZ_APP_ORIGIN");
    expect(browserRunner).toContain("process.env.RAZ_E2E_PORT ?? 3000");
    expect(browserRunner).not.toContain("RAZ_APP_ORIGIN");
    expect(playwrightRunner).toMatch(/"build"\],\s*testEnvironment,/u);
  });
});
