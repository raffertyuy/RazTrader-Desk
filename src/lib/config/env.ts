import { isAbsolute, resolve } from "node:path";

import { z } from "zod";
import { isIanaTimezone } from "@/lib/time";

const rawEnvironmentSchema = z.object({
  RAZ_DATA_DIR: z.string().trim().min(1).optional(),
  DATABASE_URL: z.string().trim().min(1).optional(),
  RAZ_MARKET_DATA_MODE: z.enum(["yahoo", "offline", "fixture"]).optional(),
  RAZ_ENABLE_TEST_FIXTURES: z.enum(["true", "false"]).optional(),
  RAZ_DEFAULT_TIMEZONE: z.string().trim().min(1).max(100).refine(isIanaTimezone).optional(),
});

export type MarketDataMode = "yahoo" | "offline" | "fixture";

export interface RuntimeConfig {
  readonly dataDirectory: string;
  readonly databasePath: string;
  readonly databaseUrl: string;
  readonly marketDataMode: MarketDataMode;
  readonly fixtureData: boolean;
  readonly providerLabel: string;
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

  if (fixtureData && parsed.data.RAZ_ENABLE_TEST_FIXTURES !== "true") {
    throw new ConfigError(
      "Fixture mode is test-only and requires RAZ_ENABLE_TEST_FIXTURES=true; startup refused.",
    );
  }

  return {
    dataDirectory,
    databasePath,
    databaseUrl: databasePath === ":memory:" ? "file::memory:" : `file:${databasePath}`,
    marketDataMode,
    fixtureData,
    providerLabel:
      marketDataMode === "fixture"
        ? "Synthetic fixture data (test only)"
        : marketDataMode === "offline"
          ? "Offline (no provider requests)"
          : "Yahoo Finance (unofficial)",
    defaultTimezone: parsed.data.RAZ_DEFAULT_TIMEZONE ?? "Asia/Singapore",
  };
}

export function publicConfigDiagnostics(config: RuntimeConfig): Readonly<Record<string, unknown>> {
  return {
    marketDataMode: config.marketDataMode,
    fixtureData: config.fixtureData,
    providerLabel: config.providerLabel,
    defaultTimezone: config.defaultTimezone,
    dataDirectoryConfigured: true,
    databaseConfigured: true,
  };
}
