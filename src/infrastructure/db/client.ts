import { chmodSync, existsSync, mkdirSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";

import { defaultMigrationsFolder, runMigrations, type ApplicationDatabase } from "./migrations";
import { databaseSchema } from "./schema";

export const DATABASE_BUSY_TIMEOUT_MS = 5_000;
export const DEFAULT_DATABASE_URL = "file:./.data/raz-trader.sqlite";

export interface CreateDatabaseClientOptions {
  readonly filePath: string;
  readonly migrate?: boolean;
  readonly migrationsFolder?: string;
  readonly readonly?: boolean;
}

export interface ResolveDatabaseFilePathOptions {
  readonly cwd?: string;
  readonly databaseUrl?: string;
  readonly dataDirectory?: string;
}

export class DatabaseClient {
  readonly filePath: string;
  readonly sqlite: Database.Database;
  readonly orm: ApplicationDatabase;
  private closed = false;

  constructor(filePath: string, sqlite: Database.Database, orm: ApplicationDatabase) {
    this.filePath = filePath;
    this.sqlite = sqlite;
    this.orm = orm;
  }

  get isClosed(): boolean {
    return this.closed;
  }

  close(): void {
    if (this.closed) {
      return;
    }

    this.sqlite.close();
    this.closed = true;
  }
}

function ensurePrivateParentDirectory(filePath: string): void {
  if (filePath === ":memory:") {
    return;
  }

  const directory = dirname(filePath);
  mkdirSync(/* turbopackIgnore: true */ directory, { mode: 0o700, recursive: true });
  try {
    chmodSync(/* turbopackIgnore: true */ directory, 0o700);
  } catch {
    // Windows and some mounted filesystems do not implement POSIX permission bits.
  }
}

function ensurePrivateDatabaseFiles(filePath: string): void {
  if (filePath === ":memory:") return;
  for (const candidate of [filePath, `${filePath}-wal`, `${filePath}-shm`]) {
    if (!existsSync(/* turbopackIgnore: true */ candidate)) continue;
    try {
      chmodSync(/* turbopackIgnore: true */ candidate, 0o600);
    } catch {
      // Windows and some mounted filesystems do not implement POSIX permission bits.
    }
  }
}

function configureConnection(sqlite: Database.Database, readonly: boolean): void {
  sqlite.pragma(`busy_timeout = ${DATABASE_BUSY_TIMEOUT_MS}`);
  sqlite.pragma("foreign_keys = ON");

  const journalMode = readonly
    ? sqlite.pragma("journal_mode", { simple: true })
    : sqlite.pragma("journal_mode = WAL", { simple: true });
  sqlite.pragma("synchronous = FULL");

  if (sqlite.pragma("foreign_keys", { simple: true }) !== 1) {
    throw new Error("SQLite foreign-key enforcement could not be enabled");
  }
  if (journalMode !== "wal") {
    throw new Error("SQLite WAL journal mode could not be enabled");
  }
  if (sqlite.pragma("synchronous", { simple: true }) !== 2) {
    throw new Error("SQLite synchronous FULL durability could not be enabled");
  }
  if (sqlite.pragma("busy_timeout", { simple: true }) !== DATABASE_BUSY_TIMEOUT_MS) {
    throw new Error("SQLite busy timeout could not be configured");
  }
}

export function createDatabaseClient(options: CreateDatabaseClientOptions): DatabaseClient {
  const filePath =
    options.filePath === ":memory:"
      ? options.filePath
      : resolve(/* turbopackIgnore: true */ options.filePath);
  const readonly = options.readonly ?? false;
  ensurePrivateParentDirectory(filePath);

  const sqlite = new Database(filePath, {
    fileMustExist: readonly,
    readonly,
  });

  try {
    configureConnection(sqlite, readonly);
    const orm = drizzle(sqlite, { schema: databaseSchema });
    const client = new DatabaseClient(filePath, sqlite, orm);

    if (options.migrate ?? true) {
      if (readonly) {
        throw new Error("Migrations cannot run through a read-only database connection");
      }
      runMigrations(orm, options.migrationsFolder ?? defaultMigrationsFolder);
    }

    ensurePrivateDatabaseFiles(filePath);

    return client;
  } catch (error) {
    sqlite.close();
    throw error;
  }
}

export function resolveDatabaseFilePath(options: ResolveDatabaseFilePathOptions = {}): string {
  const cwd = options.cwd ?? process.cwd();
  const configured = options.databaseUrl ?? process.env.DATABASE_URL;

  if (configured !== undefined && configured.length > 0) {
    if (configured === ":memory:" || configured === "file::memory:") {
      return ":memory:";
    }
    if (!configured.startsWith("file:")) {
      throw new Error("DATABASE_URL must use the file: scheme");
    }

    if (configured.startsWith("file://")) {
      return resolve(/* turbopackIgnore: true */ fileURLToPath(configured));
    }

    const configuredPath = configured.slice("file:".length);
    if (configuredPath.length === 0) {
      throw new Error("DATABASE_URL must identify a SQLite file");
    }
    return isAbsolute(configuredPath)
      ? resolve(/* turbopackIgnore: true */ configuredPath)
      : resolve(/* turbopackIgnore: true */ cwd, configuredPath);
  }

  if (options.dataDirectory !== undefined) {
    return resolve(/* turbopackIgnore: true */ cwd, options.dataDirectory, "raz-trader.sqlite");
  }

  return resolve(/* turbopackIgnore: true */ cwd, DEFAULT_DATABASE_URL.slice("file:".length));
}

const processClientsSymbol = Symbol.for("raz-trader.database-clients");
const globalDatabaseState = globalThis as typeof globalThis & {
  [processClientsSymbol]?: Map<string, DatabaseClient>;
};
const processClients =
  globalDatabaseState[processClientsSymbol] ?? new Map<string, DatabaseClient>();
globalDatabaseState[processClientsSymbol] = processClients;

export function getProcessDatabaseClient(
  options: ResolveDatabaseFilePathOptions &
    Pick<CreateDatabaseClientOptions, "migrationsFolder"> = {},
): DatabaseClient {
  const filePath = resolveDatabaseFilePath(options);
  const existing = processClients.get(filePath);
  if (existing !== undefined && !existing.isClosed) {
    return existing;
  }

  const client = createDatabaseClient({
    filePath,
    migrate: true,
    migrationsFolder: options.migrationsFolder,
  });
  processClients.set(filePath, client);
  return client;
}

export function closeProcessDatabaseClients(): void {
  for (const client of processClients.values()) {
    client.close();
  }
  processClients.clear();
}
