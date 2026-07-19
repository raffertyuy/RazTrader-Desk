import { isIP } from "node:net";
import { isAbsolute, resolve } from "node:path";

import { z } from "zod";
import { isIanaTimezone } from "@/lib/time";

const rawEnvironmentSchema = z.object({
  RAZ_DATA_DIR: z.string().trim().min(1).optional(),
  DATABASE_URL: z.string().trim().min(1).optional(),
  RAZ_MARKET_DATA_MODE: z.enum(["yahoo", "hybrid", "ibkr", "offline", "fixture"]).optional(),
  RAZ_ENABLE_TEST_FIXTURES: z.enum(["true", "false"]).optional(),
  RAZ_IBKR_BASE_URL: z.string().trim().min(1).optional(),
  RAZ_IBKR_TLS_MODE: z.enum(["strict", "local-self-signed"]).optional(),
  RAZ_LAN_MODE: z.enum(["true", "false"]).optional(),
  RAZ_DEFAULT_TIMEZONE: z.string().trim().min(1).max(100).refine(isIanaTimezone).optional(),
});

export type MarketDataMode = "yahoo" | "hybrid" | "ibkr" | "offline" | "fixture";
export type IbkrTlsMode = "strict" | "local-self-signed";

export interface IbkrRuntimeConfig {
  readonly enabled: boolean;
  readonly baseUrl: string;
  readonly origin: string;
  readonly loginUrl: string;
  readonly tlsMode: IbkrTlsMode;
}

export interface RuntimeConfig {
  readonly dataDirectory: string;
  readonly databasePath: string;
  readonly databaseUrl: string;
  readonly marketDataMode: MarketDataMode;
  readonly fixtureData: boolean;
  readonly providerLabel: string;
  readonly lanMode: boolean;
  readonly ibkr: IbkrRuntimeConfig;
  readonly defaultTimezone: string;
}

export class ConfigError extends Error {
  readonly code = "INVALID_CONFIGURATION";

  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

function resolveDatabasePath(databaseUrl: string, cwd: string): string {
  if (!databaseUrl.startsWith("file:")) {
    throw new ConfigError("DATABASE_URL must be a local file: SQLite URL.");
  }

  let path = databaseUrl.slice("file:".length);
  if (path.startsWith("///")) {
    try {
      path = decodeURIComponent(new URL(databaseUrl).pathname);
      if (/^\/[A-Za-z]:\//.test(path)) path = path.slice(1);
    } catch {
      throw new ConfigError("DATABASE_URL is not a valid local file URL.");
    }
  }
  if (path.length === 0 || path === ":memory:") {
    if (path === ":memory:") return path;
    throw new ConfigError("DATABASE_URL must identify a SQLite database file.");
  }
  return isAbsolute(path) ? resolve(path) : resolve(cwd, path);
}

function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  if (normalized === "localhost") return true;
  const version = isIP(normalized);
  if (version === 4) return normalized.startsWith("127.");
  if (version === 6) return normalized === "::1";
  return false;
}

function parseIbkrBaseUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigError("RAZ_IBKR_BASE_URL must be a valid HTTPS loopback URL.");
  }
  if (url.protocol !== "https:") {
    throw new ConfigError("RAZ_IBKR_BASE_URL must use HTTPS.");
  }
  if (!isLoopbackHostname(url.hostname)) {
    throw new ConfigError("RAZ_IBKR_BASE_URL must use localhost or a loopback IP address.");
  }
  if (
    url.username.length > 0 ||
    url.password.length > 0 ||
    url.search.length > 0 ||
    url.hash.length > 0
  ) {
    throw new ConfigError(
      "RAZ_IBKR_BASE_URL must not contain credentials, a query, or a fragment.",
    );
  }
  const path = url.pathname.replace(/\/+$/, "");
  if (path !== "/v1/api") {
    throw new ConfigError("RAZ_IBKR_BASE_URL must end with /v1/api.");
  }
  url.pathname = "/v1/api";
  return url;
}

function providerLabel(mode: MarketDataMode): string {
  switch (mode) {
    case "fixture":
      return "Synthetic fixture data (test only)";
    case "offline":
      return "Offline (no provider requests)";
    case "hybrid":
      return "IBKR preferred with Yahoo Finance research/fallback";
    case "ibkr":
      return "Interactive Brokers (strict read-only mode)";
    case "yahoo":
      return "Yahoo Finance (unofficial)";
  }
}

export function loadConfig(
  environment: Readonly<Record<string, string | undefined>> = process.env,
  cwd = process.cwd(),
): RuntimeConfig {
  const parsed = rawEnvironmentSchema.safeParse(environment);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join(".") ?? "environment";
    throw new ConfigError(`Invalid ${field} setting.`);
  }

  const dataDirectory = resolve(cwd, parsed.data.RAZ_DATA_DIR ?? ".data");
  const databaseUrl =
    parsed.data.DATABASE_URL ?? `file:${resolve(dataDirectory, "raz-trader.sqlite")}`;
  const databasePath = resolveDatabasePath(databaseUrl, cwd);
  const marketDataMode = parsed.data.RAZ_MARKET_DATA_MODE ?? "yahoo";
  const fixtureData = marketDataMode === "fixture";
  const lanMode = parsed.data.RAZ_LAN_MODE === "true";

  if (fixtureData && parsed.data.RAZ_ENABLE_TEST_FIXTURES !== "true") {
    throw new ConfigError(
      "Fixture mode is test-only and requires RAZ_ENABLE_TEST_FIXTURES=true; startup refused.",
    );
  }

  const ibkrRequested = marketDataMode === "hybrid" || marketDataMode === "ibkr";
  const ibkrUrl = parseIbkrBaseUrl(
    parsed.data.RAZ_IBKR_BASE_URL ?? "https://127.0.0.1:5000/v1/api",
  );
  const ibkrTlsMode = parsed.data.RAZ_IBKR_TLS_MODE ?? "local-self-signed";

  return {
    dataDirectory,
    databasePath,
    databaseUrl: databasePath === ":memory:" ? "file::memory:" : `file:${databasePath}`,
    marketDataMode,
    fixtureData,
    providerLabel: providerLabel(marketDataMode),
    lanMode,
    ibkr: {
      enabled: ibkrRequested && !lanMode,
      baseUrl: ibkrUrl.toString().replace(/\/$/, ""),
      origin: ibkrUrl.origin,
      loginUrl: `${ibkrUrl.origin}/`,
      tlsMode: ibkrTlsMode,
    },
    defaultTimezone: parsed.data.RAZ_DEFAULT_TIMEZONE ?? "Asia/Singapore",
  };
}

export function publicConfigDiagnostics(config: RuntimeConfig): Readonly<Record<string, unknown>> {
  return {
    marketDataMode: config.marketDataMode,
    fixtureData: config.fixtureData,
    providerLabel: config.providerLabel,
    lanMode: config.lanMode,
    defaultTimezone: config.defaultTimezone,
    dataDirectoryConfigured: true,
    databaseConfigured: true,
    ibkr: {
      enabled: config.ibkr.enabled,
      gatewayOrigin: config.ibkr.origin,
      tlsMode: config.ibkr.tlsMode,
    },
  };
}
