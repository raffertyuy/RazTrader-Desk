export interface RestoreCountsDto {
  readonly assets: number;
  readonly watchlistItems: number;
  readonly ledgerEvents: number;
  readonly theses: number;
  readonly personalTargets: number;
  readonly importBatches: number;
}

export interface RestorePreviewDto {
  readonly restoreToken: string;
  readonly expiresAt: string;
  readonly schemaVersion: "1.0";
  readonly checksumSha256: string;
  readonly counts: RestoreCountsDto;
  readonly targetHasData: boolean;
  readonly replacementConfirmationRequired: boolean;
}

export type BackupRestorePreviewDto = RestorePreviewDto;

export interface ConfirmRestoreRequestDto {
  readonly restoreToken: string;
  readonly checksumSha256: string;
  readonly replaceExistingConfirmed: boolean;
}

export interface RestoreResultDto {
  readonly restoredAt: string;
  readonly schemaVersion: "1.0";
  readonly counts: RestoreCountsDto;
  readonly replacedExisting: boolean;
}

export type BackupRestoreResultDto = RestoreResultDto;
