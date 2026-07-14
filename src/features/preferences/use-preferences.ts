"use client";

import useSWR from "swr";

import { ClientApiError, getApi, mutateApi, requireEtag, type ApiEnvelope } from "@/lib/client/api";
import type { PreferencesDto, PreferencesPatchDto } from "@/lib/client/contracts/preferences";

const PREFERENCES_PATH = "/api/v1/preferences";
const fetchPreferences = (path: string): Promise<ApiEnvelope<PreferencesDto>> => getApi(path);

export interface PreferenceFailure {
  readonly conflict: boolean;
  readonly message: string;
}

export interface PreferencesController {
  readonly response: ApiEnvelope<PreferencesDto> | undefined;
  readonly data: PreferencesDto | undefined;
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly save: (patch: PreferencesPatchDto) => Promise<PreferencesDto>;
  readonly reloadLatest: () => Promise<PreferencesDto | undefined>;
}

export interface UsePreferencesOptions {
  readonly enabled?: boolean;
  readonly onSuccess?: (preferences: PreferencesDto) => void;
}

export function preferenceFailure(caught: unknown): PreferenceFailure {
  if (caught instanceof ClientApiError) {
    const conflict = caught.status === 412 || caught.code === "PRECONDITION_FAILED";
    return {
      conflict,
      message: conflict ? `The source data changed. ${caught.message}` : caught.message,
    };
  }
  return { conflict: false, message: "Settings could not be saved." };
}

export function usePreferences(options: UsePreferencesOptions = {}): PreferencesController {
  const resource = useSWR<ApiEnvelope<PreferencesDto>>(
    options.enabled === false ? null : PREFERENCES_PATH,
    fetchPreferences,
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
      onSuccess: (response) => options.onSuccess?.(response.data),
    },
  );

  const save = async (patch: PreferencesPatchDto): Promise<PreferencesDto> => {
    if (resource.data === undefined) {
      throw new ClientApiError(
        "PREFERENCES_UNAVAILABLE",
        "The current preferences are not available to update.",
        409,
      );
    }
    const response = await mutateApi<PreferencesDto>(PREFERENCES_PATH, "PATCH", patch, {
      "if-match": requireEtag(resource.data),
    });
    if (response === null) {
      throw new ClientApiError(
        "INVALID_RESPONSE",
        "The local server returned an empty settings response.",
        502,
      );
    }
    await resource.mutate(response, { revalidate: false });
    return response.data;
  };

  const reloadLatest = async (): Promise<PreferencesDto | undefined> => {
    const response = await resource.mutate();
    return response?.data;
  };

  return {
    response: resource.data,
    data: resource.data?.data,
    isLoading: resource.isLoading,
    error: resource.error,
    save,
    reloadLatest,
  };
}
