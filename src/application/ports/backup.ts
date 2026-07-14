import type { BackupDocument, BackupDocumentInput } from "@/domain/backup/backup-schema";

export type BackupPortableData = Pick<
  BackupDocumentInput,
  | "assets"
  | "watchlist"
  | "ledgerEvents"
  | "theses"
  | "personalTargets"
  | "preferences"
  | "importBatches"
>;

export interface RestoreCounts {
  readonly assets: number;
  readonly watchlistItems: number;
  readonly ledgerEvents: number;
  readonly theses: number;
  readonly personalTargets: number;
  readonly importBatches: number;
}

/**
 * Persistence boundary for portable data. Implementations must read a
 * transactionally consistent snapshot and replace all data in one immediate
 * transaction, including FK/invariant checks and clearing rebuildable cache and
 * idempotency state before commit.
 */
export interface BackupRepository {
  exportPortableData(): Promise<BackupPortableData>;
  hasUserData(): Promise<boolean>;
  replacePortableData(document: BackupDocument): Promise<RestoreCounts>;
}

export interface SafetyBackupContext {
  readonly checksumSha256: string;
  readonly createdAt: string;
}

export interface SafetyBackupPort {
  createSafetyBackup(context: SafetyBackupContext): Promise<void>;
}

export interface StoredRestorePreview {
  readonly document: BackupDocument;
  readonly expiresAtMs: number;
  readonly targetHadData: boolean;
}

export interface RestorePreviewStore {
  set(token: string, preview: StoredRestorePreview): void | Promise<void>;
  get(token: string): StoredRestorePreview | null | Promise<StoredRestorePreview | null>;
  delete(token: string): void | Promise<void>;
}
