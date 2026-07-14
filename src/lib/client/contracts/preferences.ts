export type ThemePreference = "LIGHT" | "DARK" | "SYSTEM";

export interface PreferencesDto {
  readonly baseCurrency: string;
  readonly theme: ThemePreference;
  readonly timezone: string;
  readonly selectedRefreshSeconds: number;
  readonly watchlistRefreshSeconds: number;
  readonly updatedAt: string;
  readonly version: number;
}

export interface PreferencesPatchDto {
  readonly baseCurrency?: string;
  readonly theme?: ThemePreference;
  readonly timezone?: string;
  readonly selectedRefreshSeconds?: number;
  readonly watchlistRefreshSeconds?: number;
}
