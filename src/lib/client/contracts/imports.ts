import type { DecimalString } from "./market-data";

export type ImportMode = "ADD_NEW_ONLY" | "RESET_MATCHING";
export type ImportDecision = "CREATE" | "SKIP_EXISTING" | "RESET" | "INVALID";
export type ImportValueOrigin =
  "INPUT" | "INFERRED" | "PROVIDER_CONFIRMED" | "CONFIRMATION_TIME" | "PENDING";
export type ImportAssetTypeHint = "us_stock" | "sg_stock" | "forex";
export type ImportField = "symbol" | "shares" | "avg_cost" | "date" | "notes" | "asset_type";

export interface ImportIssueDto {
  readonly code: string;
  readonly message: string;
  readonly path?: string | null;
  readonly row?: number | null;
  readonly field?: ImportField | null;
  readonly severity?: "ERROR" | "WARNING";
}

export interface ImportPreviewRowDto {
  readonly rowNumber: number;
  readonly originalSymbol: string;
  readonly canonicalSymbol: string | null;
  readonly assetId: string | null;
  readonly shares: DecimalString | null;
  readonly averageCost: DecimalString | null;
  readonly effectiveAt: string | null;
  readonly effectiveAtOrigin: ImportValueOrigin;
  readonly currency: string | null;
  readonly currencyOrigin: ImportValueOrigin;
  readonly assetType: ImportAssetTypeHint | null;
  readonly notesPreview: string | null;
  readonly decision: ImportDecision;
  readonly issues: readonly ImportIssueDto[];
}

export interface ImportPreviewRequestDto {
  readonly csvText: string;
  readonly mode: ImportMode;
  readonly fileName: string | null;
  readonly timezone: string;
}

export interface ImportPreviewDto {
  readonly previewToken: string;
  readonly expiresAt: string;
  readonly contentSha256: string;
  readonly mode: ImportMode;
  readonly safeFileName: string | null;
  readonly dataRowCount: number;
  readonly createCount: number;
  readonly skipCount: number;
  readonly resetCount: number;
  readonly invalidCount: number;
  readonly canConfirm: boolean;
  readonly rows: readonly ImportPreviewRowDto[];
  readonly issues: readonly ImportIssueDto[];
}

export interface ConfirmImportRequestDto {
  readonly previewToken: string;
  readonly contentSha256: string;
  readonly csvText: string;
  readonly mode: ImportMode;
  readonly timezone: string;
  readonly fileName?: string | null;
  readonly resetConfirmed: boolean;
}

export interface NativeCostBasisDto {
  readonly currency: string;
  readonly amount: DecimalString;
}

export interface ImportResultDto {
  readonly id: string;
  readonly safeFileName: string | null;
  readonly contentSha256: string;
  readonly mode: ImportMode;
  readonly status: "SUCCEEDED";
  readonly startedAt: string;
  readonly completedAt: string;
  readonly sharedBlankDateEffectiveAt: string | null;
  readonly dataRowCount: number;
  readonly acceptedCount: number;
  readonly skippedCount: number;
  readonly resetCount: number;
  readonly snapshotCount: number;
  readonly buyCount: 0;
  readonly sellCount: 0;
  readonly watchlistMembershipCount: number;
  readonly createdAssetIds: readonly string[];
  readonly createdLedgerEventIds: readonly string[];
  readonly nativeCostBasisByCurrency: readonly NativeCostBasisDto[];
  readonly issues: readonly ImportIssueDto[];
}

export type ImportCommitResultDto = ImportResultDto;
