"use client";

import { useCallback, useEffect, useRef } from "react";
import useSWR from "swr";

import { ClientApiError, getApi, mutateApi, requireEtag, type ApiEnvelope } from "@/lib/client/api";
import type { WatchlistSnapshotDto } from "@/lib/client/contracts/market-data";

const fetchWatchlist = (path: string): Promise<ApiEnvelope<WatchlistSnapshotDto>> => getApi(path);

function isVersionConflict(caught: unknown): boolean {
  return (
    caught instanceof ClientApiError &&
    (caught.status === 412 || caught.code === "PRECONDITION_FAILED")
  );
}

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

  const add = useCallback(
    async (assetId: string) => {
      await mutateApi("/api/v1/watchlist/items", "POST", { assetId });
      await result.mutate();
    },
    [result],
  );

  const remove = useCallback(
    async (assetId: string) => {
      if (result.data === undefined) {
        throw new ClientApiError(
          "WATCHLIST_UNAVAILABLE",
          "The current Watchlist must be loaded before it can be changed.",
          409,
        );
      }
      try {
        await mutateApi(
          `/api/v1/watchlist/items/${encodeURIComponent(assetId)}`,
          "DELETE",
          undefined,
          { "if-match": requireEtag(result.data) },
        );
      } catch (caught) {
        if (!isVersionConflict(caught)) throw caught;
        let reloaded = false;
        try {
          await result.mutate();
          reloaded = true;
        } catch {
          // The original conflict remains the actionable mutation failure.
        }
        throw new ClientApiError(
          "PRECONDITION_FAILED",
          reloaded
            ? "The Watchlist changed before removal. The latest list was loaded; try again."
            : "The Watchlist changed before removal. Reload the latest list before trying again.",
          412,
        );
      }
      await result.mutate();
    },
    [result],
  );

  const reorder = useCallback(
    async (assetIds: readonly string[]) => {
      if (result.data === undefined) {
        throw new ClientApiError(
          "WATCHLIST_UNAVAILABLE",
          "The current Watchlist must be loaded before it can be reordered.",
          409,
        );
      }
      let response: ApiEnvelope<WatchlistSnapshotDto> | null;
      try {
        response = await mutateApi<WatchlistSnapshotDto>(
          "/api/v1/watchlist/order",
          "PUT",
          { assetIds },
          { "if-match": requireEtag(result.data) },
        );
      } catch (caught) {
        if (!isVersionConflict(caught)) throw caught;
        let reloaded = false;
        try {
          await result.mutate();
          reloaded = true;
        } catch {
          // The original conflict remains the actionable mutation failure.
        }
        throw new ClientApiError(
          "PRECONDITION_FAILED",
          reloaded
            ? "The Watchlist changed before reordering. The latest order was loaded; try again."
            : "The Watchlist changed before reordering. Reload the latest order before trying again.",
          412,
        );
      }
      await result.mutate(response ?? undefined, { revalidate: response === null });
    },
    [result],
  );

  return {
    ...result,
    data: result.data?.data,
    etag: result.data?.etag ?? null,
    add,
    refresh,
    remove,
    reorder,
  };
}
