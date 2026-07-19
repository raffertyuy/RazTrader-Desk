import { themePreferences } from "../db/schema";
import type { DatabaseClient } from "../db/client";
import { DatabaseRepository } from "./database-repository";

export type ThemePreference = (typeof themePreferences)[number];

interface PreferencesDatabaseRow {
  readonly base_currency: string;
  readonly theme: ThemePreference;
  readonly timezone: string;
  readonly selected_refresh_seconds: number;
  readonly watchlist_refresh_seconds: number;
  readonly updated_at_ms: number;
}

export interface PreferencesRecord {
  readonly baseCurrency: string;
  readonly theme: ThemePreference;
  readonly timezone: string;
  readonly selectedRefreshSeconds: number;
  readonly watchlistRefreshSeconds: number;
  readonly updatedAt: string;
}

export interface UpdatePreferencesInput {
  readonly baseCurrency: string;
  readonly theme: ThemePreference;
  readonly timezone: string;
  readonly selectedRefreshSeconds: number;
  readonly watchlistRefreshSeconds: number;
  readonly expectedUpdatedAt: string;
  readonly updatedAt: string;
}

export class PreferencesConflictError extends Error {
  readonly code = "PREFERENCES_CONFLICT";

  constructor() {
    super("Preferences changed after they were loaded");
    this.name = "PreferencesConflictError";
  }
}

function toMs(value: string, field: string): number {
  const milliseconds = Date.parse(value);
  if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) {
    throw new TypeError(`${field} must be a valid non-negative UTC instant`);
  }
  return milliseconds;
}

function mapPreferences(row: PreferencesDatabaseRow): PreferencesRecord {
  return {
    baseCurrency: row.base_currency,
    theme: row.theme,
    timezone: row.timezone,
    selectedRefreshSeconds: row.selected_refresh_seconds,
    watchlistRefreshSeconds: row.watchlist_refresh_seconds,
    updatedAt: new Date(row.updated_at_ms).toISOString(),
  };
}

export class PreferencesRepository extends DatabaseRepository implements PreferencesRepositoryPort {
  private readonly now: () => Date;

  constructor(client: DatabaseClient, now: () => Date = () => new Date()) {
    super(client);
    this.now = now;
  }

  get(): PreferencesRecord {
    const row = this.client.sqlite
      .prepare(
        `SELECT base_currency, theme, timezone, selected_refresh_seconds,
                watchlist_refresh_seconds, updated_at_ms
         FROM user_preferences WHERE id = 1`,
      )
      .get() as PreferencesDatabaseRow | undefined;
    if (row === undefined) throw new Error("The singleton preferences row is missing");
    return mapPreferences(row);
  }

  initializeDefaultTimezone(timezone: string): PreferencesRecord {
    this.client.sqlite
      .prepare(
        `UPDATE user_preferences
         SET timezone = ?
         WHERE id = 1 AND updated_at_ms = 0`,
      )
      .run(timezone);
    return this.get();
  }

  update(input: Omit<PreferencesRecord, "updatedAt">): PreferencesRecord;
  update(input: UpdatePreferencesInput): PreferencesRecord;
  update(input: Omit<PreferencesRecord, "updatedAt"> | UpdatePreferencesInput): PreferencesRecord {
    if (!("expectedUpdatedAt" in input)) {
      const current = this.get();
      const updatedAtMs = Math.max(
        this.now().getTime(),
        toMs(current.updatedAt, "stored updatedAt") + 1,
      );
      return this.updateDetailed({
        ...input,
        expectedUpdatedAt: current.updatedAt,
        updatedAt: new Date(updatedAtMs).toISOString(),
      });
    }
    return this.updateDetailed(input);
  }

  private updateDetailed(input: UpdatePreferencesInput): PreferencesRecord {
    const expectedUpdatedAtMs = toMs(input.expectedUpdatedAt, "expectedUpdatedAt");
    const updatedAtMs = toMs(input.updatedAt, "updatedAt");
    if (updatedAtMs <= expectedUpdatedAtMs) {
      throw new TypeError("updatedAt must advance the preferences version");
    }

    return this.immediate(() => {
      const result = this.client.sqlite
        .prepare(
          `UPDATE user_preferences SET
             base_currency = ?, theme = ?, timezone = ?, selected_refresh_seconds = ?,
             watchlist_refresh_seconds = ?, updated_at_ms = ?
           WHERE id = 1 AND updated_at_ms = ?`,
        )
        .run(
          input.baseCurrency,
          input.theme,
          input.timezone,
          input.selectedRefreshSeconds,
          input.watchlistRefreshSeconds,
          updatedAtMs,
          expectedUpdatedAtMs,
        );
      if (result.changes !== 1) throw new PreferencesConflictError();
      return this.get();
    });
  }
}
import type { PreferencesRepositoryPort } from "../../application/ports/repositories";
