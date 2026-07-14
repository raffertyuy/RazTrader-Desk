"use client";

import { Info, Trash2 } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  DataTable,
  DataTableValue,
  type DataTableColumn,
  type DataTableSort,
  type DataTableStatus,
} from "@/components/ui/data-table";
import type { AssetType, WatchlistItemDto } from "@/lib/client/contracts/market-data";
import { formatPercent, formatPrice } from "@/lib/presentation/numbers";
import { CompactMarketDataProvenance } from "@/features/market-data/provenance";

import styles from "./watchlist-workspace.module.css";

function displayedPrice(
  value: string | null | undefined,
  currency: string,
  assetType: AssetType,
): string | null {
  return value === null || value === undefined
    ? null
    : `${formatPrice(value, { assetType, currency })} ${currency}`;
}

function signedChange(
  value: string | null | undefined,
  percent: string | null | undefined,
  currency: string,
  assetType: AssetType,
) {
  if (value === null || value === undefined) return <DataTableValue value={null} />;
  const negative = value.startsWith("-");
  const neutral = /^[-+]?0(?:\.0+)?$/u.test(value);
  const direction = neutral ? "● unchanged" : negative ? "▼ loss" : "▲ gain";
  return (
    <span className={neutral ? styles.neutral : negative ? styles.loss : styles.gain}>
      {direction} {formatPrice(value, { assetType, currency })}
      {percent === null || percent === undefined ? "" : ` (${formatPercent(percent)}%)`}
    </span>
  );
}

function assetMetadataLabel(row: WatchlistItemDto): string {
  if (row.asset.name !== null) return row.asset.name;
  return row.asset.enrichmentStatus === "PENDING" ? "Metadata pending" : "Metadata unavailable";
}

const columns: readonly DataTableColumn<WatchlistItemDto>[] = [
  {
    id: "symbol",
    header: "Asset",
    sortable: true,
    sortLabel: "asset symbol",
    pinned: "start",
    rowHeader: true,
    defaultWidth: 220,
    minWidth: 170,
    maxWidth: 340,
    resizable: true,
    cell: (row) => (
      <Link className={styles.identity} href={`/watchlist/${row.asset.id}`}>
        <strong>{row.asset.displaySymbol}</strong>
        <span title={assetMetadataLabel(row)}>{assetMetadataLabel(row)}</span>
      </Link>
    ),
  },
  {
    id: "market",
    header: "Market",
    defaultWidth: 112,
    minWidth: 88,
    maxWidth: 180,
    resizable: true,
    cell: (row) => (
      <span title={row.asset.exchangeName ?? undefined}>
        {row.asset.exchangeCode ?? row.asset.assetType.replaceAll("_", " ")}
      </span>
    ),
  },
  {
    id: "currency",
    header: "Currency",
    defaultWidth: 88,
    minWidth: 72,
    maxWidth: 120,
    resizable: true,
    cell: (row) => row.asset.nativeCurrency,
  },
  {
    id: "price",
    header: "Last price",
    align: "numeric",
    defaultWidth: 128,
    minWidth: 104,
    maxWidth: 184,
    resizable: true,
    cell: (row) => (
      <DataTableValue
        value={displayedPrice(
          row.quote.data?.regularMarketPrice,
          row.asset.nativeCurrency,
          row.asset.assetType,
        )}
      />
    ),
  },
  {
    id: "regularChange",
    header: "Regular move",
    align: "numeric",
    defaultWidth: 168,
    minWidth: 136,
    maxWidth: 240,
    resizable: true,
    cell: (row) =>
      signedChange(
        row.quote.data?.regularMarketChange,
        row.quote.data?.regularMarketChangePercent,
        row.asset.nativeCurrency,
        row.asset.assetType,
      ),
  },
  {
    id: "extended",
    header: "Extended",
    align: "numeric",
    defaultWidth: 168,
    minWidth: 136,
    maxWidth: 240,
    resizable: true,
    cell: (row) =>
      row.quote.data?.extended === null || row.quote.data?.extended === undefined ? (
        <span aria-label="Not applicable">—</span>
      ) : (
        signedChange(
          row.quote.data.extended.change,
          row.quote.data.extended.changePercent,
          row.asset.nativeCurrency,
          row.asset.assetType,
        )
      ),
  },
  {
    id: "dataStatus",
    header: "Data status",
    defaultWidth: 320,
    minWidth: 240,
    maxWidth: 440,
    resizable: true,
    cell: (row) => (
      <div className={styles.dataStatus}>
        <CompactMarketDataProvenance className={styles.dataStatusContent} cache={row.quote.cache} />
      </div>
    ),
  },
];

export interface WatchlistTableProps {
  readonly rows: readonly WatchlistItemDto[];
  readonly sort: DataTableSort;
  readonly status?: DataTableStatus;
  readonly removingAssetId: string | null;
  readonly reorderPending: boolean;
  readonly onSortChange: (sort: DataTableSort) => void;
  readonly onMove: (row: WatchlistItemDto, offset: -1 | 1) => Promise<void>;
  readonly onInspect: (row: WatchlistItemDto, trigger: HTMLButtonElement) => void;
  readonly onRemove: (row: WatchlistItemDto) => void;
}

export function WatchlistTable({
  rows,
  sort,
  status,
  removingAssetId,
  reorderPending,
  onSortChange,
  onMove,
  onInspect,
  onRemove,
}: WatchlistTableProps) {
  return (
    <DataTable
      caption="Watchlist comparison"
      tableId="watchlist"
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.asset.id}
      getRowLabel={(row) => row.asset.displaySymbol}
      sort={sort.columnId === "symbol" ? sort : undefined}
      onSortChange={onSortChange}
      status={status}
      emptyMessage="Your Watchlist is empty. Find an asset to begin."
      scrollHint="Scroll horizontally or focus the table and use arrow keys for later columns; Asset stays pinned left and Actions stay pinned right."
      onMoveRow={sort.columnId === "manual" ? onMove : undefined}
      reorderPending={reorderPending}
      renderRowActions={(row) => (
        <>
          <Button
            variant="quiet"
            size="compact"
            aria-label={`Inspect ${row.asset.displaySymbol} market details`}
            onClick={(event) => onInspect(row, event.currentTarget)}
          >
            <Info size={15} aria-hidden="true" />
          </Button>
          <Button
            variant="quiet"
            size="compact"
            disabled={removingAssetId !== null || reorderPending}
            aria-label={`Remove ${row.asset.displaySymbol} from Watchlist`}
            onClick={() => onRemove(row)}
          >
            <Trash2 size={15} aria-hidden="true" />
          </Button>
        </>
      )}
    />
  );
}
