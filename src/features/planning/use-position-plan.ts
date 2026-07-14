"use client";

import { useCallback } from "react";
import useSWR from "swr";

import {
  getApi,
  mutateApi,
  requireEtag,
  type ApiEnvelope,
  type ClientApiError,
} from "@/lib/client/api";
import type {
  TargetDto,
  TargetInputDto,
  TargetStatus,
  ThesisDto,
  ThesisInputDto,
} from "@/lib/client/contracts/planning";

const fetchThesis = (path: string): Promise<ApiEnvelope<ThesisDto | null>> => getApi(path);
const fetchTargets = (path: string): Promise<ApiEnvelope<readonly TargetDto[]>> => getApi(path);

export function isVersionConflict(error: unknown): error is ClientApiError {
  return (
    error instanceof Error &&
    "status" in error &&
    (error as { readonly status?: unknown }).status === 412
  );
}

export function targetMutationBody(target: TargetDto, status: TargetStatus): TargetInputDto {
  return {
    value: target.value,
    currency: target.currency,
    targetAt: target.targetAt,
    horizon: target.horizon,
    status,
    notesMarkdown: target.notesMarkdown,
  };
}

export function usePositionPlan(assetId: string) {
  const encodedAssetId = encodeURIComponent(assetId);
  const thesisPath = `/api/v1/positions/${encodedAssetId}/thesis`;
  const targetsPath = `/api/v1/positions/${encodedAssetId}/targets`;
  const thesis = useSWR<ApiEnvelope<ThesisDto | null>>(thesisPath, fetchThesis, {
    revalidateOnFocus: false,
  });
  const targets = useSWR<ApiEnvelope<readonly TargetDto[]>>(targetsPath, fetchTargets, {
    revalidateOnFocus: false,
  });

  const saveThesis = useCallback(
    async (input: ThesisInputDto) => {
      const current = thesis.data;
      const response = await mutateApi<ThesisDto>(
        thesisPath,
        "PUT",
        input,
        current?.data === null || current === undefined
          ? undefined
          : { "if-match": requireEtag(current) },
      );
      if (response === null) throw new Error("The local server returned an empty thesis response.");
      await thesis.mutate(response, { revalidate: false });
      return response.data;
    },
    [thesis, thesisPath],
  );

  const createTarget = useCallback(
    async (input: TargetInputDto, idempotencyKey: string) => {
      const response = await mutateApi<TargetDto>(targetsPath, "POST", input, {
        "idempotency-key": idempotencyKey,
      });
      if (response === null) throw new Error("The local server returned an empty target response.");
      await targets.mutate();
      return response.data;
    },
    [targets, targetsPath],
  );

  const updateTarget = useCallback(
    async (targetId: string, input: TargetInputDto) => {
      if (targets.data === undefined) throw new Error("Target version is unavailable.");
      const response = await mutateApi<TargetDto>(
        `/api/v1/targets/${encodeURIComponent(targetId)}`,
        "PATCH",
        input,
        { "if-match": requireEtag(targets.data) },
      );
      if (response === null) throw new Error("The local server returned an empty target response.");
      await targets.mutate();
      return response.data;
    },
    [targets],
  );

  const changeTargetStatus = useCallback(
    (target: TargetDto, status: TargetStatus) =>
      updateTarget(target.id, targetMutationBody(target, status)),
    [updateTarget],
  );

  const deleteTarget = useCallback(
    async (targetId: string) => {
      if (targets.data === undefined) throw new Error("Target version is unavailable.");
      await mutateApi(`/api/v1/targets/${encodeURIComponent(targetId)}`, "DELETE", undefined, {
        "if-match": requireEtag(targets.data),
      });
      await targets.mutate();
    },
    [targets],
  );

  return {
    thesis: thesis.data?.data,
    targets: targets.data?.data,
    thesisEtag: thesis.data?.etag ?? null,
    targetsEtag: targets.data?.etag ?? null,
    thesisLoading: thesis.isLoading,
    targetsLoading: targets.isLoading,
    thesisError: thesis.error as unknown,
    targetsError: targets.error as unknown,
    reloadThesis: thesis.mutate,
    reloadTargets: targets.mutate,
    saveThesis,
    createTarget,
    updateTarget,
    changeTargetStatus,
    deleteTarget,
  };
}

export type PositionPlanController = ReturnType<typeof usePositionPlan>;
