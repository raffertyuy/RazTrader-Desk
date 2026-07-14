"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useMarketDataPresentation } from "@/features/market-data/presentation-context";
import { ClientApiError, mutateApi } from "@/lib/client/api";
import type {
  ConfirmImportRequestDto,
  ImportMode,
  ImportPreviewDto,
  ImportPreviewRequestDto,
  ImportResultDto,
} from "@/lib/client/contracts/imports";

export type ImportStage = "SOURCE" | "PREVIEW" | "CONFIRM" | "RESULT";
export type ImportBusyState = "PREVIEW" | "CONFIRM" | null;

export interface ImportSourceDraft {
  readonly csvText: string;
  readonly fileName: string | null;
  readonly mode: ImportMode;
  readonly timezone: string;
}

const initialSource = (timezone = "Asia/Singapore"): ImportSourceDraft => ({
  csvText: "",
  fileName: null,
  mode: "ADD_NEW_ONLY",
  timezone,
});

function publicFailure(caught: unknown, fallback: string): string {
  return caught instanceof ClientApiError ? caught.message : fallback;
}

export function useImportWorkflow() {
  const { timezone: preferredTimezone } = useMarketDataPresentation();
  const [stage, setStage] = useState<ImportStage>("SOURCE");
  const [source, setSource] = useState<ImportSourceDraft>(initialSource);
  const [preview, setPreview] = useState<ImportPreviewDto | null>(null);
  const [result, setResult] = useState<ImportResultDto | null>(null);
  const [resetConfirmed, setResetConfirmed] = useState(false);
  const [busy, setBusy] = useState<ImportBusyState>(null);
  const [error, setError] = useState<string | null>(null);
  const mutationInFlight = useRef(false);
  const timezoneEdited = useRef(false);

  useEffect(() => {
    if (!timezoneEdited.current) {
      setSource((current) => ({ ...current, timezone: preferredTimezone }));
    }
  }, [preferredTimezone]);

  const clearDerivedState = useCallback(() => {
    setPreview(null);
    setResult(null);
    setResetConfirmed(false);
    setError(null);
    setStage("SOURCE");
  }, []);

  const setCsvSource = useCallback(
    (csvText: string, fileName: string | null) => {
      setSource((current) => ({ ...current, csvText, fileName }));
      clearDerivedState();
    },
    [clearDerivedState],
  );

  const setMode = useCallback(
    (mode: ImportMode) => {
      setSource((current) => ({ ...current, mode }));
      clearDerivedState();
    },
    [clearDerivedState],
  );

  const setTimezone = useCallback(
    (timezone: string) => {
      timezoneEdited.current = true;
      setSource((current) => ({ ...current, timezone }));
      clearDerivedState();
    },
    [clearDerivedState],
  );

  const requestPreview = useCallback(async () => {
    if (mutationInFlight.current || source.csvText.length === 0) return;
    mutationInFlight.current = true;
    setBusy("PREVIEW");
    setError(null);
    try {
      const request: ImportPreviewRequestDto = {
        csvText: source.csvText,
        mode: source.mode,
        fileName: source.fileName,
        timezone: source.timezone,
      };
      const response = await mutateApi<ImportPreviewDto>(
        "/api/v1/imports/positions/preview",
        "POST",
        request,
      );
      if (response === null) throw new TypeError("Empty import preview response.");
      setPreview(response.data);
      setResult(null);
      setResetConfirmed(false);
      setStage("PREVIEW");
    } catch (caught) {
      setError(
        publicFailure(caught, "Preview could not be completed. Review the source and try again."),
      );
      setStage("SOURCE");
    } finally {
      mutationInFlight.current = false;
      setBusy(null);
    }
  }, [source]);

  const continueToConfirmation = useCallback(() => {
    if (preview?.canConfirm !== true || mutationInFlight.current) return;
    setError(null);
    setStage("CONFIRM");
  }, [preview]);

  const returnToPreview = useCallback(() => {
    if (preview === null || mutationInFlight.current) return;
    setError(null);
    setStage("PREVIEW");
  }, [preview]);

  const changeSource = useCallback(() => {
    if (mutationInFlight.current) return;
    setPreview(null);
    setResult(null);
    setResetConfirmed(false);
    setError(null);
    setStage("SOURCE");
  }, []);

  const confirm = useCallback(async () => {
    if (
      mutationInFlight.current ||
      preview === null ||
      !preview.canConfirm ||
      (preview.resetCount > 0 && !resetConfirmed)
    ) {
      return;
    }
    mutationInFlight.current = true;
    setBusy("CONFIRM");
    setError(null);
    try {
      const request: ConfirmImportRequestDto = {
        previewToken: preview.previewToken,
        contentSha256: preview.contentSha256,
        csvText: source.csvText,
        mode: source.mode,
        timezone: source.timezone,
        fileName: source.fileName,
        resetConfirmed,
      };
      const response = await mutateApi<ImportResultDto>(
        "/api/v1/imports/positions/confirm",
        "POST",
        request,
        { "idempotency-key": globalThis.crypto.randomUUID() },
      );
      if (response === null) throw new TypeError("Empty import confirmation response.");
      setResult(response.data);
      setStage("RESULT");
    } catch (caught) {
      setError(
        publicFailure(
          caught,
          "The atomic import could not be completed. No partial changes were kept.",
        ),
      );
      setStage("CONFIRM");
    } finally {
      mutationInFlight.current = false;
      setBusy(null);
    }
  }, [preview, resetConfirmed, source]);

  const reset = useCallback(() => {
    if (mutationInFlight.current) return;
    timezoneEdited.current = false;
    setSource(initialSource(preferredTimezone));
    setPreview(null);
    setResult(null);
    setResetConfirmed(false);
    setBusy(null);
    setError(null);
    setStage("SOURCE");
  }, [preferredTimezone]);

  return {
    stage,
    source,
    preview,
    result,
    resetConfirmed,
    busy,
    error,
    dirty: source.csvText.length > 0 && result === null,
    setCsvSource,
    setMode,
    setTimezone,
    setResetConfirmed,
    requestPreview,
    continueToConfirmation,
    returnToPreview,
    changeSource,
    confirm,
    reset,
  };
}

export type ImportWorkflowController = ReturnType<typeof useImportWorkflow>;
