import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseEnv } from "node:util";

import type { DatabaseClient } from "../src/infrastructure/db/client";

import {
  assertSupportedRuntime,
  readPinnedNodeVersion,
  RuntimePreflightError,
} from "./require-runtime";

type DatabaseClientModule = typeof import("../src/infrastructure/db/client");

let databaseClientModule: DatabaseClientModule | undefined;
let databaseClientLoadFailure: unknown;

try {
  assertSupportedRuntime();
} catch (error) {
  databaseClientLoadFailure = error;
}

if (databaseClientLoadFailure === undefined) {
  try {
    databaseClientModule = await import("../src/infrastructure/db/client");
  } catch (error) {
    databaseClientLoadFailure = error;
  }
}

export const GENERIC_MIGRATION_FAILURE_MESSAGE =
  "Database migration failed. Review the local application logs.";

function loadDatabaseClientModule(): DatabaseClientModule {
  if (databaseClientLoadFailure !== undefined) throw databaseClientLoadFailure;
  if (databaseClientModule === undefined) {
    throw new Error("Database client failed to initialize.");
  }
  return databaseClientModule;
}

function readErrorProperty(value: object, property: "cause" | "code" | "message"): unknown {
  try {
    return Reflect.get(value, property);
  } catch {
    return undefined;
  }
}

export function isNativeRuntimeFailure(error: unknown): boolean {
  const pending: unknown[] = [error];
  const visited = new Set<object>();

  for (let depth = 0; pending.length > 0 && depth < 4; depth += 1) {
    const current = pending.shift();
    if ((typeof current !== "object" || current === null) && typeof current !== "string") {
      continue;
    }

    if (typeof current === "string") {
      if (hasNativeRuntimeMarker(current)) return true;
      continue;
    }

    if (visited.has(current)) continue;
    visited.add(current);

    const code = readErrorProperty(current, "code");
    if (code === "ERR_DLOPEN_FAILED") return true;

    const message = readErrorProperty(current, "message");
    if (typeof message === "string" && hasNativeRuntimeMarker(message)) return true;

    const cause = readErrorProperty(current, "cause");
    if (cause !== undefined) pending.push(cause);
  }

  return false;
}

function hasNativeRuntimeMarker(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("node_module_version") ||
    normalized.includes("compiled against a different node.js version") ||
    normalized.includes("module did not self-register") ||
    normalized.includes("not a valid win32 application") ||
    normalized.includes("invalid elf header") ||
    normalized.includes("better_sqlite3.node")
  );
}

function nativeRuntimeFailureMessage(pinnedVersion: string): string {
  const publicVersion = /^\d+\.\d+\.\d+$/u.test(pinnedVersion)
    ? pinnedVersion
    : "the pinned version";
  return `RazTrader Desk could not load its native database dependency for Node.js ${publicVersion}. Activate Node.js ${publicVersion}, run npm ci, then retry.`;
}

export function getMigrationFailureMessage(
  error: unknown,
  pinnedVersion: string = readPinnedNodeVersion(),
): string {
  if (error instanceof RuntimePreflightError) return error.message;
  if (isNativeRuntimeFailure(error)) return nativeRuntimeFailureMessage(pinnedVersion);
  return GENERIC_MIGRATION_FAILURE_MESSAGE;
}

export function migrateDatabaseFromEnvironment(
  environment: NodeJS.ProcessEnv = process.env,
): DatabaseClient {
  const { createDatabaseClient, resolveDatabaseFilePath } = loadDatabaseClientModule();
  const filePath = resolveDatabaseFilePath({
    cwd: process.cwd(),
    databaseUrl: environment.DATABASE_URL,
    dataDirectory: environment.RAZ_DATA_DIR,
  });
  return createDatabaseClient({ filePath, migrate: true });
}

export function loadLocalEnvironment(
  environment: NodeJS.ProcessEnv = process.env,
  cwd: string = process.cwd(),
): void {
  const filePath = resolve(cwd, ".env.local");
  if (!existsSync(filePath)) return;

  const configured = parseEnv(readFileSync(filePath, "utf8"));
  for (const [key, value] of Object.entries(configured)) {
    environment[key] ??= value;
  }
}

export async function main(): Promise<void> {
  assertSupportedRuntime();
  loadLocalEnvironment();
  const client = migrateDatabaseFromEnvironment();
  try {
    process.stdout.write("Database migrations completed successfully.\n");
  } finally {
    client.close();
  }
}

const entryPoint = process.argv[1];
if (entryPoint !== undefined && import.meta.url === pathToFileURL(resolve(entryPoint)).href) {
  void main().catch((error: unknown) => {
    let message = GENERIC_MIGRATION_FAILURE_MESSAGE;
    try {
      message = getMigrationFailureMessage(error);
    } catch {
      // Keep the command public-safe even if the pinned runtime file cannot be read.
    }
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  });
}
