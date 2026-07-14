import { resolve } from "node:path";

import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { databaseSchema } from "./schema";

// The directory is runtime-selected from the application root. Tell Turbopack not to
// conservatively trace every file below process.cwd(); next.config.ts includes only the
// reviewed migration tree in server route traces.
export const defaultMigrationsFolder = resolve(
  /* turbopackIgnore: true */ process.cwd(),
  "drizzle",
);

export type ApplicationDatabase = BetterSQLite3Database<typeof databaseSchema>;

/** Apply only the reviewed SQL migrations committed in the migration directory. */
export function runMigrations(
  database: ApplicationDatabase,
  migrationsFolder = defaultMigrationsFolder,
): void {
  migrate(database, { migrationsFolder });
}
