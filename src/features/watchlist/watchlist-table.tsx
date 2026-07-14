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
import type { WatchlistItemDto } from "@/lib/client/contracts/market-data";
import {
  CompactMarketDataProvenance,
  MarketDataTimestamp,
} from "@/features/market-data/provenance";

import styles from "./watchlist-workspace.module.css";

function exactMoney(value: string | null | undefined, currency: string): string | null {
  return value === null || value === undefined ? null : `${value} ${currency}`;
}

function signedChange(value: string | null | undefined, percent: string | null | undefined) {
  if (value === null || value === undefined) return <DataTableValue value={null} />;
  const negative = value.startsWith("-");
  const neutral = /^[-+]?0(?:\.0+)?$/u.test(value);
  const direction = neutral ? "● unchanged" : negative ? "▼ loss" : "▲ gain";
  return (
    <span className={neutral ? styles.neutral : negative ? styles.loss : styles.gain}>
      {direction} {value}
      {percent === null || percent === undefined ? "" : ` (${percent}%)`}
    </span>
  );
}

export interface WatchlistTableProps {
  readonly rows: readonly WatchlistItemDto[];
  readonly sort: DataTableSort;
  readonly status?: DataTableStatus;
  readonly removingAssetId: string | null;
  readonly onSortChange: (sort: DataTableSort) => void;
  readonly onMove: (row: WatchlistItemDto, offset: -1 | 1) => void;
  readonly onInspect: (row: WatchlistItemDto, trigger: HTMLButtonElement) => void;
  readonly onRemove: (row: WatchlistItemDto) => void;
}

export function WatchlistTable({
  rows,
  sort,
  status,
  removingAssetId,
  onSortChange,
  onMove,
  onInspect,
  onRemove,
}: WatchlistTableProps) {
  const columns: readonly DataTableColumn<WatchlistItemDto>[] = [
    {
      id: "symbol",
      header: "Asset",
      sortable: true,
      sortLabel: "asset symbol",
      pinned: "start",
      rowHeader: true,
      cell: (row) => (
        <Link className={styles.identity} href={`/watchlist/${row.asset.id}`}>
          <strong>{row.asset.displaySymbol}</strong>
          <span title={row.asset.name ?? row.asset.providerSymbol}>
            {row.asset.name ?? "Name unavailable"}
          </span>
        </Link>
      ),
    },
    {
      id: "market",
      header: "Market",
      cell: (row) => (
        <span title={row.asset.exchangeName ?? undefined}>
          {row.asset.exchangeCode ?? row.asset.assetType.replaceAll("_", " ")}
        </span>
      ),
    },
    { id: "currency", header: "Currency", cell: (row) => row.asset.nativeCurrency },
    {
      id: "price",
      header: "Last price",
      align: "numeric",
      cell: (row) => (
        <DataTableValue
          value={exactMoney(row.quote.data?.regularMarketPrice, row.asset.nativeCurrency)}
        />
      ),
    },
    {
      id: "regularChange",
      header: "Regular move",
      align: "numeric",
      cell: (row) =>
        signedChange(
          row.quote.data?.regularMarketChange,
          row.quote.data?.regularMarketChangePercent,
        ),
    },
    {
      id: "extended",
      header: "Extended",
      align: "numeric",
      cell: (row) =>
        row.quote.data?.extended === null || row.quote.data?.extended === undefined ? (
          <span aria-label="Not applicable">—</span>
        ) : (
          signedChange(row.quote.data.extended.change, row.quote.data.extended.changePercent)
        ),
    },
    { id: "session", header: "Session", cell: (row) => row.quote.cache.session },
    {
      id: "observed",
      header: "Source observation",
      cell: (row) => (
        <MarketDataTimestamp
          label="Source observation"
          value={row.quote.cache.sourceTimestamp}
          compact
        />
      ),
    },
    {
      id: "freshness",
      header: "Freshness",
      pinned: "end",
      cell: (row) => <CompactMarketDataProvenance cache={row.quote.cache} />,
    },
  ];

  return (
    <DataTable
      caption="Watchlist comparison"
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.asset.id}
      getRowLabel={(row) => row.asset.displaySymbol}
      sort={sort.columnId === "symbol" ? sort : undefined}
      onSortChange={onSortChange}
      status={status}
      emptyMessage="Your Watchlist is empty. Find an asset to begin."
      scrollHint="Scroll horizontally or focus the table and use arrow keys for later columns; Asset stays pinned left, while Freshness and Actions stay pinned right."
      onMoveRow={sort.columnId === "manual" ? onMove : undefined}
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
            disabled={removingAssetId !== null}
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
