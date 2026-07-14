import type { ParsedCsvRow } from "@/domain/imports/csv-parser";
import { CSV_IMPORT_LIMITS } from "@/domain/imports/csv-parser";
import { decimalStringSchema, positiveDecimalStringSchema } from "@/domain/shared/decimal";

export type ImportField = "symbol" | "shares" | "avg_cost" | "date" | "notes" | "asset_type";

export interface ImportIssue {
  readonly row: number;
  readonly field: ImportField | null;
  readonly code: string;
  readonly message: string;
  readonly severity: "ERROR" | "WARNING";
}

export type ImportAssetTypeHint = "us_stock" | "sg_stock" | "forex";
export type NormalizedImportAssetType = "US_STOCK" | "SG_STOCK" | "FOREX";

export interface NormalizedImportRow {
  readonly rowNumber: number;
  readonly originalSymbol: string;
  readonly displaySymbol: string;
  readonly providerSymbol: string;
  readonly shares: string;
  readonly averageCost: string;
  readonly effectiveAt: string | null;
  readonly effectiveAtOrigin: "INPUT" | "CONFIRMATION_TIME";
  readonly currency: string;
  readonly currencyOrigin: "INFERRED";
  readonly assetTypeHint: ImportAssetTypeHint;
  readonly assetType: NormalizedImportAssetType;
  readonly notesMarkdown: string;
  readonly enrichmentStatus: "PENDING";
}

export type ImportRowValidationResult =
  | { readonly success: true; readonly data: NormalizedImportRow; readonly issues: readonly [] }
  | { readonly success: false; readonly issues: readonly ImportIssue[] };

export interface ValidateImportRowOptions {
  readonly timezone: string;
}

const symbolPattern = /^[A-Za-z0-9.\-/=^:]+$/;
const dateOnlyPattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const instantPattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|([+-])(\d{2}):(\d{2}))$/;

function issue(row: number, field: ImportField, code: string, message: string): ImportIssue {
  return { row, field, code, message, severity: "ERROR" };
}

function isValidIanaTimezone(timezone: string): boolean {
  if (timezone.length === 0 || timezone.length > 100) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(0);
    return true;
  } catch {
    return false;
  }
}

function isCalendarDate(year: number, month: number, day: number): boolean {
  const value = new Date(Date.UTC(year, month - 1, day));
  return (
    value.getUTCFullYear() === year &&
    value.getUTCMonth() === month - 1 &&
    value.getUTCDate() === day
  );
}

function zonedParts(timestampMs: number, timezone: string): Record<string, number> {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  return Object.fromEntries(
    formatter
      .formatToParts(new Date(timestampMs))
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  );
}

function localMidnightToUtc(year: number, month: number, day: number, timezone: string): string {
  const localAsUtc = Date.UTC(year, month - 1, day);
  let candidate = localAsUtc;

  for (let iteration = 0; iteration < 4; iteration += 1) {
    const parts = zonedParts(candidate, timezone);
    const representedAsUtc = Date.UTC(
      parts.year ?? 0,
      (parts.month ?? 1) - 1,
      parts.day ?? 1,
      parts.hour ?? 0,
      parts.minute ?? 0,
      parts.second ?? 0,
    );
    const next = localAsUtc - (representedAsUtc - candidate);
    if (next === candidate) break;
    candidate = next;
  }

  const finalParts = zonedParts(candidate, timezone);
  if (
    finalParts.year !== year ||
    finalParts.month !== month ||
    finalParts.day !== day ||
    finalParts.hour !== 0 ||
    finalParts.minute !== 0 ||
    finalParts.second !== 0
  ) {
    throw new Error("Local midnight is not representable in the selected timezone.");
  }
  return new Date(candidate).toISOString();
}

function normalizeDate(
  value: string,
  timezone: string,
): { readonly value: string | null; readonly error: string | null } {
  if (value === "") return { value: null, error: null };

  const dateOnly = dateOnlyPattern.exec(value);
  if (dateOnly !== null) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    if (!isValidIanaTimezone(timezone)) {
      return { value: null, error: "The selected timezone is not a valid IANA timezone." };
    }
    if (!isCalendarDate(year, month, day)) {
      return { value: null, error: "Date must be a real calendar date in YYYY-MM-DD form." };
    }
    try {
      return { value: localMidnightToUtc(year, month, day, timezone), error: null };
    } catch {
      return { value: null, error: "Date cannot be represented in the selected timezone." };
    }
  }

  const instant = instantPattern.exec(value);
  if (instant === null) {
    return {
      value: null,
      error: "Date must be blank, YYYY-MM-DD, or an RFC 3339 timestamp with an offset.",
    };
  }
  const year = Number(instant[1]);
  const month = Number(instant[2]);
  const day = Number(instant[3]);
  const hour = Number(instant[4]);
  const minute = Number(instant[5]);
  const second = Number(instant[6]);
  const offsetHour = instant[8] === undefined ? 0 : Number(instant[8]);
  const offsetMinute = instant[9] === undefined ? 0 : Number(instant[9]);
  if (
    !isCalendarDate(year, month, day) ||
    hour > 23 ||
    minute > 59 ||
    second > 59 ||
    offsetHour > 23 ||
    offsetMinute > 59
  ) {
    return { value: null, error: "Date must be a valid RFC 3339 timestamp." };
  }
  const timestampMs = Date.parse(value);
  if (!Number.isFinite(timestampMs)) {
    return { value: null, error: "Date must be a valid RFC 3339 timestamp." };
  }
  return { value: new Date(timestampMs).toISOString(), error: null };
}

export function sanitizeImportFileName(value: string | null | undefined): string | null {
  if (value == null) return null;
  const basename = value.replaceAll("\\", "/").split("/").at(-1) ?? "";
  const safe = basename
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 255);
  return safe.length === 0 ? null : safe;
}

function normalizeAsset(
  symbol: string,
  hint: ImportAssetTypeHint,
): {
  readonly providerSymbol: string;
  readonly displaySymbol: string;
  readonly currency: string;
  readonly assetType: NormalizedImportAssetType;
} | null {
  const upper = symbol.toUpperCase();
  if (hint === "us_stock") {
    return {
      providerSymbol: upper.replaceAll(".", "-"),
      displaySymbol: upper,
      currency: "USD",
      assetType: "US_STOCK",
    };
  }
  if (hint === "sg_stock") {
    const providerSymbol = upper.endsWith(".SI") ? upper : `${upper}.SI`;
    return {
      providerSymbol,
      displaySymbol: upper.replace(/\.SI$/, ""),
      currency: "SGD",
      assetType: "SG_STOCK",
    };
  }

  const withoutProviderSuffix = upper.endsWith("=X") ? upper.slice(0, -2) : upper;
  const compact = withoutProviderSuffix.replaceAll("/", "");
  if (!/^[A-Z]{6}$/.test(compact)) return null;
  return {
    providerSymbol: `${compact}=X`,
    displaySymbol: `${compact.slice(0, 3)}/${compact.slice(3)}`,
    currency: compact.slice(3),
    assetType: "FOREX",
  };
}

export function validateImportRow(
  row: ParsedCsvRow,
  options: ValidateImportRowOptions,
): ImportRowValidationResult {
  const [rawSymbol, rawShares, rawAverageCost, rawDate, notes, rawHint] = row.values;
  const issues: ImportIssue[] = [];
  const symbol = rawSymbol.trim();
  const hintValue = rawHint.trim().toLowerCase();

  if (symbol.length === 0) {
    issues.push(issue(row.rowNumber, "symbol", "REQUIRED", "Symbol is required."));
  } else if (symbol.length > CSV_IMPORT_LIMITS.maxSymbolCodeUnits) {
    issues.push(
      issue(row.rowNumber, "symbol", "SYMBOL_TOO_LONG", "Symbol must not exceed 32 characters."),
    );
  } else if (!symbolPattern.test(symbol)) {
    issues.push(
      issue(row.rowNumber, "symbol", "INVALID_SYMBOL", "Symbol contains unsupported characters."),
    );
  }

  if (!positiveDecimalStringSchema.safeParse(rawShares).success) {
    issues.push(
      issue(
        row.rowNumber,
        "shares",
        "INVALID_DECIMAL",
        "Shares must be a canonical decimal greater than zero.",
      ),
    );
  }
  if (!decimalStringSchema.safeParse(rawAverageCost).success) {
    issues.push(
      issue(
        row.rowNumber,
        "avg_cost",
        "INVALID_DECIMAL",
        "Average cost must be a canonical non-negative decimal.",
      ),
    );
  }

  if (notes.length > CSV_IMPORT_LIMITS.maxNotesCodeUnits) {
    issues.push(
      issue(row.rowNumber, "notes", "NOTES_TOO_LONG", "Notes must not exceed 8,192 characters."),
    );
  }

  const hint = (["us_stock", "sg_stock", "forex"] as const).find((value) => value === hintValue);
  if (hint === undefined) {
    issues.push(
      issue(
        row.rowNumber,
        "asset_type",
        "INVALID_ASSET_TYPE",
        "Asset type must be us_stock, sg_stock, or forex.",
      ),
    );
  }

  const normalizedDate = normalizeDate(rawDate.trim(), options.timezone);
  if (normalizedDate.error !== null) {
    issues.push(issue(row.rowNumber, "date", "INVALID_DATE", normalizedDate.error));
  }

  const asset =
    issues.some((entry) => entry.field === "symbol" || entry.field === "asset_type") ||
    hint === undefined
      ? null
      : normalizeAsset(symbol, hint);
  if (asset === null && hint === "forex" && !issues.some((entry) => entry.field === "symbol")) {
    issues.push(
      issue(
        row.rowNumber,
        "symbol",
        "INVALID_SYMBOL",
        "Forex symbol must contain two three-letter currencies.",
      ),
    );
  }

  if (issues.length > 0 || hint === undefined || asset === null) {
    return { success: false, issues };
  }

  return {
    success: true,
    issues: [],
    data: {
      rowNumber: row.rowNumber,
      originalSymbol: symbol,
      displaySymbol: asset.displaySymbol,
      providerSymbol: asset.providerSymbol,
      shares: rawShares,
      averageCost: rawAverageCost,
      effectiveAt: normalizedDate.value,
      effectiveAtOrigin: normalizedDate.value === null ? "CONFIRMATION_TIME" : "INPUT",
      currency: asset.currency,
      currencyOrigin: "INFERRED",
      assetTypeHint: hint,
      assetType: asset.assetType,
      notesMarkdown: notes,
      enrichmentStatus: "PENDING",
    },
  };
}

export function validateImportRows(
  rows: readonly ParsedCsvRow[],
  options: ValidateImportRowOptions,
): readonly ImportRowValidationResult[] {
  return rows.map((row) => validateImportRow(row, options));
}
