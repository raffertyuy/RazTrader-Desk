"use client";

import { useCallback, useEffect, useRef } from "react";
import useSWR from "swr";

import { getApi, mutateApi, requireEtag, type ApiEnvelope } from "@/lib/client/api";
import type { WatchlistSnapshotDto } from "@/lib/client/contracts/market-data";

const fetchWatchlist = (path: string): Promise<ApiEnvelope<WatchlistSnapshotDto>> => getApi(path);

export function useWatchlist(refreshSeconds = 300) {
  const wasHidden = useRef(false);
  const result = useSWR("/api/v1/watchlist", fetchWatchlist, {
    refreshInterval: () =>
      typeof document !== "undefined" && document.visibilityState === "visible"
        ? Math.max(300, refreshSeconds) * 1000
        : 0,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        wasHidden.current = true;
        return;
      }
      if (!wasHidden.current) return;
      wasHidden.current = false;
      void result.mutate();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [result]);

  const refresh = useCallback(async () => {
    await mutateApi("/api/v1/watchlist/refresh", "POST", {
      visibleAssetIds: result.data?.data.items.map((item) => item.asset.id) ?? [],
    });
    await result.mutate();
  }, [result]);

  const remove = useCallback(
    async (assetId: string) => {
      if (result.data === undefined) return;
      await mutateApi(
        `/api/v1/watchlist/items/${encodeURIComponent(assetId)}`,
        "DELETE",
        undefined,
        { "if-match": requireEtag(result.data) },
      );
      await result.mutate();
    },
    [result],
  );

  const reorder = useCallback(
    async (assetIds: readonly string[]) => {
      if (result.data === undefined) return;
      const response = await mutateApi<WatchlistSnapshotDto>(
        "/api/v1/watchlist/order",
        "PUT",
        { assetIds },
        { "if-match": requireEtag(result.data) },
      );
      await result.mutate(response ?? undefined, { revalidate: response === null });
    },
    [result],
  );

  return {
    ...result,
    data: result.data?.data,
    etag: result.data?.etag ?? null,
    refresh,
    remove,
    reorder,
  };
}
