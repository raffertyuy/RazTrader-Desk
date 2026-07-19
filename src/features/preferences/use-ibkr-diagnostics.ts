"use client";

import useSWR from "swr";

import { getApi, type ApiEnvelope } from "@/lib/client/api";
import type { IbkrDiagnosticsDto } from "@/lib/client/contracts/ibkr";

const IBKR_STATUS_PATH = "/api/v1/ibkr/status";
const fetchStatus = (path: string): Promise<ApiEnvelope<IbkrDiagnosticsDto>> => getApi(path);

export function useIbkrDiagnostics(options: { readonly enabled?: boolean } = {}) {
  const resource = useSWR<ApiEnvelope<IbkrDiagnosticsDto>>(
    options.enabled === false ? null : IBKR_STATUS_PATH,
    fetchStatus,
    {
      revalidateOnFocus: false,
      refreshInterval: 60_000,
      shouldRetryOnError: false,
    },
  );

  return {
    data: resource.data?.data,
    error: resource.error,
    isLoading: resource.isLoading,
    refresh: async () => {
      await resource.mutate();
    },
  };
}
