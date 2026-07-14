import type { Clock } from "@/application/ports/system";
import { systemClock } from "@/application/ports/system";
import {
  prepareImportPlan,
  type ImportPositionReader,
} from "@/application/services/import-preview-service";
import type { ImportDecision, ImportMode } from "@/domain/imports/import-preview";
import type { NormalizedImportRow } from "@/domain/imports/import-row";
import {
  computeCsvSha256,
  ImportPreviewTokenError,
  verifyImportPreviewToken,
} from "@/domain/imports/preview-token";
import { AppError, type InputIssue } from "@/lib/api/errors";

export interface ImportCommitRow extends NormalizedImportRow {
  readonly assetId: string | null;
  readonly decision: Exclude<ImportDecision, "INVALID">;
  readonly effectiveAt: string;
}

export interface ImportCommitCommand {
  readonly contentSha256: string;
  readonly expectedDecisionSha256: string;
  readonly safeFileName: string | null;
  readonly mode: ImportMode;
  readonly timezone: string;
  readonly startedAt: string;
  readonly sharedBlankDateEffectiveAt: string | null;
  readonly rows: readonly ImportCommitRow[];
}

export interface ImportCommitResult {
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
  readonly nativeCostBasisByCurrency: readonly {
    readonly currency: string;
    readonly amount: string;
  }[];
  readonly issues: readonly InputIssue[];
}

export interface FailedImportMetadata {
  readonly contentSha256: string;
  readonly safeFileName: string | null;
  readonly mode: ImportMode;
  readonly timezone: string;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly totalRows: number;
  readonly errorCode: "IMPORT_COMMIT_FAILED";
}

export interface ImportCommitPort {
  /**
   * Must re-check expectedDecisionSha256 against current state and commit the
   * batch/assets/memberships/snapshots/theses in one immediate transaction.
   */
  commitSuccessfulImport(command: ImportCommitCommand): Promise<ImportCommitResult>;
  recordFailedImport?(failure: FailedImportMetadata): Promise<void>;
}

export interface ConfirmImportRequest {
  readonly previewToken: string;
  readonly contentSha256: string;
  readonly csvText: string;
  readonly mode: ImportMode;
  readonly timezone: string;
  readonly fileName?: string | null;
  readonly resetConfirmed: boolean;
}

export interface ImportConfirmationServiceDependencies {
  readonly positionReader: ImportPositionReader;
  readonly commitPort: ImportCommitPort;
  readonly tokenSecret: string | Uint8Array;
  readonly clock?: Clock;
}

function tokenError(error: ImportPreviewTokenError): AppError {
  const expired = error.code === "PREVIEW_TOKEN_EXPIRED";
  return new AppError({
    code: expired ? "IMPORT_PREVIEW_EXPIRED" : "INVALID_PREVIEW_TOKEN",
    status: expired ? 410 : 400,
    message: expired ? "The import preview has expired." : "The import preview token is invalid.",
    cause: error,
  });
}

export class ImportConfirmationService {
  private readonly clock: Clock;

  constructor(private readonly dependencies: ImportConfirmationServiceDependencies) {
    this.clock = dependencies.clock ?? systemClock;
  }

  async confirm(request: ConfirmImportRequest): Promise<ImportCommitResult> {
    let claims;
    try {
      claims = verifyImportPreviewToken(
        request.previewToken,
        this.dependencies.tokenSecret,
        this.clock.nowMs(),
      );
    } catch (error) {
      if (error instanceof ImportPreviewTokenError) throw tokenError(error);
      throw error;
    }

    const computedContentSha256 = computeCsvSha256(request.csvText);
    if (
      computedContentSha256 !== request.contentSha256 ||
      computedContentSha256 !== claims.contentSha256
    ) {
      throw new AppError({
        code: "IMPORT_CONTENT_MISMATCH",
        status: 409,
        message: "The CSV bytes no longer match the previewed content.",
      });
    }
    if (request.mode !== claims.mode || request.timezone !== claims.timezone) {
      throw new AppError({
        code: "IMPORT_PREVIEW_MISMATCH",
        status: 409,
        message: "Import mode or timezone no longer matches the preview.",
      });
    }
    if (request.mode === "RESET_MATCHING" && !request.resetConfirmed) {
      throw new AppError({
        code: "RESET_CONFIRMATION_REQUIRED",
        status: 400,
        message: "Reset mode requires explicit confirmation that history remains.",
      });
    }

    const prepared = await prepareImportPlan(
      {
        csv: request.csvText,
        mode: request.mode,
        timezone: request.timezone,
        fileName: request.fileName,
      },
      this.dependencies.positionReader,
    );
    if (!prepared.canConfirm) {
      throw new AppError({
        code: "IMPORT_VALIDATION_FAILED",
        status: 422,
        message: "The CSV contains invalid rows.",
        issues: prepared.issues,
      });
    }
    if (prepared.decisionSha256 !== claims.decisionSha256) {
      throw new AppError({
        code: "IMPORT_PREVIEW_DRIFT",
        status: 409,
        message: "Portfolio state changed after preview; review the import again.",
      });
    }

    const startedAt = this.clock.now().toISOString();
    const hasBlankDates = prepared.normalizedRows.some((row) => row.effectiveAt === null);
    const sharedBlankDateEffectiveAt = hasBlankDates ? startedAt : null;
    const decisionByRow = new Map(prepared.rows.map((row) => [row.rowNumber, row]));
    const rows: ImportCommitRow[] = prepared.normalizedRows.map((row) => {
      const previewRow = decisionByRow.get(row.rowNumber);
      if (previewRow === undefined || previewRow.decision === "INVALID") {
        throw new Error("Validated import row has no commit decision.");
      }
      return {
        ...row,
        assetId: previewRow.assetId,
        decision: previewRow.decision,
        effectiveAt: row.effectiveAt ?? startedAt,
      };
    });
    const command: ImportCommitCommand = {
      contentSha256: prepared.contentSha256,
      expectedDecisionSha256: claims.decisionSha256,
      safeFileName: prepared.safeFileName,
      mode: request.mode,
      timezone: request.timezone,
      startedAt,
      sharedBlankDateEffectiveAt,
      rows,
    };

    try {
      return await this.dependencies.commitPort.commitSuccessfulImport(command);
    } catch (error) {
      const completedAt = this.clock.now().toISOString();
      try {
        await this.dependencies.commitPort.recordFailedImport?.({
          contentSha256: prepared.contentSha256,
          safeFileName: prepared.safeFileName,
          mode: request.mode,
          timezone: request.timezone,
          startedAt,
          completedAt,
          totalRows: prepared.rows.length,
          errorCode: "IMPORT_COMMIT_FAILED",
        });
      } catch {
        // Failure provenance is explicitly best-effort after the domain rollback.
      }
      throw new AppError({
        code: "IMPORT_COMMIT_FAILED",
        status: 500,
        message: "The import could not be committed; no partial changes were kept.",
        cause: error,
      });
    }
  }
}

let defaultImportConfirmationService: ImportConfirmationService | null = null;

export function setDefaultImportConfirmationService(service: ImportConfirmationService): void {
  defaultImportConfirmationService = service;
}

export function getDefaultImportConfirmationService(): ImportConfirmationService {
  if (defaultImportConfirmationService === null) {
    throw new AppError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      message: "Import confirmation is not configured yet.",
      retryable: true,
    });
  }
  return defaultImportConfirmationService;
}
