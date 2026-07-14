"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Key,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

import {
  clampTableWidth,
  defaultTableWidths,
  loadTableWidths,
  persistTableWidths,
  resetTableWidths,
  type TableLayoutColumn,
  type TableWidths,
} from "./table-layout";
import styles from "./data-table.module.css";

export type DataTableSortDirection = "ascending" | "descending";

export interface DataTableSort {
  readonly columnId: string;
  readonly direction: DataTableSortDirection;
}

export interface DataTableColumn<Row> {
  readonly id: string;
  readonly header: ReactNode;
  readonly cell: (row: Row, rowIndex: number) => ReactNode;
  readonly align?: "start" | "center" | "numeric";
  readonly pinned?: "start" | "end";
  /** Legacy intrinsic-size hint for tables that do not opt into a persisted layout. */
  readonly width?: "compact" | "wide";
  readonly defaultWidth?: number;
  readonly minWidth?: number;
  readonly maxWidth?: number;
  readonly resizable?: boolean;
  readonly rowHeader?: boolean;
  readonly sortable?: boolean;
  readonly sortLabel?: string;
}

export type DataTableStatus =
  | { readonly kind: "ready" }
  | { readonly kind: "loading"; readonly label: string }
  | { readonly kind: "empty"; readonly message: string }
  | {
      readonly kind: "error";
      readonly message: string;
      readonly onRetry?: () => void;
    };

export interface DataTableProps<Row> {
  readonly caption: string;
  readonly tableId?: string;
  readonly columns: readonly DataTableColumn<Row>[];
  readonly rows: readonly Row[];
  readonly getRowKey: (row: Row) => Key;
  readonly getRowLabel: (row: Row) => string;
  readonly renderRowActions?: (row: Row, rowIndex: number) => ReactNode;
  readonly sort?: DataTableSort;
  readonly onSortChange?: (sort: DataTableSort) => void;
  readonly status?: DataTableStatus;
  readonly emptyMessage?: string;
  readonly onMoveRow?: (row: Row, offset: -1 | 1) => Promise<void>;
  readonly reorderPending?: boolean;
  readonly scrollHint?: string;
}

interface PointerResize {
  readonly column: TableLayoutColumn;
  readonly label: string;
  readonly pointerId: number;
  readonly startWidth: number;
  readonly startX: number;
}

type CustomProperties = CSSProperties & {
  readonly "--data-table-sticky-offset"?: string;
  readonly "--data-table-width"?: string;
};

const ACTION_WIDTH = 104;
const REORDER_ACTION_WIDTH = 176;

function classNames(...names: Array<string | false | undefined>): string {
  return names.filter(Boolean).join(" ");
}

function headerLabel<Row>(column: DataTableColumn<Row>): string {
  if (column.sortLabel !== undefined) return column.sortLabel;
  if (typeof column.header === "string" || typeof column.header === "number") {
    return String(column.header);
  }
  return column.id;
}

function columnClassName<Row>(
  column: DataTableColumn<Row>,
  header = false,
  configured = false,
): string {
  return classNames(
    header ? styles.headerCell : styles.cell,
    column.align === "numeric" && styles.numeric,
    column.align === "center" && styles.center,
    column.pinned === "start" && styles.pinnedStart,
    column.pinned === "end" && styles.pinnedEnd,
    !configured && column.width === "compact" && styles.columnCompact,
    !configured && column.width === "wide" && styles.columnWide,
    header && configured && column.resizable === true && styles.resizableHeader,
  );
}

function configuredColumns<Row>(
  tableId: string | undefined,
  columns: readonly DataTableColumn<Row>[],
): readonly TableLayoutColumn[] | null {
  if (tableId === undefined) return null;
  return columns.map((column) => {
    if (
      column.defaultWidth === undefined ||
      column.minWidth === undefined ||
      column.maxWidth === undefined
    ) {
      throw new TypeError(
        `Customizable table ${tableId} must declare default, minimum, and maximum widths for ${column.id}.`,
      );
    }
    return {
      id: column.id,
      defaultWidth: column.defaultWidth,
      minWidth: column.minWidth,
      maxWidth: column.maxWidth,
    };
  });
}

function stickyOffsets<Row>(
  columns: readonly DataTableColumn<Row>[],
  widths: TableWidths,
  actionWidth: number,
): Readonly<Record<string, number>> {
  const offsets: Record<string, number> = {};
  let start = 0;
  for (const column of columns) {
    if (column.pinned !== "start") continue;
    offsets[column.id] = start;
    start += widths[column.id] ?? 0;
  }

  let end = actionWidth;
  for (const column of columns.toReversed()) {
    if (column.pinned !== "end") continue;
    offsets[column.id] = end;
    end += widths[column.id] ?? 0;
  }
  return offsets;
}

export function DataTableValue({ value }: Readonly<{ value: string | null | undefined }>) {
  if (value === null || value === undefined) {
    return (
      <span className={styles.unavailable} aria-label="Unavailable">
        —
      </span>
    );
  }

  return (
    <span className={styles.fullValue} title={value}>
      {value}
    </span>
  );
}

export function DataTable<Row>({
  caption,
  tableId,
  columns,
  rows,
  getRowKey,
  getRowLabel,
  renderRowActions,
  sort,
  onSortChange,
  status,
  emptyMessage = "No rows to display.",
  onMoveRow,
  reorderPending = false,
  scrollHint,
}: Readonly<DataTableProps<Row>>) {
  const scrollHintId = useId();
  const [reorderAnnouncement, setReorderAnnouncement] = useState("");
  const [widthAnnouncement, setWidthAnnouncement] = useState("");
  const [movePending, setMovePending] = useState(false);
  const movePendingRef = useRef(false);
  const pointerResizeRef = useRef<PointerResize | null>(null);
  const layoutColumns = useMemo(() => configuredColumns(tableId, columns), [columns, tableId]);
  const defaults = useMemo(
    () => (layoutColumns === null ? {} : defaultTableWidths(layoutColumns)),
    [layoutColumns],
  );
  const [widths, setWidths] = useState<Readonly<Record<string, number>>>(defaults);
  const widthsRef = useRef(widths);
  const configured = tableId !== undefined && layoutColumns !== null;
  const hasActionColumn = renderRowActions !== undefined || onMoveRow !== undefined;
  const actionWidth = hasActionColumn
    ? onMoveRow === undefined
      ? ACTION_WIDTH
      : REORDER_ACTION_WIDTH
    : 0;
  const columnSpan = columns.length + (hasActionColumn ? 1 : 0);
  const effectiveStatus: DataTableStatus =
    status ?? (rows.length === 0 ? { kind: "empty", message: emptyMessage } : { kind: "ready" });

  useEffect(() => {
    let cancelled = false;
    const next =
      tableId === undefined || layoutColumns === null
        ? {}
        : loadTableWidths(tableId, layoutColumns);
    queueMicrotask(() => {
      if (cancelled) return;
      widthsRef.current = next;
      setWidths(next);
    });
    return () => {
      cancelled = true;
    };
  }, [layoutColumns, tableId]);

  const applyWidth = (column: TableLayoutColumn, requestedWidth: number): number => {
    const width = clampTableWidth(column, requestedWidth);
    if (widthsRef.current[column.id] === width) return width;
    const next = { ...widthsRef.current, [column.id]: width };
    widthsRef.current = next;
    setWidths(next);
    return width;
  };

  const persistWidths = (label: string, width: number) => {
    if (tableId === undefined || layoutColumns === null) return;
    persistTableWidths(tableId, layoutColumns, widthsRef.current);
    setWidthAnnouncement(`${label} width ${width} pixels.`);
  };

  const restoreColumn = (column: TableLayoutColumn, label: string) => {
    const width = applyWidth(column, column.defaultWidth);
    persistWidths(label, width);
  };

  const resizeWithKeyboard = (
    event: KeyboardEvent<HTMLSpanElement>,
    column: TableLayoutColumn,
    label: string,
  ) => {
    if (event.key === "Home") {
      event.preventDefault();
      restoreColumn(column, label);
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.shiftKey ? 32 : 8;
    const direction = event.key === "ArrowLeft" ? -1 : 1;
    const width = applyWidth(
      column,
      (widthsRef.current[column.id] ?? column.defaultWidth) + direction * step,
    );
    persistWidths(label, width);
  };

  const beginPointerResize = (
    event: PointerEvent<HTMLSpanElement>,
    column: TableLayoutColumn,
    label: string,
  ) => {
    if (event.button !== 0) return;
    event.preventDefault();
    pointerResizeRef.current = {
      column,
      label,
      pointerId: event.pointerId,
      startWidth: widthsRef.current[column.id] ?? column.defaultWidth,
      startX: event.clientX,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const continuePointerResize = (event: PointerEvent<HTMLSpanElement>) => {
    const resize = pointerResizeRef.current;
    if (resize === null || resize.pointerId !== event.pointerId) return;
    applyWidth(resize.column, resize.startWidth + event.clientX - resize.startX);
  };

  const finishPointerResize = (event: PointerEvent<HTMLSpanElement>) => {
    const resize = pointerResizeRef.current;
    if (resize === null || resize.pointerId !== event.pointerId) return;
    const width = applyWidth(resize.column, resize.startWidth + event.clientX - resize.startX);
    pointerResizeRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    persistWidths(resize.label, width);
  };

  const cancelPointerResize = (event: PointerEvent<HTMLSpanElement>) => {
    const resize = pointerResizeRef.current;
    if (resize === null || resize.pointerId !== event.pointerId) return;
    pointerResizeRef.current = null;
    applyWidth(resize.column, resize.startWidth);
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const resetWidths = () => {
    if (tableId === undefined || layoutColumns === null) return;
    const next = defaultTableWidths(layoutColumns);
    widthsRef.current = next;
    setWidths(next);
    resetTableWidths(tableId);
    setWidthAnnouncement("Column widths reset to defaults.");
  };

  const moveRow = async (row: Row, rowIndex: number, offset: -1 | 1) => {
    if (onMoveRow === undefined || reorderPending || movePendingRef.current) return;
    movePendingRef.current = true;
    setMovePending(true);
    setReorderAnnouncement("");
    try {
      await onMoveRow(row, offset);
      setReorderAnnouncement(`${getRowLabel(row)} moved to position ${rowIndex + offset + 1}.`);
    } catch {
      // The owning workflow renders its bounded failure and recovery guidance.
    } finally {
      movePendingRef.current = false;
      setMovePending(false);
    }
  };

  const hasOverrides =
    configured &&
    layoutColumns.some(
      (column) => (widths[column.id] ?? column.defaultWidth) !== column.defaultWidth,
    );
  const offsets = configured ? stickyOffsets(columns, widths, actionWidth) : {};
  const declaredTableWidth = configured
    ? columns.reduce((sum, column) => sum + (widths[column.id] ?? column.defaultWidth ?? 0), 0) +
      actionWidth
    : 0;
  const tableStyle: CustomProperties | undefined = configured
    ? { "--data-table-width": `${declaredTableWidth}px` }
    : undefined;
  const columnStyle = (column: DataTableColumn<Row>): CustomProperties | undefined => {
    const offset = offsets[column.id];
    return offset === undefined ? undefined : { "--data-table-sticky-offset": `${offset}px` };
  };
  const controlsVisible = scrollHint !== undefined || configured;
  const movesDisabled = reorderPending || movePending;

  return (
    <div
      className={classNames(
        styles.tableFrame,
        controlsVisible && styles.tableFrameWithControls,
        onMoveRow !== undefined && styles.tableFrameWideActions,
      )}
    >
      {controlsVisible ? (
        <div className={styles.tableControls}>
          {scrollHint === undefined ? <span /> : <p id={scrollHintId}>{scrollHint}</p>}
          {configured ? (
            <button type="button" disabled={!hasOverrides} onClick={resetWidths}>
              Reset column widths
            </button>
          ) : null}
        </div>
      ) : null}
      <div
        className={styles.scrollRegion}
        role="region"
        aria-label={`${caption} scrollable table`}
        aria-describedby={scrollHint === undefined ? undefined : scrollHintId}
        tabIndex={0}
      >
        <table
          className={classNames(styles.table, configured && styles.tableConfigured)}
          style={tableStyle}
        >
          <caption className={styles.caption}>{caption}</caption>
          {configured ? (
            <colgroup>
              {columns.map((column) => (
                <col key={column.id} style={{ width: `${widths[column.id]}px` }} />
              ))}
              {hasActionColumn ? <col style={{ width: `${actionWidth}px` }} /> : null}
            </colgroup>
          ) : null}
          <thead>
            <tr>
              {columns.map((column) => {
                const activeSort = sort?.columnId === column.id ? sort : undefined;
                const nextDirection: DataTableSortDirection =
                  activeSort?.direction === "ascending" ? "descending" : "ascending";
                const label = headerLabel(column);
                const layoutColumn = layoutColumns?.find((candidate) => candidate.id === column.id);
                const width =
                  layoutColumn === undefined
                    ? undefined
                    : (widths[column.id] ?? layoutColumn.defaultWidth);

                return (
                  <th
                    key={column.id}
                    className={columnClassName(column, true, configured)}
                    style={columnStyle(column)}
                    scope="col"
                    aria-sort={column.sortable ? (activeSort?.direction ?? "none") : undefined}
                  >
                    {column.sortable ? (
                      <button
                        className={styles.sortButton}
                        type="button"
                        aria-label={`Sort by ${label} ${nextDirection}`}
                        onClick={() =>
                          onSortChange?.({ columnId: column.id, direction: nextDirection })
                        }
                      >
                        <span>{column.header}</span>
                        <span className={styles.sortIndicator} aria-hidden="true">
                          {activeSort?.direction === "ascending"
                            ? "↑"
                            : activeSort?.direction === "descending"
                              ? "↓"
                              : "↕"}
                        </span>
                      </button>
                    ) : (
                      column.header
                    )}
                    {layoutColumn === undefined || column.resizable !== true ? null : (
                      <span
                        className={styles.resizeHandle}
                        role="separator"
                        aria-label={`Resize ${label} column`}
                        aria-orientation="vertical"
                        aria-valuemin={layoutColumn.minWidth}
                        aria-valuemax={layoutColumn.maxWidth}
                        aria-valuenow={width}
                        tabIndex={0}
                        onDoubleClick={() => restoreColumn(layoutColumn, label)}
                        onKeyDown={(event) => resizeWithKeyboard(event, layoutColumn, label)}
                        onPointerDown={(event) => beginPointerResize(event, layoutColumn, label)}
                        onPointerMove={continuePointerResize}
                        onPointerUp={finishPointerResize}
                        onPointerCancel={cancelPointerResize}
                      />
                    )}
                  </th>
                );
              })}
              {hasActionColumn ? (
                <th className={classNames(styles.headerCell, styles.actionColumn)} scope="col">
                  Actions
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {effectiveStatus.kind === "loading" ? (
              <tr>
                <td className={styles.statusCell} colSpan={columnSpan}>
                  <div role="status" aria-live="polite">
                    {effectiveStatus.label}
                  </div>
                </td>
              </tr>
            ) : effectiveStatus.kind === "error" ? (
              <tr>
                <td className={styles.statusCell} colSpan={columnSpan}>
                  <div className={styles.error} role="alert">
                    <span>{effectiveStatus.message}</span>
                    {effectiveStatus.onRetry === undefined ? null : (
                      <button type="button" onClick={effectiveStatus.onRetry}>
                        Try again
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : effectiveStatus.kind === "empty" ? (
              <tr>
                <td className={styles.statusCell} colSpan={columnSpan}>
                  {effectiveStatus.message}
                </td>
              </tr>
            ) : (
              rows.map((row, rowIndex) => (
                <tr key={getRowKey(row)} className={styles.row}>
                  {columns.map((column, columnIndex) => {
                    const contents = column.cell(row, rowIndex);
                    const isRowHeader = column.rowHeader ?? columnIndex === 0;
                    return isRowHeader ? (
                      <th
                        key={column.id}
                        className={columnClassName(column, false, configured)}
                        style={columnStyle(column)}
                        scope="row"
                      >
                        {contents}
                      </th>
                    ) : (
                      <td
                        key={column.id}
                        className={columnClassName(column, false, configured)}
                        style={columnStyle(column)}
                      >
                        {contents}
                      </td>
                    );
                  })}
                  {hasActionColumn ? (
                    <td className={classNames(styles.cell, styles.actionColumn)}>
                      <div className={styles.actions}>
                        {onMoveRow === undefined ? null : (
                          <span className={styles.reorderActions}>
                            <button
                              type="button"
                              aria-label={`Move ${getRowLabel(row)} up`}
                              disabled={movesDisabled || rowIndex === 0}
                              onClick={() => void moveRow(row, rowIndex, -1)}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${getRowLabel(row)} down`}
                              disabled={movesDisabled || rowIndex === rows.length - 1}
                              onClick={() => void moveRow(row, rowIndex, 1)}
                            >
                              ↓
                            </button>
                          </span>
                        )}
                        {renderRowActions?.(row, rowIndex)}
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {reorderAnnouncement === "" ? null : (
        <p className={styles.visuallyHidden} role="status" aria-live="polite" aria-atomic="true">
          {reorderAnnouncement}
        </p>
      )}
      {widthAnnouncement === "" ? null : (
        <p className={styles.visuallyHidden} role="status" aria-live="polite" aria-atomic="true">
          {widthAnnouncement}
        </p>
      )}
    </div>
  );
}
