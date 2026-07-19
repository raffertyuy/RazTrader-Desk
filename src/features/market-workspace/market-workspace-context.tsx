"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSWRConfig } from "swr";

import type { WorkspaceRoute } from "@/components/workspace/workspace-location";
import { useWorkspaceNotice } from "@/components/workspace/workspace-notice";
import {
  providerStatusFromCaches,
  useProviderStatusReport,
} from "@/features/market-data/presentation-context";
import { usePortfolio } from "@/features/portfolio/use-portfolio";
import { usePreferences } from "@/features/preferences/use-preferences";
import { useWatchlist } from "@/features/watchlist/use-watchlist";
import type { WatchlistItemDto } from "@/lib/client/contracts/market-data";

export type WatchlistSort = "manual" | "symbolAscending" | "symbolDescending";
export type MarketWorkspaceOperation =
  "refreshWatchlist" | "reorderWatchlist" | `addWatchlist:${string}` | `removeWatchlist:${string}`;

export interface MarketWorkspaceContextValue {
  readonly route: WorkspaceRoute;
  readonly watchlist: ReturnType<typeof useWatchlist>;
  readonly portfolio: ReturnType<typeof usePortfolio>;
  readonly manualWatchlistItems: readonly WatchlistItemDto[];
  readonly visibleWatchlistItems: readonly WatchlistItemDto[];
  readonly watchlistSort: WatchlistSort;
  readonly manageOrder: boolean;
  readonly busyOperation: MarketWorkspaceOperation | null;
  readonly operationError: string | null;
  readonly setWatchlistSort: (sort: WatchlistSort) => void;
  readonly setManageOrder: (manage: boolean) => void;
  readonly refreshWatchlist: () => Promise<boolean>;
  readonly addToWatchlist: (assetId: string, label: string) => Promise<boolean>;
  readonly removeFromWatchlist: (item: WatchlistItemDto) => Promise<boolean>;
  readonly moveWatchlistItem: (item: WatchlistItemDto, offset: -1 | 1) => Promise<boolean>;
  readonly clearOperationError: () => void;
}

const MarketWorkspaceContext = createContext<MarketWorkspaceContextValue | null>(null);

export function MarketWorkspaceProvider({
  route,
  children,
}: Readonly<{ route: WorkspaceRoute; children: ReactNode }>) {
  const preferences = usePreferences();
  const watchlist = useWatchlist(preferences.data?.watchlistRefreshSeconds);
  const portfolio = usePortfolio();
  const { mutate: mutateCache } = useSWRConfig();
  const { announce } = useWorkspaceNotice();
  const [watchlistSort, setWatchlistSortState] = useState<WatchlistSort>("manual");
  const [manageOrder, setManageOrderState] = useState(false);
  const [busyOperation, setBusyOperation] = useState<MarketWorkspaceOperation | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const operationLock = useRef(false);

  const manualWatchlistItems = useMemo(() => watchlist.data?.items ?? [], [watchlist.data?.items]);
  const visibleWatchlistItems = useMemo(() => {
    if (watchlistSort === "manual") return manualWatchlistItems;
    const sorted = [...manualWatchlistItems].sort((left, right) =>
      left.asset.displaySymbol.localeCompare(right.asset.displaySymbol),
    );
    return watchlistSort === "symbolDescending" ? sorted.reverse() : sorted;
  }, [manualWatchlistItems, watchlistSort]);

  const snapshotCaches = useMemo(
    () => [
      ...manualWatchlistItems.map((item) => item.quote.cache),
      ...(portfolio.data?.positions.map((position) => position.quote.cache) ?? []),
      ...(portfolio.data?.baseAggregate.conversions.map((conversion) => conversion.cache) ?? []),
    ],
    [manualWatchlistItems, portfolio.data],
  );
  useProviderStatusReport("market-navigator", providerStatusFromCaches(snapshotCaches));

  const runOperation = useCallback(
    async (
      operation: MarketWorkspaceOperation,
      action: () => Promise<void>,
      completion: string,
    ): Promise<boolean> => {
      if (operationLock.current) return false;
      operationLock.current = true;
      setBusyOperation(operation);
      setOperationError(null);
      try {
        await action();
        announce(completion);
        return true;
      } catch (caught) {
        const message =
          caught instanceof Error ? caught.message : "The local workspace operation failed.";
        setOperationError(message);
        return false;
      } finally {
        operationLock.current = false;
        setBusyOperation(null);
      }
    },
    [announce],
  );

  const refreshActiveDetail = useCallback(async () => {
    if (route.kind !== "assetResearch" && route.kind !== "position") return;
    const encodedAssetId = encodeURIComponent(route.assetId);
    const resources = [mutateCache(`/api/v1/assets/${encodedAssetId}`)];
    if (route.kind === "position") {
      resources.push(mutateCache(`/api/v1/positions/${encodedAssetId}`));
    }
    await Promise.all(resources);
  }, [mutateCache, route]);

  const refreshWatchlist = useCallback(
    () =>
      runOperation(
        "refreshWatchlist",
        async () => {
          await watchlist.refresh();
          await Promise.all([portfolio.mutate(), refreshActiveDetail()]);
        },
        "Watchlist, active detail, and Portfolio context were refreshed.",
      ),
    [portfolio, refreshActiveDetail, runOperation, watchlist],
  );

  const addToWatchlist = useCallback(
    (assetId: string, label: string) =>
      runOperation(
        `addWatchlist:${assetId}`,
        () => watchlist.add(assetId),
        `${label} was added to the Watchlist.`,
      ),
    [runOperation, watchlist],
  );

  const removeFromWatchlist = useCallback(
    (item: WatchlistItemDto) =>
      runOperation(
        `removeWatchlist:${item.asset.id}`,
        () => watchlist.remove(item.asset.id),
        `${item.asset.displaySymbol} was removed from the Watchlist; research and portfolio history were preserved.`,
      ),
    [runOperation, watchlist],
  );

  const moveWatchlistItem = useCallback(
    (item: WatchlistItemDto, offset: -1 | 1) => {
      const currentIndex = manualWatchlistItems.findIndex(
        (candidate) => candidate.asset.id === item.asset.id,
      );
      const targetIndex = currentIndex + offset;
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= manualWatchlistItems.length) {
        return Promise.resolve(false);
      }
      const reordered = [...manualWatchlistItems];
      [reordered[currentIndex], reordered[targetIndex]] = [
        reordered[targetIndex]!,
        reordered[currentIndex]!,
      ];
      return runOperation(
        "reorderWatchlist",
        () => watchlist.reorder(reordered.map((candidate) => candidate.asset.id)),
        `${item.asset.displaySymbol} moved ${offset < 0 ? "up" : "down"} in manual Watchlist order.`,
      );
    },
    [manualWatchlistItems, runOperation, watchlist],
  );

  const setWatchlistSort = useCallback((sort: WatchlistSort) => {
    setWatchlistSortState(sort);
    if (sort !== "manual") setManageOrderState(false);
  }, []);
  const setManageOrder = useCallback((manage: boolean) => {
    setManageOrderState(manage);
  }, []);
  const clearOperationError = useCallback(() => setOperationError(null), []);

  const value = useMemo<MarketWorkspaceContextValue>(
    () => ({
      route,
      watchlist,
      portfolio,
      manualWatchlistItems,
      visibleWatchlistItems,
      watchlistSort,
      manageOrder,
      busyOperation,
      operationError,
      setWatchlistSort,
      setManageOrder,
      refreshWatchlist,
      addToWatchlist,
      removeFromWatchlist,
      moveWatchlistItem,
      clearOperationError,
    }),
    [
      addToWatchlist,
      busyOperation,
      clearOperationError,
      manageOrder,
      manualWatchlistItems,
      moveWatchlistItem,
      operationError,
      portfolio,
      refreshWatchlist,
      removeFromWatchlist,
      route,
      setManageOrder,
      setWatchlistSort,
      visibleWatchlistItems,
      watchlist,
      watchlistSort,
    ],
  );

  return <MarketWorkspaceContext value={value}>{children}</MarketWorkspaceContext>;
}

export function useMarketWorkspace(): MarketWorkspaceContextValue {
  const value = useContext(MarketWorkspaceContext);
  if (value === null) {
    throw new Error("useMarketWorkspace must be used inside MarketWorkspaceProvider.");
  }
  return value;
}
