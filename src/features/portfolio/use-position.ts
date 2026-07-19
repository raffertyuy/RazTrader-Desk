"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import useSWR, { useSWRConfig } from "swr";

import { getApi, type ApiEnvelope } from "@/lib/client/api";
import type { PositionDetailDto } from "@/lib/client/contracts/portfolio";

function refreshMilliseconds(refreshSeconds: number): number {
  if (!Number.isFinite(refreshSeconds)) return 60_000;
  return Math.max(60, Math.ceil(refreshSeconds)) * 1_000;
}

const fetchPosition = (path: string): Promise<ApiEnvelope<PositionDetailDto>> => getApi(path);

/** Route-keyed position projection plus the invalidation boundary used after mutations. */
export function usePosition(assetId: string, refreshSeconds = 60) {
  const wasHidden = useRef(false);
  const { mutate: mutateCache } = useSWRConfig();
  const key = useMemo(() => `/api/v1/positions/${encodeURIComponent(assetId)}`, [assetId]);
  const result = useSWR(key, fetchPosition, {
    refreshInterval: () =>
      typeof document !== "undefined" && document.visibilityState === "visible"
        ? refreshMilliseconds(refreshSeconds)
        : 0,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });
  const revalidate = result.mutate;
  const envelope = result.data?.data.position.asset.id === assetId ? result.data : undefined;
  const matchingData = envelope?.data;

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        wasHidden.current = true;
        return;
      }
      if (!wasHidden.current) return;
      wasHidden.current = false;
      void revalidate();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [revalidate]);

  const invalidateProjections = useCallback(async () => {
    await Promise.all([
      revalidate(),
      mutateCache("/api/v1/portfolio"),
      mutateCache("/api/v1/watchlist"),
    ]);
  }, [mutateCache, revalidate]);

  return {
    ...result,
    data: matchingData,
    etag: envelope?.etag ?? null,
    isLoading:
      result.isLoading ||
      (matchingData === undefined && result.error === undefined && result.isValidating),
    invalidateProjections,
  };
}
