import type {
  BackupRepository,
  RestoreCounts,
  RestorePreviewStore,
  SafetyBackupPort,
  StoredRestorePreview,
} from "@/application/ports/backup";
import type { Clock, IdGenerator } from "@/application/ports/system";
import { systemClock, uuidGenerator } from "@/application/ports/system";
import {
  BackupDocumentError,
  parseBackupDocument,
  parseBackupJson,
  type BackupDocument,
} from "@/domain/backup/backup-schema";
import { withBackupChecksum } from "@/domain/backup/checksum";
import { AppError } from "@/lib/api/errors";

const RESTORE_PREVIEW_LIFETIME_MS = 15 * 60 * 1_000;

export interface BackupServiceDependencies {
  readonly repository: BackupRepository;
  readonly safetyBackup: SafetyBackupPort;
  readonly previewStore: RestorePreviewStore;
  readonly appVersion: string;
  readonly clock?: Clock;
  readonly ids?: IdGenerator;
}

export interface RestorePreviewDto {
  readonly restoreToken: string;
  readonly expiresAt: string;
  readonly schemaVersion: "1.0";
  readonly checksumSha256: string;
  readonly counts: RestoreCounts;
  readonly targetHasData: boolean;
  readonly replacementConfirmationRequired: boolean;
}

export interface ConfirmRestoreRequest {
  readonly restoreToken: string;
  readonly checksumSha256: string;
  readonly replaceExistingConfirmed: boolean;
}

export interface RestoreResultDto {
  readonly restoredAt: string;
  readonly schemaVersion: "1.0";
  readonly counts: RestoreCounts;
  readonly replacedExisting: boolean;
}

function countsFor(document: BackupDocument): RestoreCounts {
  return {
    assets: document.assets.length,
    watchlistItems: document.watchlist.length,
    ledgerEvents: document.ledgerEvents.length,
    theses: document.theses.length,
    personalTargets: document.personalTargets.length,
    importBatches: document.importBatches.length,
  };
}

function backupValidationError(error: BackupDocumentError): AppError {
  return new AppError({
    code: error.code === "BACKUP_TOO_LARGE" ? "PAYLOAD_TOO_LARGE" : "INVALID_BACKUP",
    status: error.code === "BACKUP_TOO_LARGE" ? 413 : 422,
    message:
      error.code === "BACKUP_TOO_LARGE"
        ? "The backup exceeds the 10 MiB restore limit."
        : "The backup failed strict schema, relationship, or checksum validation.",
    cause: error,
  });
}

export class InMemoryRestorePreviewStore implements RestorePreviewStore {
  private readonly previews = new Map<string, StoredRestorePreview>();

  constructor(private readonly maximumEntries = 8) {}

  set(token: string, preview: StoredRestorePreview): void {
    if (!this.previews.has(token) && this.previews.size >= this.maximumEntries) {
      const oldest = this.previews.keys().next().value as string | undefined;
      if (oldest !== undefined) this.previews.delete(oldest);
    }
    this.previews.set(token, preview);
  }

  get(token: string): StoredRestorePreview | null {
    return this.previews.get(token) ?? null;
  }

  delete(token: string): void {
    this.previews.delete(token);
  }
}

export class BackupService {
  private readonly clock: Clock;
  private readonly ids: IdGenerator;

  constructor(private readonly dependencies: BackupServiceDependencies) {
    this.clock = dependencies.clock ?? systemClock;
    this.ids = dependencies.ids ?? uuidGenerator;
  }

  async exportBackup(): Promise<BackupDocument> {
    const portable = await this.dependencies.repository.exportPortableData();
    const unsigned = {
      schema: "raz-trader-watchlist-backup" as const,
      schemaVersion: "1.0" as const,
      exportedAt: this.clock.now().toISOString(),
      appVersion: this.dependencies.appVersion,
      ...portable,
    };
    try {
      return parseBackupDocument(withBackupChecksum(unsigned));
    } catch (error) {
      if (error instanceof BackupDocumentError) {
        throw new AppError({
          code: "BACKUP_EXPORT_INVALID",
          status: 500,
          message: "Local data could not be represented by the portable backup contract.",
          cause: error,
        });
      }
      throw error;
    }
  }

  async previewRestore(input: string | Uint8Array): Promise<RestorePreviewDto> {
    let document: BackupDocument;
    try {
      document = parseBackupJson(input);
    } catch (error) {
      if (error instanceof BackupDocumentError) throw backupValidationError(error);
      throw error;
    }
    const targetHasData = await this.dependencies.repository.hasUserData();
    const restoreToken = this.ids.next();
    const expiresAtMs = this.clock.nowMs() + RESTORE_PREVIEW_LIFETIME_MS;
    await this.dependencies.previewStore.set(restoreToken, {
      document,
      expiresAtMs,
      targetHadData: targetHasData,
    });
    return {
      restoreToken,
      expiresAt: new Date(expiresAtMs).toISOString(),
      schemaVersion: "1.0",
      checksumSha256: document.checksumSha256,
      counts: countsFor(document),
      targetHasData,
      replacementConfirmationRequired: targetHasData,
    };
  }

  async confirmRestore(request: ConfirmRestoreRequest): Promise<RestoreResultDto> {
    const preview = await this.dependencies.previewStore.get(request.restoreToken);
    if (preview === null || this.clock.nowMs() >= preview.expiresAtMs) {
      if (preview !== null) await this.dependencies.previewStore.delete(request.restoreToken);
      throw new AppError({
        code: "RESTORE_PREVIEW_EXPIRED",
        status: 410,
        message: "The restore preview has expired.",
      });
    }
    if (request.checksumSha256 !== preview.document.checksumSha256) {
      throw new AppError({
        code: "RESTORE_CONTENT_MISMATCH",
        status: 409,
        message: "The restore checksum no longer matches the preview.",
      });
    }

    const targetHasData = await this.dependencies.repository.hasUserData();
    if (targetHasData && !request.replaceExistingConfirmed) {
      throw new AppError({
        code: "RESTORE_CONFIRMATION_REQUIRED",
        status: 409,
        message: "Replacing existing local data requires explicit confirmation.",
      });
    }

    const restoredAt = this.clock.now().toISOString();
    try {
      await this.dependencies.safetyBackup.createSafetyBackup({
        checksumSha256: preview.document.checksumSha256,
        createdAt: restoredAt,
      });
    } catch (error) {
      throw new AppError({
        code: "SAFETY_BACKUP_FAILED",
        status: 500,
        message: "A safety copy could not be created, so restore was not started.",
        cause: error,
      });
    }

    let counts: RestoreCounts;
    try {
      counts = await this.dependencies.repository.replacePortableData(preview.document);
    } catch (error) {
      throw new AppError({
        code: "RESTORE_FAILED",
        status: 500,
        message: "Restore failed atomically; the previous local data remains authoritative.",
        cause: error,
      });
    }
    await this.dependencies.previewStore.delete(request.restoreToken);
    return { restoredAt, schemaVersion: "1.0", counts, replacedExisting: targetHasData };
  }
}

let defaultBackupService: BackupService | null = null;

export function setDefaultBackupService(service: BackupService): void {
  defaultBackupService = service;
}

export function getDefaultBackupService(): BackupService {
  if (defaultBackupService === null) {
    throw new AppError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      message: "Backup services are not configured yet.",
      retryable: true,
    });
  }
  return defaultBackupService;
}
