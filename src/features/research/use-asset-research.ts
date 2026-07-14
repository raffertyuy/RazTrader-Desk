"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";

import type { AsyncRegionState, ProvenanceView, SafeIssue } from "@/components/ui/async-region";
import { ClientApiError, getApi, mutateApi } from "@/lib/client/api";
import type {
  AnalystTargetDto,
  AssetDetailDto,
  AssetDto,
  CacheMetadataDto,
  ChartDto,
  ChartInterval,
  ChartRange,
  FundamentalMetricsDto,
  NewsDto,
  QuoteDto,
  RefreshOutcomesDto,
  RefreshSection,
} from "@/lib/client/contracts/market-data";

export type ChartToggle = "volume" | "sma20" | "sma50" | "sma200" | "ema20" | "rsi14" | "macd";

export type EarningsResearchData = Omit<AssetDetailDto["earnings"], "cache">;
export type DividendResearchData = Omit<AssetDetailDto["dividends"], "cache">;

export const chartRanges: readonly ChartRange[] = [
  "ONE_MONTH",
  "THREE_MONTHS",
  "SIX_MONTHS",
  "YEAR_TO_DATE",
  "ONE_YEAR",
  "FIVE_YEARS",
  "MAX",
];

export const chartIntervals: readonly ChartInterval[] = ["5m", "15m", "1h", "1d", "1wk", "1mo"];

export const chartToggles: readonly ChartToggle[] = [
  "volume",
  "sma20",
  "sma50",
  "sma200",
  "ema20",
  "rsi14",
  "macd",
];

const DEFAULT_RANGE: ChartRange = "ONE_YEAR";
const DEFAULT_INTERVAL: ChartInterval = "1d";
const DEFAULT_TOGGLES: readonly ChartToggle[] = ["volume", "sma20"];

const refreshSections: readonly RefreshSection[] = [
  "QUOTE",
  "CHART",
  "FUNDAMENTALS",
  "DIVIDENDS",
  "ANALYST_TARGETS",
  "EARNINGS",
  "NEWS",
];

const detailSections = new Set<RefreshSection>([
  "QUOTE",
  "FUNDAMENTALS",
  "DIVIDENDS",
  "ANALYST_TARGETS",
  "EARNINGS",
]);

const sectionLabels: Readonly<Record<RefreshSection, string>> = {
  QUOTE: "Quote data",
  CHART: "Chart data",
  FUNDAMENTALS: "Fundamentals",
  DIVIDENDS: "Dividend history",
  ANALYST_TARGETS: "Analyst targets",
  EARNINGS: "Earnings",
  NEWS: "News metadata",
};

interface SelectionState {
  readonly assetId: string;
  readonly range: ChartRange;
  readonly interval: ChartInterval;
  readonly active: ReadonlySet<ChartToggle>;
}

interface RegionInput<Data> {
  readonly label: string;
  readonly data: Data | null | undefined;
  readonly cache: CacheMetadataDto | undefined;
  readonly fetchError: unknown;
  readonly isLoading: boolean;
  readonly isValidating: boolean;
  readonly isManuallyRefreshing: boolean;
  readonly manualIssue: SafeIssue | undefined;
  readonly isEmpty?: (data: Data) => boolean;
}

function initialSelection(assetId: string): SelectionState {
  return {
    assetId,
    range: DEFAULT_RANGE,
    interval: DEFAULT_INTERVAL,
    active: new Set(DEFAULT_TOGGLES),
  };
}

export function intervalAvailable(range: ChartRange, interval: ChartInterval): boolean {
  if (interval === "5m" || interval === "15m") return range === "ONE_MONTH";
  if (interval === "1h") return range !== "FIVE_YEARS" && range !== "MAX";
  return true;
}

function sourceClass(cache: CacheMetadataDto): ProvenanceView["sourceClass"] {
  if (cache.provider === "FIXTURE") return "fixture";
  if (cache.state === "CACHED" || cache.state === "STALE") return "persistedLocalCache";
  return "liveProvider";
}

function provenance(cache: CacheMetadataDto | undefined): ProvenanceView | undefined {
  if (cache === undefined) return undefined;
  return {
    sourceLabel: cache.sourceLabel,
    sourceObservedAt: cache.sourceTimestamp,
    retrievedAt: cache.retrievedAt,
    lastSuccessAt: cache.lastSuccessfulAt,
    session: cache.session,
    freshness: cache.state,
    sourceClass: sourceClass(cache),
  };
}

function cacheIssue(cache: CacheMetadataDto, label: string): SafeIssue {
  if (cache.lastError !== null) {
    return { code: cache.lastError.code, message: cache.lastError.message };
  }
  return { code: "STALE", message: `${label} is stale; showing the last valid data.` };
}

function unavailableReason(cache: CacheMetadataDto, label: string): SafeIssue {
  if (cache.lastError !== null) {
    return { code: cache.lastError.code, message: cache.lastError.message };
  }
  return { code: "UNAVAILABLE", message: `${label} is unavailable from the provider.` };
}

function boundedIssue(error: unknown, label: string, operation: "loaded" | "refreshed"): SafeIssue {
  if (error instanceof ClientApiError) {
    return { code: error.code, message: error.message };
  }
  return {
    code: "REQUEST_FAILED",
    message: `${label} could not be ${operation} through the local server.`,
  };
}

function regionState<Data>({
  label,
  data,
  cache,
  fetchError,
  isLoading,
  isValidating,
  isManuallyRefreshing,
  manualIssue,
  isEmpty,
}: RegionInput<Data>): AsyncRegionState<Data> {
  const hasData = data !== null && data !== undefined;
  const value = data as Data;
  const dataProvenance = provenance(cache);

  if (cache?.state === "NOT_APPLICABLE") {
    return {
      kind: "notApplicable",
      reason: { code: "NOT_APPLICABLE", message: `${label} does not apply to this asset.` },
    };
  }
  if (cache?.state === "UNAVAILABLE") {
    return { kind: "unavailable", reason: unavailableReason(cache, label) };
  }

  const issue =
    manualIssue ??
    (fetchError === undefined ? undefined : boundedIssue(fetchError, label, "loaded"));
  if (issue !== undefined) {
    return hasData
      ? { kind: "recoverableError", data: value, provenance: dataProvenance, issue }
      : { kind: "blockingError", issue };
  }

  const refreshing = isManuallyRefreshing || isValidating || cache?.revalidating === true;
  if (refreshing) {
    return hasData
      ? { kind: "refreshing", data: value, provenance: dataProvenance }
      : { kind: "initialLoading" };
  }

  if (!hasData) {
    if (cache !== undefined) {
      return { kind: "unavailable", reason: unavailableReason(cache, label) };
    }
    return isLoading ? { kind: "initialLoading" } : { kind: "initialLoading" };
  }

  if (isEmpty?.(value) === true) return { kind: "empty" };
  if (cache?.state === "STALE") {
    return {
      kind: "stale",
      data: value,
      provenance: dataProvenance,
      issue: cacheIssue(cache, label),
    };
  }
  if (cache?.lastError !== null && cache?.lastError !== undefined) {
    return {
      kind: "partial",
      data: value,
      provenance: dataProvenance,
      issue: { code: cache.lastError.code, message: cache.lastError.message },
    };
  }
  return { kind: "success", data: value, provenance: dataProvenance };
}

function pollingMilliseconds(refreshSeconds: number): number {
  if (!Number.isFinite(refreshSeconds)) return 60_000;
  return Math.max(60, Math.ceil(refreshSeconds)) * 1_000;
}

function safeRouteAssetId(assetId: string): string | null {
  const trimmed = assetId.trim();
  return trimmed.length === 0 ? null : encodeURIComponent(trimmed);
}

export interface AssetResearchController {
  readonly asset: AssetDto | undefined;
  readonly quote: AsyncRegionState<QuoteDto>;
  readonly chart: AsyncRegionState<ChartDto>;
  readonly fundamentals: AsyncRegionState<FundamentalMetricsDto>;
  readonly analystTarget: AsyncRegionState<AnalystTargetDto>;
  readonly earnings: AsyncRegionState<EarningsResearchData>;
  readonly dividends: AsyncRegionState<DividendResearchData>;
  readonly news: AsyncRegionState<NewsDto>;
  readonly range: ChartRange;
  readonly interval: ChartInterval;
  readonly active: ReadonlySet<ChartToggle>;
  readonly isRefreshing: boolean;
  readonly refreshingSections: ReadonlySet<RefreshSection>;
  readonly setRange: (range: ChartRange) => void;
  readonly setInterval: (interval: ChartInterval) => void;
  readonly toggleIndicator: (toggle: ChartToggle) => void;
  readonly refresh: () => Promise<void>;
  readonly retrySection: (section: RefreshSection) => Promise<void>;
}

export function useAssetResearch(assetId: string, refreshSeconds = 60): AssetResearchController {
  const { mutate: mutateCache } = useSWRConfig();
  const [selection, setSelection] = useState<SelectionState>(() => initialSelection(assetId));
  const [refreshingSectionsState, setRefreshingSections] = useState<ReadonlySet<RefreshSection>>(
    () => new Set(),
  );
  const refreshingSectionsRef = useRef<ReadonlySet<RefreshSection>>(new Set());
  const [actionIssues, setActionIssues] = useState<
    Readonly<Partial<Record<RefreshSection, SafeIssue>>>
  >({});
  const wasHidden = useRef(false);
  const activeAssetId = useRef(assetId);
  activeAssetId.current = assetId;

  const currentSelection = selection.assetId === assetId ? selection : initialSelection(assetId);
  const routeAssetId = safeRouteAssetId(assetId);
  const pollMilliseconds = pollingMilliseconds(refreshSeconds);
  const refreshInterval = useCallback(
    () =>
      typeof document === "undefined" || document.visibilityState === "visible"
        ? pollMilliseconds
        : 0,
    [pollMilliseconds],
  );
  const swrOptions = useMemo(
    () => ({
      refreshInterval,
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      keepPreviousData: true,
    }),
    [refreshInterval],
  );

  const detailKey = routeAssetId === null ? null : `/api/v1/assets/${routeAssetId}`;
  const chartKey =
    routeAssetId === null
      ? null
      : `/api/v1/assets/${routeAssetId}/chart?range=${currentSelection.range}&interval=${currentSelection.interval}`;
  const newsKey = routeAssetId === null ? null : `/api/v1/assets/${routeAssetId}/news?limit=20`;

  const detailResult = useSWR<AssetDetailDto>(
    detailKey,
    async (path: string) => (await getApi<AssetDetailDto>(path)).data,
    swrOptions,
  );
  const chartResult = useSWR<ChartDto>(
    chartKey,
    async (path: string) => (await getApi<ChartDto>(path)).data,
    swrOptions,
  );
  const newsResult = useSWR<NewsDto>(
    newsKey,
    async (path: string) => (await getApi<NewsDto>(path)).data,
    swrOptions,
  );

  const detailData = detailResult.data?.asset.id === assetId ? detailResult.data : undefined;
  const chartData = chartResult.data?.assetId === assetId ? chartResult.data : undefined;
  const newsData = newsResult.data?.assetId === assetId ? newsResult.data : undefined;

  useEffect(() => {
    setSelection((current) => (current.assetId === assetId ? current : initialSelection(assetId)));
    refreshingSectionsRef.current = new Set();
    setRefreshingSections(new Set());
    setActionIssues({});
  }, [assetId]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        wasHidden.current = true;
        return;
      }
      if (!wasHidden.current) return;
      wasHidden.current = false;
      void Promise.all([detailResult.mutate(), chartResult.mutate(), newsResult.mutate()]).catch(
        () => undefined,
      );
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [chartResult, detailResult, newsResult]);

  const setRange = useCallback(
    (range: ChartRange) => {
      setSelection((current) => {
        const routeSelection = current.assetId === assetId ? current : initialSelection(assetId);
        return {
          ...routeSelection,
          range,
          interval: intervalAvailable(range, routeSelection.interval)
            ? routeSelection.interval
            : DEFAULT_INTERVAL,
        };
      });
    },
    [assetId],
  );

  const setInterval = useCallback(
    (interval: ChartInterval) => {
      setSelection((current) => {
        const routeSelection = current.assetId === assetId ? current : initialSelection(assetId);
        return intervalAvailable(routeSelection.range, interval)
          ? { ...routeSelection, interval }
          : routeSelection;
      });
    },
    [assetId],
  );

  const toggleIndicator = useCallback(
    (toggle: ChartToggle) => {
      setSelection((current) => {
        const routeSelection = current.assetId === assetId ? current : initialSelection(assetId);
        const active = new Set(routeSelection.active);
        if (active.has(toggle)) active.delete(toggle);
        else active.add(toggle);
        return { ...routeSelection, active };
      });
    },
    [assetId],
  );

  const revalidateSections = useCallback(
    async (sections: readonly RefreshSection[]) => {
      const operations: Promise<unknown>[] = [];
      if (sections.some((section) => detailSections.has(section))) {
        operations.push(detailResult.mutate());
      }
      if (sections.includes("CHART")) operations.push(chartResult.mutate());
      if (sections.includes("NEWS")) operations.push(newsResult.mutate());
      await Promise.all(operations);
    },
    [chartResult, detailResult, newsResult],
  );

  const runRefresh = useCallback(
    async (sections: readonly RefreshSection[]) => {
      if (routeAssetId === null) return;
      if (sections.some((section) => refreshingSectionsRef.current.has(section))) return;
      const requestedAssetId = assetId;

      const nextRefreshing = new Set(refreshingSectionsRef.current);
      for (const section of sections) nextRefreshing.add(section);
      refreshingSectionsRef.current = nextRefreshing;
      setRefreshingSections(nextRefreshing);
      setActionIssues((current) => {
        const next = { ...current };
        for (const section of sections) delete next[section];
        return next;
      });

      try {
        await mutateApi<RefreshOutcomesDto>(`/api/v1/assets/${routeAssetId}/refresh`, "POST", {
          sections,
        });
        await revalidateSections(sections);
        if (sections.includes("QUOTE")) {
          await Promise.all([mutateCache("/api/v1/watchlist"), mutateCache("/api/v1/portfolio")]);
        }
      } catch (error) {
        if (activeAssetId.current !== requestedAssetId) return;
        setActionIssues((current) => {
          const next = { ...current };
          for (const section of sections) {
            next[section] = boundedIssue(error, sectionLabels[section], "refreshed");
          }
          return next;
        });
      } finally {
        if (activeAssetId.current !== requestedAssetId) return;
        const remaining = new Set(refreshingSectionsRef.current);
        for (const section of sections) remaining.delete(section);
        refreshingSectionsRef.current = remaining;
        setRefreshingSections(remaining);
      }
    },
    [assetId, mutateCache, revalidateSections, routeAssetId],
  );

  const refresh = useCallback(() => runRefresh(refreshSections), [runRefresh]);
  const retrySection = useCallback(
    (section: RefreshSection) => runRefresh([section]),
    [runRefresh],
  );

  const detailLoading =
    detailResult.isLoading || (detailData === undefined && detailResult.error === undefined);
  const detailValidating = detailData !== undefined && detailResult.isValidating;

  const quote = regionState<QuoteDto>({
    label: sectionLabels.QUOTE,
    data: detailData?.quote.data,
    cache: detailData?.quote.cache,
    fetchError: detailResult.error,
    isLoading: detailLoading,
    isValidating: detailValidating,
    isManuallyRefreshing: refreshingSectionsState.has("QUOTE"),
    manualIssue: actionIssues.QUOTE,
  });
  const fundamentals = regionState<FundamentalMetricsDto>({
    label: sectionLabels.FUNDAMENTALS,
    data: detailData?.fundamentals.data,
    cache: detailData?.fundamentals.cache,
    fetchError: detailResult.error,
    isLoading: detailLoading,
    isValidating: detailValidating,
    isManuallyRefreshing: refreshingSectionsState.has("FUNDAMENTALS"),
    manualIssue: actionIssues.FUNDAMENTALS,
  });
  const analystTarget = regionState<AnalystTargetDto>({
    label: sectionLabels.ANALYST_TARGETS,
    data: detailData?.analystTarget.data,
    cache: detailData?.analystTarget.cache,
    fetchError: detailResult.error,
    isLoading: detailLoading,
    isValidating: detailValidating,
    isManuallyRefreshing: refreshingSectionsState.has("ANALYST_TARGETS"),
    manualIssue: actionIssues.ANALYST_TARGETS,
  });
  const earningsData: EarningsResearchData | undefined =
    detailData === undefined ? undefined : { events: detailData.earnings.events };
  const earnings = regionState<EarningsResearchData>({
    label: sectionLabels.EARNINGS,
    data: earningsData,
    cache: detailData?.earnings.cache,
    fetchError: detailResult.error,
    isLoading: detailLoading,
    isValidating: detailValidating,
    isManuallyRefreshing: refreshingSectionsState.has("EARNINGS"),
    manualIssue: actionIssues.EARNINGS,
    isEmpty: (data) => data.events.length === 0,
  });
  const dividendsData: DividendResearchData | undefined =
    detailData === undefined
      ? undefined
      : {
          events: detailData.dividends.events,
          annualTotals: detailData.dividends.annualTotals,
          recordedYearCount: detailData.dividends.recordedYearCount,
          consecutivePaymentYears: detailData.dividends.consecutivePaymentYears,
        };
  const dividends = regionState<DividendResearchData>({
    label: sectionLabels.DIVIDENDS,
    data: dividendsData,
    cache: detailData?.dividends.cache,
    fetchError: detailResult.error,
    isLoading: detailLoading,
    isValidating: detailValidating,
    isManuallyRefreshing: refreshingSectionsState.has("DIVIDENDS"),
    manualIssue: actionIssues.DIVIDENDS,
    isEmpty: (data) => data.events.length === 0 && data.annualTotals.length === 0,
  });
  const chart = regionState<ChartDto>({
    label: sectionLabels.CHART,
    data: chartData,
    cache: chartData?.cache,
    fetchError: chartResult.error,
    isLoading:
      chartResult.isLoading || (chartData === undefined && chartResult.error === undefined),
    isValidating: chartData !== undefined && chartResult.isValidating,
    isManuallyRefreshing: refreshingSectionsState.has("CHART"),
    manualIssue: actionIssues.CHART,
    isEmpty: (data) => data.bars.length === 0,
  });
  const news = regionState<NewsDto>({
    label: sectionLabels.NEWS,
    data: newsData,
    cache: newsData?.cache,
    fetchError: newsResult.error,
    isLoading: newsResult.isLoading || (newsData === undefined && newsResult.error === undefined),
    isValidating: newsData !== undefined && newsResult.isValidating,
    isManuallyRefreshing: refreshingSectionsState.has("NEWS"),
    manualIssue: actionIssues.NEWS,
    isEmpty: (data) => data.items.length === 0,
  });

  return {
    asset: detailData?.asset,
    quote,
    chart,
    fundamentals,
    analystTarget,
    earnings,
    dividends,
    news,
    range: currentSelection.range,
    interval: currentSelection.interval,
    active: currentSelection.active,
    isRefreshing:
      refreshingSectionsState.size > 0 ||
      detailResult.isValidating ||
      chartResult.isValidating ||
      newsResult.isValidating ||
      detailData?.quote.cache.revalidating === true ||
      detailData?.fundamentals.cache.revalidating === true ||
      detailData?.analystTarget.cache.revalidating === true ||
      detailData?.earnings.cache.revalidating === true ||
      detailData?.dividends.cache.revalidating === true ||
      chartData?.cache.revalidating === true ||
      newsData?.cache.revalidating === true,
    refreshingSections: refreshingSectionsState,
    setRange,
    setInterval,
    toggleIndicator,
    refresh,
    retrySection,
  };
}
