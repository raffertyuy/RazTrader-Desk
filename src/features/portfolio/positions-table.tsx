import Link from "next/link";

import { DataTable, type DataTableColumn, type DataTableStatus } from "@/components/ui/data-table";
import { MissingValue, MoneyValue } from "@/features/market-data/money-value";
import { CompactMarketDataProvenance } from "@/features/market-data/provenance";
import type { CurrentPositionDto } from "@/lib/client/contracts/portfolio";

import styles from "./portfolio-workspace.module.css";

function exactMoney(value: string | null, currency: string) {
  return value === null ? <MissingValue /> : <MoneyValue value={value} currency={currency} />;
}

function UnrealizedValue({ position }: Readonly<{ position: CurrentPositionDto }>) {
  return (
    <span className={styles.unrealizedValue}>
      {exactMoney(position.unrealizedResult, position.currency)}
      {position.unrealizedResultPercent === null ? (
        <MissingValue />
      ) : (
        <span>{position.unrealizedResultPercent}%</span>
      )}
    </span>
  );
}

const columns: readonly DataTableColumn<CurrentPositionDto>[] = [
  {
    id: "asset",
    header: "Position",
    pinned: "start",
    rowHeader: true,
    cell: (row) => (
      <Link className={styles.identity} href={`/portfolio/${row.asset.id}`}>
        <strong>{row.asset.displaySymbol}</strong>
        <span>{row.asset.name ?? "Name unavailable"}</span>
      </Link>
    ),
  },
  { id: "quantity", header: "Quantity", align: "numeric", cell: (row) => row.quantity },
  {
    id: "averageCost",
    header: "Average cost",
    align: "numeric",
    cell: (row) => <MoneyValue value={row.averageUnitCost} currency={row.currency} />,
  },
  {
    id: "price",
    header: "Last price",
    align: "numeric",
    cell: (row) => exactMoney(row.currentPrice, row.currency),
  },
  {
    id: "basis",
    header: "Cost basis",
    align: "numeric",
    cell: (row) => <MoneyValue value={row.costBasis} currency={row.currency} />,
  },
  {
    id: "marketValue",
    header: "Market value",
    align: "numeric",
    cell: (row) => exactMoney(row.marketValue, row.currency),
  },
  {
    id: "realized",
    header: "Realized",
    align: "numeric",
    cell: (row) => <MoneyValue value={row.realizedResult} currency={row.currency} />,
  },
  {
    id: "unrealized",
    header: "Unrealized",
    align: "numeric",
    cell: (row) => <UnrealizedValue position={row} />,
  },
  { id: "currency", header: "Currency", cell: (row) => row.currency },
  {
    id: "freshness",
    header: "Freshness",
    cell: (row) => <CompactMarketDataProvenance cache={row.quote.cache} />,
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
      scrollHint="Scroll horizontally or focus the table and use arrow keys for later columns; Position and Actions stay pinned."
    />
  );
}
