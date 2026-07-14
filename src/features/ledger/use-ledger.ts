"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import useSWR from "swr";

import { ClientApiError, getApi, mutateApi, requireEtag, type ApiEnvelope } from "@/lib/client/api";
import type {
  LedgerDeleteDto,
  LedgerEventDto,
  LedgerEventsDto,
  LedgerMutationDto,
  LedgerMutationRequestDto,
} from "@/lib/client/contracts/portfolio";

export interface LedgerFailure {
  readonly conflict: boolean;
  readonly message: string;
}

export interface UseLedgerOptions {
  /**
   * Revalidates the position, Portfolio, and Watchlist projections after the
   * server has accepted a ledger mutation.
   */
  readonly onChanged?: () => void | Promise<void>;
}

export interface LedgerController {
  readonly assetId: string;
  readonly events: readonly LedgerEventDto[];
  readonly etag: string | null;
  readonly isLoading: boolean;
  readonly isRefreshing: boolean;
  readonly busy: boolean;
  readonly loadError: string | null;
  readonly refreshError: string | null;
  readonly reload: () => Promise<void>;
  readonly create: (
    input: LedgerMutationRequestDto,
    idempotencyKey?: string,
  ) => Promise<LedgerMutationDto>;
  readonly update: (eventId: string, input: LedgerMutationRequestDto) => Promise<LedgerMutationDto>;
  readonly remove: (eventId: string) => Promise<LedgerDeleteDto>;
}

function ledgerPath(assetId: string): string {
  return `/api/v1/positions/${encodeURIComponent(assetId)}/ledger-events`;
}

function eventPath(eventId: string): string {
  return `/api/v1/ledger-events/${encodeURIComponent(eventId)}`;
}

function fetchLedger(path: string): Promise<ApiEnvelope<LedgerEventsDto>> {
  return getApi<LedgerEventsDto>(path);
}

function mutationResponse<Data>(response: ApiEnvelope<Data> | null): Data {
  if (response === null) {
    throw new ClientApiError(
      "INVALID_RESPONSE",
      "The local server returned an empty ledger response.",
      502,
    );
  }
  return response.data;
}

export function toLedgerFailure(caught: unknown, fallback: string): LedgerFailure {
  if (caught instanceof ClientApiError) {
    const conflict = caught.status === 412 || caught.code === "PRECONDITION_FAILED";
    if (caught.code === "OVERSOLD_POSITION") {
      return {
        conflict: false,
        message: `Oversell rejected. ${caught.message}`,
      };
    }
    return {
      conflict,
      message: conflict ? `The source data changed. ${caught.message}` : caught.message,
    };
  }
  return {
    conflict: false,
    message: fallback,
  };
}

/**
 * Route-keyed orchestration for the authoritative server ledger. This hook
 * only forwards validated decimal strings; every position value and audit
 * value is returned by the server's full stable-order reprojection.
 */
export function useLedger(assetId: string, options: UseLedgerOptions = {}): LedgerController {
  const key = useMemo(() => ledgerPath(assetId), [assetId]);
  const resource = useSWR<ApiEnvelope<LedgerEventsDto>>(key, fetchLedger, {
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
  });
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const revalidate = resource.mutate;
  const onChanged = options.onChanged;

  const refreshProjections = useCallback(async () => {
    const refreshes: Array<Promise<unknown>> = [revalidate()];
    if (onChanged !== undefined) refreshes.push(Promise.resolve(onChanged()));

    // A mutation has already committed by this point. A failed follow-up read
    // must not invite a second non-idempotent update/delete; SWR retains and
    // exposes the refresh error while the editor can report mutation success.
    await Promise.allSettled(refreshes);
  }, [onChanged, revalidate]);

  const runExclusive = useCallback(async <Data>(operation: () => Promise<Data>): Promise<Data> => {
    if (busyRef.current) {
      throw new ClientApiError(
        "MUTATION_IN_PROGRESS",
        "A ledger change is already being validated.",
        409,
      );
    }
    busyRef.current = true;
    setBusy(true);
    try {
      return await operation();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const create = useCallback(
    async (input: LedgerMutationRequestDto, idempotencyKey = crypto.randomUUID()) =>
      runExclusive(async () => {
        const response = await mutateApi<LedgerMutationDto>(key, "POST", input, {
          "idempotency-key": idempotencyKey,
        });
        const result = mutationResponse(response);
        await refreshProjections();
        return result;
      }),
    [key, refreshProjections, runExclusive],
  );

  const requireCurrentResource = useCallback((): ApiEnvelope<LedgerEventsDto> => {
    if (resource.data === undefined || resource.data.data.assetId !== assetId) {
      throw new ClientApiError(
        "RESOURCE_NOT_READY",
        "The ordered ledger must be reloaded before it can be changed.",
        409,
      );
    }
    return resource.data;
  }, [assetId, resource.data]);

  const update = useCallback(
    async (eventId: string, input: LedgerMutationRequestDto) =>
      runExclusive(async () => {
        const response = await mutateApi<LedgerMutationDto>(eventPath(eventId), "PATCH", input, {
          "if-match": requireEtag(requireCurrentResource()),
        });
        const result = mutationResponse(response);
        await refreshProjections();
        return result;
      }),
    [refreshProjections, requireCurrentResource, runExclusive],
  );

  const remove = useCallback(
    async (eventId: string) =>
      runExclusive(async () => {
        const response = await mutateApi<LedgerDeleteDto>(eventPath(eventId), "DELETE", undefined, {
          "if-match": requireEtag(requireCurrentResource()),
          "x-confirm-destructive": "delete-ledger-event",
        });
        const result = mutationResponse(response);
        await refreshProjections();
        return result;
      }),
    [refreshProjections, requireCurrentResource, runExclusive],
  );

  const events = useMemo(() => {
    if (resource.data?.data.assetId !== assetId) return [];
    return [...resource.data.data.events].sort(
      (left, right) => left.stableOrder - right.stableOrder,
    );
  }, [assetId, resource.data]);

  const hasCurrentData = resource.data?.data.assetId === assetId;
  const safeReadError =
    resource.error === undefined
      ? null
      : toLedgerFailure(resource.error, "The ordered ledger could not be read.").message;

  return {
    assetId,
    events,
    etag: hasCurrentData ? (resource.data?.etag ?? null) : null,
    isLoading: resource.isLoading,
    isRefreshing: resource.isValidating && resource.data !== undefined,
    busy,
    loadError: hasCurrentData ? null : safeReadError,
    refreshError: hasCurrentData ? safeReadError : null,
    reload: async () => {
      await revalidate();
    },
    create,
    update,
    remove,
  };
}
