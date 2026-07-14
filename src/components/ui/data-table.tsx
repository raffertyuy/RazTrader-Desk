"use client";

import { useId, useState, type Key, type ReactNode } from "react";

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
  readonly width?: "compact" | "wide";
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
  readonly columns: readonly DataTableColumn<Row>[];
  readonly rows: readonly Row[];
  readonly getRowKey: (row: Row) => Key;
  readonly getRowLabel: (row: Row) => string;
  readonly renderRowActions?: (row: Row, rowIndex: number) => ReactNode;
  readonly sort?: DataTableSort;
  readonly onSortChange?: (sort: DataTableSort) => void;
  readonly status?: DataTableStatus;
  readonly emptyMessage?: string;
  readonly onMoveRow?: (row: Row, offset: -1 | 1) => void;
  readonly scrollHint?: string;
}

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

function columnClassName<Row>(column: DataTableColumn<Row>, header = false): string {
  return classNames(
    header ? styles.headerCell : styles.cell,
    column.align === "numeric" && styles.numeric,
    column.align === "center" && styles.center,
    column.pinned === "start" && styles.pinnedStart,
    column.pinned === "end" && styles.pinnedEnd,
    column.width === "compact" && styles.columnCompact,
    column.width === "wide" && styles.columnWide,
  );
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
    <span className={styles.fullValue} title={value} aria-label={value} tabIndex={0}>
      {value}
    </span>
  );
}

export function DataTable<Row>({
  caption,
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
  scrollHint,
}: Readonly<DataTableProps<Row>>) {
  const scrollHintId = useId();
  const [reorderAnnouncement, setReorderAnnouncement] = useState("");
  const hasActionColumn = renderRowActions !== undefined || onMoveRow !== undefined;
  const columnSpan = columns.length + (hasActionColumn ? 1 : 0);
  const effectiveStatus: DataTableStatus =
    status ?? (rows.length === 0 ? { kind: "empty", message: emptyMessage } : { kind: "ready" });

  const moveRow = (row: Row, rowIndex: number, offset: -1 | 1) => {
    onMoveRow?.(row, offset);
    setReorderAnnouncement(`${getRowLabel(row)} moved to position ${rowIndex + offset + 1}.`);
  };

  return (
    <div
      className={classNames(
        styles.tableFrame,
        scrollHint !== undefined && styles.tableFrameWithHint,
        onMoveRow !== undefined && styles.tableFrameWideActions,
      )}
    >
      {scrollHint === undefined ? null : (
        <p className={styles.scrollHint} id={scrollHintId}>
          {scrollHint}
        </p>
      )}
      <div
        className={styles.scrollRegion}
        role="region"
        aria-label={`${caption} table`}
        aria-describedby={scrollHint === undefined ? undefined : scrollHintId}
        tabIndex={0}
      >
        <table className={styles.table}>
          <caption className={styles.caption}>{caption}</caption>
          <thead>
            <tr>
              {columns.map((column) => {
                const activeSort = sort?.columnId === column.id ? sort : undefined;
                const nextDirection: DataTableSortDirection =
                  activeSort?.direction === "ascending" ? "descending" : "ascending";
                const label = headerLabel(column);

                return (
                  <th
                    key={column.id}
                    className={columnClassName(column, true)}
                    scope="col"
                    aria-sort={column.sortable ? activeSort?.direction : undefined}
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
                      <th key={column.id} className={columnClassName(column)} scope="row">
                        {contents}
                      </th>
                    ) : (
                      <td key={column.id} className={columnClassName(column)}>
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
                              disabled={rowIndex === 0}
                              onClick={() => moveRow(row, rowIndex, -1)}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${getRowLabel(row)} down`}
                              disabled={rowIndex === rows.length - 1}
                              onClick={() => moveRow(row, rowIndex, 1)}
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
    </div>
  );
}
