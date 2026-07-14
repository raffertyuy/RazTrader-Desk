import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { ConfigError, loadConfig, publicConfigDiagnostics } from "../../../src/lib/config/env";

describe("runtime configuration", () => {
  it("uses private loopback defaults and resolves local paths", () => {
    const cwd = resolve("fixture-project");
    const config = loadConfig({}, cwd);

    expect(config.marketDataMode).toBe("yahoo");
    expect(config).not.toHaveProperty("appOrigin");
    expect(config.dataDirectory).toBe(resolve(cwd, ".data"));
    expect(config.databasePath).toBe(resolve(cwd, ".data", "raz-trader.sqlite"));
    expect(config.fixtureData).toBe(false);
    expect(config.defaultTimezone).toBe("Asia/Singapore");
  });

  it("rejects unknown provider modes", () => {
    expect(() => loadConfig({ RAZ_MARKET_DATA_MODE: "demo" })).toThrow(ConfigError);
  });

  it("accepts an IANA default timezone and rejects fixed-offset abbreviations", () => {
    expect(loadConfig({ RAZ_DEFAULT_TIMEZONE: "America/New_York" }).defaultTimezone).toBe(
      "America/New_York",
    );
    expect(() => loadConfig({ RAZ_DEFAULT_TIMEZONE: "UTC+8" })).toThrow(ConfigError);
  });

  it("fails closed when fixture mode lacks the explicit test guard", () => {
    expect(() => loadConfig({ RAZ_MARKET_DATA_MODE: "fixture" })).toThrow(
      /RAZ_ENABLE_TEST_FIXTURES/,
    );
  });

  it("labels deliberately enabled fixture data", () => {
    const config = loadConfig({
      RAZ_MARKET_DATA_MODE: "fixture",
      RAZ_ENABLE_TEST_FIXTURES: "true",
    });

    expect(config.fixtureData).toBe(true);
    expect(config.providerLabel).toMatch(/fixture/i);
  });

  it("ignores the obsolete application-origin setting without exposing diagnostics", () => {
    const legacyValue = "not-an-http-origin";
    const config = loadConfig({ RAZ_APP_ORIGIN: legacyValue });
    const diagnostics = publicConfigDiagnostics(config);

    expect(config).not.toHaveProperty("appOrigin");
    expect(diagnostics).not.toHaveProperty("appOrigin");
    expect(JSON.stringify(diagnostics)).not.toContain(legacyValue);
  });

  it("never includes private paths or unrelated environment values in diagnostics", () => {
    const config = loadConfig(
      {
        RAZ_DATA_DIR: "C:/private/portfolio",
        DATABASE_URL: "file:C:/private/portfolio/secret.sqlite",
        RAZ_MARKET_DATA_MODE: "offline",
        SECRET_TOKEN: "do-not-print",
      },
      "C:/project",
    );

    const encoded = JSON.stringify(publicConfigDiagnostics(config));
    expect(encoded).not.toContain("private");
    expect(encoded).not.toContain("secret.sqlite");
    expect(encoded).not.toContain("do-not-print");
    expect(encoded).toContain("offline");
  });
});
