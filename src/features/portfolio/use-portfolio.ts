"use client";

import { useEffect, useRef } from "react";
import useSWR from "swr";

import { getApi, type ApiEnvelope } from "@/lib/client/api";
import type { PortfolioSnapshotDto } from "@/lib/client/contracts/portfolio";

const PORTFOLIO_KEY = "/api/v1/portfolio";

function refreshMilliseconds(refreshSeconds: number): number {
  if (!Number.isFinite(refreshSeconds)) return 300_000;
  return Math.max(300, Math.ceil(refreshSeconds)) * 1_000;
}

const fetchPortfolio = (path: string): Promise<ApiEnvelope<PortfolioSnapshotDto>> => getApi(path);

/**
 * Read the server-owned ledger projection without reproducing any financial
 * arithmetic in the browser. The complete envelope stays in SWR so its ETag is
 * available to mutation controllers, while consumers receive the exact DTO.
 */
export function usePortfolio(refreshSeconds = 300) {
  const wasHidden = useRef(false);
  const result = useSWR(PORTFOLIO_KEY, fetchPortfolio, {
    refreshInterval: () =>
      typeof document !== "undefined" && document.visibilityState === "visible"
        ? refreshMilliseconds(refreshSeconds)
        : 0,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });
  const revalidate = result.mutate;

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

  return {
    ...result,
    data: result.data?.data,
    etag: result.data?.etag ?? null,
  };
}
