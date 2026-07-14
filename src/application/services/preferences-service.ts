import type { Clock } from "@/application/ports/system";
import { systemClock } from "@/application/ports/system";
import { nextWriteInstant, versionFromInstant } from "@/application/services/user-domain-dtos";
import { currencyCodeSchema } from "@/domain/shared/schemas";
import { AppError, issuesFromZod } from "@/lib/api/errors";
import { isIanaTimezone } from "@/lib/time";
import { z } from "zod";

export interface PreferencesRecord {
  readonly baseCurrency: string;
  readonly theme: "LIGHT" | "DARK" | "SYSTEM";
  readonly timezone: string;
  readonly selectedRefreshSeconds: number;
  readonly watchlistRefreshSeconds: number;
  readonly updatedAt: string;
}

export interface PreferencesDto extends PreferencesRecord {
  readonly version: number;
}

export interface PreferencesRepositoryPort {
  get(): PreferencesRecord;
  update(input: PreferencesRecord & { readonly expectedUpdatedAt: string }): PreferencesRecord;
}

export const preferencesPatchSchema = z
  .object({
    baseCurrency: currencyCodeSchema.optional(),
    theme: z.enum(["LIGHT", "DARK", "SYSTEM"]).optional(),
    timezone: z
      .string()
      .min(1)
      .max(100)
      .refine(isIanaTimezone, "Invalid IANA timezone.")
      .optional(),
    selectedRefreshSeconds: z.number().int().min(60).max(3_600).optional(),
    watchlistRefreshSeconds: z.number().int().min(300).max(21_600).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "At least one preference is required.");

export type PreferencesPatch = z.infer<typeof preferencesPatchSchema>;

function mapError(error: unknown): never {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "PREFERENCES_CONFLICT"
  ) {
    throw new AppError({
      code: "VERSION_CONFLICT",
      status: 412,
      message: "Preferences changed after they were loaded.",
      cause: error,
    });
  }
  throw error;
}

function toDto(record: PreferencesRecord): PreferencesDto {
  return { ...record, version: versionFromInstant(record.updatedAt) };
}

export class PreferencesService {
  private readonly clock: Clock;

  constructor(
    private readonly dependencies: {
      readonly repository: PreferencesRepositoryPort;
      readonly clock?: Clock;
    },
  ) {
    this.clock = dependencies.clock ?? systemClock;
  }

  get(): PreferencesDto {
    return toDto(this.dependencies.repository.get());
  }

  update(input: unknown): PreferencesDto {
    const parsed = preferencesPatchSchema.safeParse(input);
    if (!parsed.success) {
      throw new AppError({
        code: "INVALID_REQUEST",
        status: 400,
        message: "The preferences failed validation.",
        issues: issuesFromZod(parsed.error),
      });
    }
    const current = this.dependencies.repository.get();
    try {
      return toDto(
        this.dependencies.repository.update({
          ...current,
          ...parsed.data,
          expectedUpdatedAt: current.updatedAt,
          updatedAt: nextWriteInstant(this.clock.now(), current.updatedAt),
        }),
      );
    } catch (error) {
      mapError(error);
    }
  }
}

let defaultPreferencesService: PreferencesService | null = null;

export function setDefaultPreferencesService(service: PreferencesService): void {
  defaultPreferencesService = service;
}

export function getDefaultPreferencesService(): PreferencesService {
  if (defaultPreferencesService === null) {
    throw new AppError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      message: "Preferences service is unavailable.",
    });
  }
  return defaultPreferencesService;
}
