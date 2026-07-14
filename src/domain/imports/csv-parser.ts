import { CsvError, parse } from "csv-parse/sync";

export const CSV_IMPORT_HEADERS = [
  "symbol",
  "shares",
  "avg_cost",
  "date",
  "notes",
  "asset_type",
] as const;

export const CSV_IMPORT_LIMITS = {
  maxBytes: 1_048_576,
  maxDataRows: 1_000,
  maxRecordBytes: 16_384,
  maxSymbolCodeUnits: 32,
  maxNotesCodeUnits: 8_192,
} as const;

export type CsvImportErrorCode =
  | "CSV_TOO_LARGE"
  | "INVALID_UTF8"
  | "EMPTY_CSV"
  | "INVALID_HEADER"
  | "INVALID_COLUMN_COUNT"
  | "CSV_RECORD_TOO_LARGE"
  | "MALFORMED_CSV"
  | "TOO_MANY_ROWS";

export class CsvImportError extends Error {
  readonly code: CsvImportErrorCode;
  readonly row: number | null;
  readonly field: (typeof CSV_IMPORT_HEADERS)[number] | null;

  constructor(
    code: CsvImportErrorCode,
    message: string,
    options: {
      readonly row?: number | null;
      readonly field?: (typeof CSV_IMPORT_HEADERS)[number] | null;
      readonly cause?: unknown;
    } = {},
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = "CsvImportError";
    this.code = code;
    this.row = options.row ?? null;
    this.field = options.field ?? null;
  }
}

export interface ParsedCsvRow {
  readonly rowNumber: number;
  readonly values: readonly [string, string, string, string, string, string];
}

export interface ParsedPositionCsv {
  readonly rows: readonly ParsedCsvRow[];
  readonly byteLength: number;
}

interface CsvEnvelope {
  readonly record: readonly string[];
  readonly raw?: string;
}

const encoder = new TextEncoder();

export function assertCsvByteLimit(input: string | Uint8Array): number {
  const byteLength =
    typeof input === "string" ? encoder.encode(input).byteLength : input.byteLength;
  if (byteLength > CSV_IMPORT_LIMITS.maxBytes) {
    throw new CsvImportError(
      "CSV_TOO_LARGE",
      `CSV input must not exceed ${CSV_IMPORT_LIMITS.maxBytes} bytes.`,
    );
  }
  return byteLength;
}

function decodeCsv(input: string | Uint8Array): string {
  if (typeof input === "string") return input;

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(input);
  } catch (error) {
    throw new CsvImportError("INVALID_UTF8", "CSV input must be valid UTF-8.", { cause: error });
  }
}

function mapParserError(error: unknown): CsvImportError {
  if (!(error instanceof CsvError)) {
    return new CsvImportError("MALFORMED_CSV", "CSV input could not be parsed.", { cause: error });
  }

  const physicalRow =
    typeof error.lines === "number" && Number.isSafeInteger(error.lines) ? error.lines : null;
  if (error.code === "CSV_MAX_RECORD_SIZE") {
    return new CsvImportError("CSV_RECORD_TOO_LARGE", "A CSV record exceeds 16 KiB.", {
      row: physicalRow,
      cause: error,
    });
  }
  if (
    error.code === "CSV_RECORD_INCONSISTENT_FIELDS_LENGTH" ||
    error.code === "CSV_RECORD_INCONSISTENT_COLUMNS"
  ) {
    return new CsvImportError(
      "INVALID_COLUMN_COUNT",
      "Every data row must contain exactly six fields.",
      { row: physicalRow, cause: error },
    );
  }
  return new CsvImportError("MALFORMED_CSV", "CSV quoting or record structure is invalid.", {
    row: physicalRow,
    cause: error,
  });
}

function hasExactHeaders(record: readonly string[]): boolean {
  return (
    record.length === CSV_IMPORT_HEADERS.length &&
    CSV_IMPORT_HEADERS.every((header, index) => record[index] === header)
  );
}

export function parsePositionCsv(input: string | Uint8Array): ParsedPositionCsv {
  const byteLength = assertCsvByteLimit(input);
  const csvText = decodeCsv(input);
  let envelopes: readonly CsvEnvelope[];

  try {
    envelopes = parse(csvText, {
      bom: true,
      columns: false,
      info: true,
      raw: true,
      max_record_size: CSV_IMPORT_LIMITS.maxRecordBytes,
      relax_column_count: true,
      skip_empty_lines: true,
      trim: false,
      ltrim: false,
      rtrim: false,
    }) as unknown as readonly CsvEnvelope[];
  } catch (error) {
    throw mapParserError(error);
  }

  const header = envelopes[0]?.record;
  if (header === undefined) {
    throw new CsvImportError("EMPTY_CSV", "CSV input must include the required header row.", {
      row: 1,
    });
  }
  if (!hasExactHeaders(header)) {
    throw new CsvImportError(
      "INVALID_HEADER",
      `CSV header must be exactly ${CSV_IMPORT_HEADERS.join(",")}.`,
      { row: 1 },
    );
  }

  const dataEnvelopes = envelopes.slice(1);
  if (dataEnvelopes.length > CSV_IMPORT_LIMITS.maxDataRows) {
    throw new CsvImportError(
      "TOO_MANY_ROWS",
      `CSV input must not contain more than ${CSV_IMPORT_LIMITS.maxDataRows} data rows.`,
      { row: CSV_IMPORT_LIMITS.maxDataRows + 2 },
    );
  }

  const rows = dataEnvelopes.map((envelope, index): ParsedCsvRow => {
    const rowNumber = index + 2;
    if (encoder.encode(envelope.raw ?? "").byteLength > CSV_IMPORT_LIMITS.maxRecordBytes) {
      throw new CsvImportError("CSV_RECORD_TOO_LARGE", "A CSV record exceeds 16 KiB.", {
        row: rowNumber,
      });
    }
    if (envelope.record.length !== CSV_IMPORT_HEADERS.length) {
      throw new CsvImportError(
        "INVALID_COLUMN_COUNT",
        "Every data row must contain exactly six fields.",
        { row: rowNumber },
      );
    }
    return {
      rowNumber,
      values: envelope.record as [string, string, string, string, string, string],
    };
  });

  return { rows, byteLength };
}
