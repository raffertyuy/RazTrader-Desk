export const TABLE_LAYOUT_VERSION = 1 as const;

const TABLE_LAYOUT_KEY_PREFIX = "raztrader-desk:table-layout:v1:";

export interface TableLayoutColumn {
  readonly id: string;
  readonly defaultWidth: number;
  readonly minWidth: number;
  readonly maxWidth: number;
}

export interface TableLayoutStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
  readonly removeItem: (key: string) => void;
}

export type TableWidths = Readonly<Record<string, number>>;

interface StoredTableLayoutV1 {
  readonly version: typeof TABLE_LAYOUT_VERSION;
  readonly widths: Readonly<Record<string, number>>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value) as unknown;
  return prototype === Object.prototype || prototype === null;
}

function validateTableId(tableId: string): string {
  const normalized = tableId.trim();
  if (normalized === "" || normalized.length > 64 || !/^[a-z0-9-]+$/u.test(normalized)) {
    throw new TypeError("Table layout IDs must use 1-64 lowercase letters, digits, or hyphens.");
  }
  return normalized;
}

function validateColumn(column: TableLayoutColumn, seen: Set<string>): void {
  if (column.id.trim() === "" || seen.has(column.id)) {
    throw new TypeError("Table layout column IDs must be non-empty and unique.");
  }
  seen.add(column.id);
  for (const [label, value] of [
    ["minimum", column.minWidth],
    ["default", column.defaultWidth],
    ["maximum", column.maxWidth],
  ] as const) {
    if (!Number.isInteger(value) || value <= 0) {
      throw new TypeError(`Table layout ${label} widths must be positive integers.`);
    }
  }
  if (column.minWidth > column.maxWidth) {
    throw new TypeError("Table layout minimum width must not exceed maximum width.");
  }
  if (column.defaultWidth < column.minWidth || column.defaultWidth > column.maxWidth) {
    throw new TypeError("Table layout default width must be within its declared bounds.");
  }
}

function validatedColumns(columns: readonly TableLayoutColumn[]): readonly TableLayoutColumn[] {
  const seen = new Set<string>();
  for (const column of columns) validateColumn(column, seen);
  return columns;
}

export function tableLayoutStorageKey(tableId: string): string {
  return `${TABLE_LAYOUT_KEY_PREFIX}${validateTableId(tableId)}`;
}

export function browserTableLayoutStorage(): TableLayoutStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function clampTableWidth(column: TableLayoutColumn, width: number): number {
  validateColumn(column, new Set<string>());
  if (!Number.isFinite(width)) return column.defaultWidth;
  return Math.min(column.maxWidth, Math.max(column.minWidth, Math.round(width)));
}

export function defaultTableWidths(
  columns: readonly TableLayoutColumn[],
): Readonly<Record<string, number>> {
  const defaults: Record<string, number> = {};
  for (const column of validatedColumns(columns)) defaults[column.id] = column.defaultWidth;
  return defaults;
}

export function loadTableWidths(
  tableId: string,
  columns: readonly TableLayoutColumn[],
  storage: TableLayoutStorage | null = browserTableLayoutStorage(),
): Readonly<Record<string, number>> {
  const defaults = defaultTableWidths(columns);
  if (storage === null) return defaults;

  let parsed: unknown;
  try {
    const raw = storage.getItem(tableLayoutStorageKey(tableId));
    if (raw === null) return defaults;
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return defaults;
  }
  if (
    !isPlainObject(parsed) ||
    parsed.version !== TABLE_LAYOUT_VERSION ||
    !isPlainObject(parsed.widths)
  ) {
    return defaults;
  }

  const widths: Record<string, number> = { ...defaults };
  for (const column of columns) {
    const storedWidth = parsed.widths[column.id];
    if (
      typeof storedWidth === "number" &&
      Number.isFinite(storedWidth) &&
      Number.isInteger(storedWidth)
    ) {
      widths[column.id] = clampTableWidth(column, storedWidth);
    }
  }
  return widths;
}

export function persistTableWidths(
  tableId: string,
  columns: readonly TableLayoutColumn[],
  widths: TableWidths,
  storage: TableLayoutStorage | null = browserTableLayoutStorage(),
): void {
  const defaults = defaultTableWidths(columns);
  if (storage === null) return;

  const overrides: Record<string, number> = {};
  for (const column of columns) {
    const candidate = widths[column.id];
    const width =
      typeof candidate === "number" ? clampTableWidth(column, candidate) : column.defaultWidth;
    if (width !== defaults[column.id]) overrides[column.id] = width;
  }

  try {
    const key = tableLayoutStorageKey(tableId);
    if (Object.keys(overrides).length === 0) {
      storage.removeItem(key);
      return;
    }
    const stored: StoredTableLayoutV1 = { version: TABLE_LAYOUT_VERSION, widths: overrides };
    storage.setItem(key, JSON.stringify(stored));
  } catch {
    // Browser presentation storage is optional; defaults remain fully usable.
  }
}

export function resetTableWidths(
  tableId: string,
  storage: TableLayoutStorage | null = browserTableLayoutStorage(),
): void {
  if (storage === null) return;
  try {
    storage.removeItem(tableLayoutStorageKey(tableId));
  } catch {
    // Browser presentation storage is optional; in-memory defaults still apply.
  }
}
