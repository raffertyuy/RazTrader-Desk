import Link from "next/link";

import { DataTable, type DataTableColumn, type DataTableStatus } from "@/components/ui/data-table";
import { ChangeValue } from "@/features/market-data/change-value";
import { MissingValue, MoneyValue } from "@/features/market-data/money-value";
import { CompactMarketDataProvenance } from "@/features/market-data/provenance";
import type { CurrentPositionDto } from "@/lib/client/contracts/portfolio";
import { formatQuantity } from "@/lib/presentation/numbers";

import styles from "./portfolio-workspace.module.css";

function exactMoney(value: string | null, currency: string) {
  return value === null ? <MissingValue /> : <MoneyValue value={value} currency={currency} />;
}

function assetMetadataLabel(position: CurrentPositionDto): string {
  if (position.asset.name !== null) return position.asset.name;
  return position.asset.enrichmentStatus === "PENDING"
    ? "Metadata pending"
    : "Metadata unavailable";
}

function ResultValue({
  value,
  percent,
  currency,
}: Readonly<{ value: string | null; percent?: string | null; currency: string }>) {
  return (
    <span className={styles.resultValue}>
      <ChangeValue value={value} percent={percent} currency={currency} />
    </span>
  );
}

const columns: readonly DataTableColumn<CurrentPositionDto>[] = [
  {
    id: "asset",
    header: "Position",
    pinned: "start",
    rowHeader: true,
    defaultWidth: 220,
    minWidth: 170,
    maxWidth: 340,
    resizable: true,
    cell: (row) => (
      <Link className={styles.identity} href={`/portfolio/${row.asset.id}`}>
        <strong>{row.asset.displaySymbol}</strong>
        <span title={assetMetadataLabel(row)}>{assetMetadataLabel(row)}</span>
      </Link>
    ),
  },
  {
    id: "quantity",
    header: "Quantity",
    align: "numeric",
    defaultWidth: 104,
    minWidth: 88,
    maxWidth: 160,
    resizable: true,
    cell: (row) => formatQuantity(row.quantity),
  },
  {
    id: "averageCost",
    header: "Average cost",
    align: "numeric",
    defaultWidth: 136,
    minWidth: 112,
    maxWidth: 200,
    resizable: true,
    cell: (row) => (
      <MoneyValue
        value={row.averageUnitCost}
        currency={row.currency}
        kind="price"
        assetType={row.asset.assetType}
      />
    ),
  },
  {
    id: "price",
    header: "Last price",
    align: "numeric",
    defaultWidth: 128,
    minWidth: 108,
    maxWidth: 190,
    resizable: true,
    cell: (row) =>
      row.currentPrice === null ? (
        <MissingValue />
      ) : (
        <MoneyValue
          value={row.currentPrice}
          currency={row.currency}
          kind="price"
          assetType={row.asset.assetType}
        />
      ),
  },
  {
    id: "basis",
    header: "Cost basis",
    align: "numeric",
    defaultWidth: 136,
    minWidth: 112,
    maxWidth: 210,
    resizable: true,
    cell: (row) => <MoneyValue value={row.costBasis} currency={row.currency} />,
  },
  {
    id: "marketValue",
    header: "Market value",
    align: "numeric",
    defaultWidth: 144,
    minWidth: 116,
    maxWidth: 220,
    resizable: true,
    cell: (row) => exactMoney(row.marketValue, row.currency),
  },
  {
    id: "realized",
    header: "Realized",
    align: "numeric",
    defaultWidth: 168,
    minWidth: 136,
    maxWidth: 250,
    resizable: true,
    cell: (row) => <ResultValue value={row.realizedResult} currency={row.currency} />,
  },
  {
    id: "unrealized",
    header: "Unrealized",
    align: "numeric",
    defaultWidth: 228,
    minWidth: 176,
    maxWidth: 320,
    resizable: true,
    cell: (row) => (
      <ResultValue
        value={row.unrealizedResult}
        percent={row.unrealizedResultPercent}
        currency={row.currency}
      />
    ),
  },
  {
    id: "daily",
    header: "Daily movement",
    align: "numeric",
    defaultWidth: 176,
    minWidth: 144,
    maxWidth: 260,
    resizable: true,
    cell: (row) => <ResultValue value={row.dailyMovement} currency={row.currency} />,
  },
  {
    id: "currency",
    header: "Currency",
    defaultWidth: 88,
    minWidth: 76,
    maxWidth: 120,
    resizable: true,
    cell: (row) => row.currency,
  },
  {
    id: "freshness",
    header: "Freshness",
    defaultWidth: 360,
    minWidth: 260,
    maxWidth: 540,
    resizable: true,
    cell: (row) => (
      <CompactMarketDataProvenance className={styles.freshness} cache={row.quote.cache} />
    ),
  },
];

export function PositionsTable({
  positions,
  status,
}: Readonly<{
  positions: readonly CurrentPositionDto[];
  status?: DataTableStatus;
}>) {
  return (
    <DataTable
      caption="Current portfolio positions"
      tableId="portfolio-positions"
      columns={columns}
      rows={positions}
      getRowKey={(row) => row.asset.id}
      getRowLabel={(row) => row.asset.displaySymbol}
      renderRowActions={(row) => (
        <Link
          className={styles.openPosition}
          href={`/portfolio/${row.asset.id}`}
          aria-label={`Open ${row.asset.displaySymbol} position`}
        >
          Open
        </Link>
      )}
      status={status}
      emptyMessage="No open positions. Import or record a first ledger event."
      scrollHint="Scroll horizontally or focus the table and use arrow keys for later columns, including Freshness; Position and Actions stay pinned."
    />
  );
}
