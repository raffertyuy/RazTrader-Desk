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
    expect(config.lanMode).toBe(false);
    expect(config.ibkr).toMatchObject({
      enabled: false,
      baseUrl: "https://127.0.0.1:5000/v1/api",
      loginUrl: "https://127.0.0.1:5000/",
      origin: "https://127.0.0.1:5000",
      tlsMode: "local-self-signed",
    });
  });

  it("supports hybrid and strict IBKR modes without changing the Yahoo default", () => {
    expect(loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" })).toMatchObject({
      marketDataMode: "hybrid",
      providerLabel: expect.stringMatching(/IBKR preferred/i),
      ibkr: { enabled: true },
    });
    expect(loadConfig({ RAZ_MARKET_DATA_MODE: "ibkr" })).toMatchObject({
      marketDataMode: "ibkr",
      providerLabel: expect.stringMatching(/strict read-only/i),
      ibkr: { enabled: true },
    });
  });

  it("disables IBKR reads in unauthenticated LAN mode", () => {
    const hybridLan = loadConfig({
      RAZ_MARKET_DATA_MODE: "hybrid",
      RAZ_LAN_MODE: "true",
    });
    expect(hybridLan).toMatchObject({
      marketDataMode: "hybrid",
      lanMode: true,
      ibkr: { enabled: false },
    });
    expect(publicConfigDiagnostics(hybridLan)).toMatchObject({
      lanMode: true,
      ibkr: { enabled: false },
    });
  });

  it("accepts only fixed HTTPS loopback gateway origins", () => {
    expect(
      loadConfig({
        RAZ_MARKET_DATA_MODE: "hybrid",
        RAZ_IBKR_BASE_URL: "https://localhost:5443/v1/api/",
        RAZ_IBKR_TLS_MODE: "strict",
      }).ibkr,
    ).toEqual({
      enabled: true,
      baseUrl: "https://localhost:5443/v1/api",
      loginUrl: "https://localhost:5443/",
      origin: "https://localhost:5443",
      tlsMode: "strict",
    });

    for (const value of [
      "http://127.0.0.1:5000/v1/api",
      "https://192.168.1.20:5000/v1/api",
      "https://gateway.example/v1/api",
      "https://user:pass@localhost:5000/v1/api",
      "https://localhost:5000/other",
      "https://localhost:5000/v1/api?token=secret",
    ]) {
      expect(() => loadConfig({ RAZ_IBKR_BASE_URL: value })).toThrow(ConfigError);
    }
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
        RAZ_MARKET_DATA_MODE: "hybrid",
        RAZ_IBKR_BASE_URL: "https://localhost:5000/v1/api",
        SECRET_TOKEN: "do-not-print",
      },
      "C:/project",
    );

    const encoded = JSON.stringify(publicConfigDiagnostics(config));
    expect(encoded).not.toContain("private");
    expect(encoded).not.toContain("secret.sqlite");
    expect(encoded).not.toContain("do-not-print");
    expect(encoded).toContain("hybrid");
    expect(encoded).toContain("https://localhost:5000");
    expect(encoded).not.toContain("/v1/api");
  });
});
