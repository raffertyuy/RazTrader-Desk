"use client";

import { useCallback, useRef, useState } from "react";

import { ClientApiError, mutateApi, postFormApi } from "@/lib/client/api";
import type {
  ConfirmRestoreRequestDto,
  RestorePreviewDto,
  RestoreResultDto,
} from "@/lib/client/contracts/backups";

type BackupRestoreActivity = "previewing" | "restoring" | null;

export interface BackupRestoreController {
  readonly preview: RestorePreviewDto | null;
  readonly result: RestoreResultDto | null;
  readonly activity: BackupRestoreActivity;
  readonly error: string | null;
  readonly replacementAcknowledged: boolean;
  readonly setReplacementAcknowledged: (acknowledged: boolean) => void;
  readonly previewFile: (file: File) => Promise<void>;
  readonly confirmRestore: () => Promise<RestoreResultDto | null>;
  readonly clear: () => void;
}

function boundedMessage(caught: unknown, fallback: string): string {
  return caught instanceof ClientApiError || caught instanceof Error ? caught.message : fallback;
}

export function useBackupRestore(): BackupRestoreController {
  const [preview, setPreview] = useState<RestorePreviewDto | null>(null);
  const [result, setResult] = useState<RestoreResultDto | null>(null);
  const [activity, setActivity] = useState<BackupRestoreActivity>(null);
  const [error, setError] = useState<string | null>(null);
  const [replacementAcknowledged, setReplacementAcknowledgedState] = useState(false);
  const activityRef = useRef<BackupRestoreActivity>(null);
  const previewRef = useRef<RestorePreviewDto | null>(null);
  const acknowledgmentRef = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  const setReplacementAcknowledged = useCallback((acknowledged: boolean) => {
    acknowledgmentRef.current = acknowledged;
    setReplacementAcknowledgedState(acknowledged);
  }, []);

  const previewFile = useCallback(
    async (file: File) => {
      if (activityRef.current !== null) return;
      activityRef.current = "previewing";
      setActivity("previewing");
      setError(null);
      setResult(null);
      setReplacementAcknowledged(false);
      idempotencyKeyRef.current = null;
      try {
        const body = new FormData();
        body.set("file", file);
        const response = await postFormApi<RestorePreviewDto>(
          "/api/v1/backups/restore/preview",
          body,
        );
        previewRef.current = response.data;
        setPreview(response.data);
      } catch (caught) {
        previewRef.current = null;
        setPreview(null);
        setError(
          boundedMessage(
            caught,
            "The backup could not be validated. Existing local data was not changed.",
          ),
        );
      } finally {
        activityRef.current = null;
        setActivity(null);
      }
    },
    [setReplacementAcknowledged],
  );

  const confirmRestore = useCallback(async (): Promise<RestoreResultDto | null> => {
    const current = previewRef.current;
    if (
      current === null ||
      activityRef.current !== null ||
      (current.replacementConfirmationRequired && !acknowledgmentRef.current)
    ) {
      return null;
    }

    activityRef.current = "restoring";
    setActivity("restoring");
    setError(null);
    const idempotencyKey = idempotencyKeyRef.current ?? globalThis.crypto.randomUUID();
    idempotencyKeyRef.current = idempotencyKey;
    const request: ConfirmRestoreRequestDto = {
      restoreToken: current.restoreToken,
      checksumSha256: current.checksumSha256,
      replaceExistingConfirmed: acknowledgmentRef.current,
    };
    try {
      const response = await mutateApi<RestoreResultDto>(
        "/api/v1/backups/restore/confirm",
        "POST",
        request,
        { "idempotency-key": idempotencyKey },
      );
      if (response === null) {
        throw new ClientApiError(
          "INVALID_RESPONSE",
          "The local server returned an empty restore result.",
          502,
        );
      }
      setResult(response.data);
      return response.data;
    } catch (caught) {
      setError(
        boundedMessage(
          caught,
          "Restore failed atomically. The previous local data remains authoritative.",
        ),
      );
      return null;
    } finally {
      activityRef.current = null;
      setActivity(null);
    }
  }, []);

  const clear = useCallback(() => {
    if (activityRef.current !== null) return;
    previewRef.current = null;
    acknowledgmentRef.current = false;
    idempotencyKeyRef.current = null;
    setPreview(null);
    setResult(null);
    setError(null);
    setReplacementAcknowledgedState(false);
  }, []);

  return {
    preview,
    result,
    activity,
    error,
    replacementAcknowledged,
    setReplacementAcknowledged,
    previewFile,
    confirmRestore,
    clear,
  };
}
