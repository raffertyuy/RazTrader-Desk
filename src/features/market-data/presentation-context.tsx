"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useTheme, type ThemePreference } from "@/features/preferences/theme-provider";
import { usePreferences } from "@/features/preferences/use-preferences";
import type { CacheMetadataDto } from "@/lib/client/contracts/market-data";

export type ProviderPresentationStatus = "UNKNOWN" | "CURRENT" | "DEGRADED" | "UNAVAILABLE";

interface MarketDataPresentationValue {
  readonly timezone: string;
  readonly providerStatus: ProviderPresentationStatus;
  readonly reportProviderStatus: (key: string, status: ProviderPresentationStatus) => void;
  readonly clearProviderStatus: (key: string) => void;
}

const defaultValue: MarketDataPresentationValue = {
  timezone: "Asia/Singapore",
  providerStatus: "UNKNOWN",
  reportProviderStatus: () => undefined,
  clearProviderStatus: () => undefined,
};

const MarketDataPresentationContext = createContext(defaultValue);

function combinedProviderStatus(
  reports: ReadonlyMap<string, ProviderPresentationStatus>,
): ProviderPresentationStatus {
  const values = [...reports.values()].filter((status) => status !== "UNKNOWN");
  if (values.length === 0) return "UNKNOWN";
  if (values.every((status) => status === "UNAVAILABLE")) return "UNAVAILABLE";
  if (values.some((status) => status === "DEGRADED" || status === "UNAVAILABLE")) {
    return "DEGRADED";
  }
  return "CURRENT";
}

export function providerStatusFromCaches(
  caches: readonly CacheMetadataDto[],
): ProviderPresentationStatus {
  const applicable = caches.filter((cache) => cache.state !== "NOT_APPLICABLE");
  if (applicable.length === 0) return "UNKNOWN";
  if (applicable.every((cache) => cache.state === "UNAVAILABLE")) return "UNAVAILABLE";
  if (
    applicable.some(
      (cache) =>
        cache.lastError !== null ||
        (cache.fallback !== null && cache.fallback !== undefined) ||
        cache.state === "CACHED" ||
        cache.state === "STALE" ||
        cache.state === "UNAVAILABLE",
    )
  ) {
    return "DEGRADED";
  }
  return "CURRENT";
}

export function providerStatusFromRegionKinds(
  kinds: readonly string[],
): ProviderPresentationStatus {
  const settled = kinds.filter((kind) => kind !== "initialLoading" && kind !== "notApplicable");
  if (settled.length === 0) return "UNKNOWN";
  if (settled.every((kind) => kind === "unavailable" || kind === "blockingError")) {
    return "UNAVAILABLE";
  }
  if (
    settled.some((kind) =>
      ["partial", "stale", "recoverableError", "blockingError", "unavailable"].includes(kind),
    )
  ) {
    return "DEGRADED";
  }
  return "CURRENT";
}

export function providerStatusMessage(status: ProviderPresentationStatus): string {
  switch (status) {
    case "CURRENT":
      return "Market data current; provenance shown with each value";
    case "DEGRADED":
      return "Market data provider degraded; eligible last-success values remain labelled";
    case "UNAVAILABLE":
      return "Market data provider unavailable; missing values remain explicitly unavailable";
    case "UNKNOWN":
      return "Market data status available in each workspace";
  }
}

export function MarketDataPresentationProvider({ children }: Readonly<{ children: ReactNode }>) {
  const preferences = usePreferences();
  const { setPreference } = useTheme();
  const [reports, setReports] = useState<ReadonlyMap<string, ProviderPresentationStatus>>(
    () => new Map(),
  );
  const reportProviderStatus = useCallback((key: string, status: ProviderPresentationStatus) => {
    setReports((current) => {
      if (current.get(key) === status) return current;
      const next = new Map(current);
      next.set(key, status);
      return next;
    });
  }, []);
  const clearProviderStatus = useCallback((key: string) => {
    setReports((current) => {
      if (!current.has(key)) return current;
      const next = new Map(current);
      next.delete(key);
      return next;
    });
  }, []);
  useEffect(() => {
    if (preferences.data !== undefined) {
      setPreference(preferences.data.theme.toLowerCase() as ThemePreference);
    }
  }, [preferences.data, setPreference]);
  const value = useMemo(
    () => ({
      timezone: preferences.data?.timezone ?? defaultValue.timezone,
      providerStatus: combinedProviderStatus(reports),
      reportProviderStatus,
      clearProviderStatus,
    }),
    [clearProviderStatus, preferences.data?.timezone, reportProviderStatus, reports],
  );

  return (
    <MarketDataPresentationContext.Provider value={value}>
      {children}
    </MarketDataPresentationContext.Provider>
  );
}

export function useMarketDataPresentation(): Readonly<
  Pick<MarketDataPresentationValue, "timezone" | "providerStatus">
> {
  const { timezone, providerStatus } = useContext(MarketDataPresentationContext);
  return { timezone, providerStatus };
}

export function useProviderStatusReport(key: string, status: ProviderPresentationStatus): void {
  const { reportProviderStatus, clearProviderStatus } = useContext(MarketDataPresentationContext);
  useEffect(() => {
    reportProviderStatus(key, status);
    return () => clearProviderStatus(key);
  }, [clearProviderStatus, key, reportProviderStatus, status]);
}
