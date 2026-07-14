import type { Clock } from "@/application/ports/system";
import { systemClock } from "@/application/ports/system";
import { CsvImportError, parsePositionCsv } from "@/domain/imports/csv-parser";
import {
  computeImportDecisionDigest,
  planImportPreview,
  type CurrentImportPosition,
  type ImportDecision,
  type ImportMode,
} from "@/domain/imports/import-preview";
import {
  sanitizeImportFileName,
  validateImportRows,
  type ImportIssue,
  type NormalizedImportRow,
} from "@/domain/imports/import-row";
import { computeCsvSha256, createImportPreviewToken } from "@/domain/imports/preview-token";
import { ianaTimezoneSchema } from "@/domain/shared/schemas";
import { AppError } from "@/lib/api/errors";

const PREVIEW_LIFETIME_MS = 15 * 60 * 1_000;

export interface ImportPositionReader {
  getCurrentPositions(
    providerSymbols: readonly string[],
  ): Promise<readonly CurrentImportPosition[]>;
}

export interface ImportPreviewRequest {
  readonly csv: string | Uint8Array;
  readonly mode: ImportMode;
  readonly timezone: string;
  readonly fileName?: string | null;
}

export interface ImportPreviewRowDto {
  readonly rowNumber: number;
  readonly originalSymbol: string;
  readonly canonicalSymbol: string | null;
  readonly assetId: string | null;
  readonly shares: string | null;
  readonly averageCost: string | null;
  readonly effectiveAt: string | null;
  readonly effectiveAtOrigin: "INPUT" | "CONFIRMATION_TIME";
  readonly currency: string | null;
  readonly currencyOrigin: "INFERRED" | "PENDING";
  readonly assetType: "us_stock" | "sg_stock" | "forex" | null;
  readonly notesPreview: string | null;
  readonly decision: ImportDecision;
  readonly issues: readonly ImportIssue[];
}

export interface PreparedImportPlan {
  readonly contentSha256: string;
  readonly safeFileName: string | null;
  readonly mode: ImportMode;
  readonly timezone: string;
  readonly rows: readonly ImportPreviewRowDto[];
  readonly normalizedRows: readonly NormalizedImportRow[];
  readonly decisionSha256: string;
  readonly createCount: number;
  readonly skipCount: number;
  readonly resetCount: number;
  readonly invalidCount: number;
  readonly canConfirm: boolean;
  readonly issues: readonly ImportIssue[];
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
  readonly issues: readonly ImportIssue[];
}

export interface ImportPreviewServiceDependencies {
  readonly positionReader: ImportPositionReader;
  readonly tokenSecret: string | Uint8Array;
  readonly clock?: Clock;
}

function mapCsvError(error: CsvImportError): AppError {
  return new AppError({
    code: error.code === "CSV_TOO_LARGE" ? "PAYLOAD_TOO_LARGE" : "IMPORT_VALIDATION_FAILED",
    status: error.code === "CSV_TOO_LARGE" ? 413 : 422,
    message:
      error.code === "CSV_TOO_LARGE"
        ? "The CSV exceeds the 1 MiB input limit."
        : "The CSV structure failed validation.",
    issues: [
      {
        code: error.code,
        message: error.message,
        row: error.row,
        field: error.field,
        severity: "ERROR",
      },
    ],
    cause: error,
  });
}

function validateRequest(request: ImportPreviewRequest): void {
  if (request.mode !== "ADD_NEW_ONLY" && request.mode !== "RESET_MATCHING") {
    throw new AppError({
      code: "INVALID_REQUEST",
      status: 400,
      message: "Import mode is invalid.",
    });
  }
  if (!ianaTimezoneSchema.safeParse(request.timezone).success) {
    throw new AppError({
      code: "INVALID_REQUEST",
      status: 400,
      message: "Import timezone must be a valid IANA timezone.",
    });
  }
}

export async function prepareImportPlan(
  request: ImportPreviewRequest,
  positionReader: ImportPositionReader,
): Promise<PreparedImportPlan> {
  validateRequest(request);
  let parsed;
  try {
    parsed = parsePositionCsv(request.csv);
  } catch (error) {
    if (error instanceof CsvImportError) throw mapCsvError(error);
    throw error;
  }

  const validation = validateImportRows(parsed.rows, { timezone: request.timezone });
  const validRows = validation.flatMap((result) => (result.success ? [result.data] : []));
  const providerSymbols = [...new Set(validRows.map((row) => row.providerSymbol))];
  const currentPositions = await positionReader.getCurrentPositions(providerSymbols);
  const planned = planImportPreview(validRows, { mode: request.mode, currentPositions });
  const plannedByRow = new Map(planned.rows.map((row) => [row.rowNumber, row]));

  const rows: ImportPreviewRowDto[] = parsed.rows.map((rawRow, index) => {
    const result = validation[index];
    if (result?.success === true) {
      const row = plannedByRow.get(result.data.rowNumber);
      if (row === undefined) throw new Error("Import preview planning omitted a validated row.");
      return {
        rowNumber: row.rowNumber,
        originalSymbol: row.originalSymbol,
        canonicalSymbol: row.providerSymbol,
        assetId: row.assetId,
        shares: row.shares,
        averageCost: row.averageCost,
        effectiveAt: row.effectiveAt,
        effectiveAtOrigin: row.effectiveAtOrigin,
        currency: row.currency,
        currencyOrigin: row.currencyOrigin,
        assetType: row.assetTypeHint,
        notesPreview: row.notesPreview,
        decision: row.decision,
        issues: row.issues,
      };
    }
    return {
      rowNumber: rawRow.rowNumber,
      originalSymbol: (rawRow.values[0] ?? "").trim().slice(0, 32),
      canonicalSymbol: null,
      assetId: null,
      shares: null,
      averageCost: null,
      effectiveAt: null,
      effectiveAtOrigin: "CONFIRMATION_TIME",
      currency: null,
      currencyOrigin: "PENDING",
      assetType: null,
      notesPreview: rawRow.values[4] === "" ? null : (rawRow.values[4] ?? "").slice(0, 500),
      decision: "INVALID",
      issues: result?.issues ?? [],
    };
  });
  const issues = rows.flatMap((row) => row.issues);
  const count = (decision: ImportDecision): number =>
    rows.filter((row) => row.decision === decision).length;
  const invalidCount = count("INVALID");
  const decisionSha256 = computeImportDecisionDigest(
    rows.map((row) => ({
      rowNumber: row.rowNumber,
      providerSymbol: row.canonicalSymbol ?? `INVALID:${row.rowNumber}`,
      decision: row.decision,
      assetId: row.assetId,
    })),
  );

  return {
    contentSha256: computeCsvSha256(request.csv),
    safeFileName: sanitizeImportFileName(request.fileName),
    mode: request.mode,
    timezone: request.timezone,
    rows,
    normalizedRows: validRows,
    decisionSha256,
    createCount: count("CREATE"),
    skipCount: count("SKIP_EXISTING"),
    resetCount: count("RESET"),
    invalidCount,
    canConfirm: invalidCount === 0,
    issues,
  };
}

export class ImportPreviewService {
  private readonly clock: Clock;

  constructor(private readonly dependencies: ImportPreviewServiceDependencies) {
    this.clock = dependencies.clock ?? systemClock;
  }

  async preview(request: ImportPreviewRequest): Promise<ImportPreviewDto> {
    const prepared = await prepareImportPlan(request, this.dependencies.positionReader);
    const issuedAtMs = this.clock.nowMs();
    const expiresAtMs = issuedAtMs + PREVIEW_LIFETIME_MS;
    const previewToken = createImportPreviewToken(
      {
        contentSha256: prepared.contentSha256,
        decisionSha256: prepared.decisionSha256,
        mode: prepared.mode,
        timezone: prepared.timezone,
        issuedAtMs,
        expiresAtMs,
      },
      this.dependencies.tokenSecret,
    );
    return {
      previewToken,
      expiresAt: new Date(expiresAtMs).toISOString(),
      contentSha256: prepared.contentSha256,
      mode: prepared.mode,
      safeFileName: prepared.safeFileName,
      dataRowCount: prepared.rows.length,
      createCount: prepared.createCount,
      skipCount: prepared.skipCount,
      resetCount: prepared.resetCount,
      invalidCount: prepared.invalidCount,
      canConfirm: prepared.canConfirm,
      rows: prepared.rows,
      issues: prepared.issues,
    };
  }
}

let defaultImportPreviewService: ImportPreviewService | null = null;

export function setDefaultImportPreviewService(service: ImportPreviewService): void {
  defaultImportPreviewService = service;
}

export function getDefaultImportPreviewService(): ImportPreviewService {
  if (defaultImportPreviewService === null) {
    throw new AppError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      message: "Import preview is not configured yet.",
      retryable: true,
    });
  }
  return defaultImportPreviewService;
}
