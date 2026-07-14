"use client";

import { RefreshCw, Search } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type { DataTableSort, DataTableStatus } from "@/components/ui/data-table";
import {
  providerStatusFromCaches,
  useProviderStatusReport,
} from "@/features/market-data/presentation-context";
import { usePreferences } from "@/features/preferences/use-preferences";
import type { WatchlistItemDto } from "@/lib/client/contracts/market-data";

import { useWatchlist } from "./use-watchlist";
import { WatchlistRail } from "./watchlist-rail";
import { WatchlistTable } from "./watchlist-table";
import styles from "./watchlist-workspace.module.css";

type BusyOperation = "refresh" | "reorder" | `remove:${string}` | null;

export function WatchlistWorkspace() {
  const preferences = usePreferences();
  const watchlist = useWatchlist(preferences.data?.watchlistRefreshSeconds);
  const [sort, setSort] = useState<DataTableSort>({ columnId: "manual", direction: "ascending" });
  const [busyOperation, setBusyOperation] = useState<BusyOperation>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [operationError, setOperationError] = useState<string | null>(null);
  const inspectTriggerRef = useRef<HTMLButtonElement | null>(null);
  const reorderLockRef = useRef(false);

  const manualRows = useMemo(() => watchlist.data?.items ?? [], [watchlist.data?.items]);
  const providerStatus = providerStatusFromCaches(manualRows.map((item) => item.quote.cache));
  useProviderStatusReport("watchlist", providerStatus);
  const rows = useMemo(() => {
    const items = [...manualRows];
    if (sort.columnId === "symbol") {
      items.sort((left, right) =>
        left.asset.displaySymbol.localeCompare(right.asset.displaySymbol),
      );
      if (sort.direction === "descending") items.reverse();
    }
    return items;
  }, [manualRows, sort]);
  const selectedItem = manualRows.find((item) => item.asset.id === selectedAssetId) ?? null;

  const run = async (
    operationName: Exclude<BusyOperation, null>,
    operation: () => Promise<void>,
    completion: string,
  ) => {
    setBusyOperation(operationName);
    setMessage("");
    setOperationError(null);
    try {
      await operation();
      if (completion !== "") setMessage(completion);
    } catch (caught) {
      setOperationError(caught instanceof Error ? caught.message : "The local operation failed.");
    } finally {
      setBusyOperation(null);
    }
  };

  const move = async (row: WatchlistItemDto, offset: -1 | 1): Promise<void> => {
    if (reorderLockRef.current) return;
    const manual = [...manualRows];
    const currentIndex = manual.findIndex((item) => item.asset.id === row.asset.id);
    const targetIndex = currentIndex + offset;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= manual.length) return;
    [manual[currentIndex], manual[targetIndex]] = [manual[targetIndex]!, manual[currentIndex]!];
    reorderLockRef.current = true;
    setBusyOperation("reorder");
    setMessage("");
    setOperationError(null);
    try {
      await watchlist.reorder(manual.map((item) => item.asset.id));
    } catch (caught) {
      setOperationError(caught instanceof Error ? caught.message : "The Watchlist move failed.");
      throw caught;
    } finally {
      reorderLockRef.current = false;
      setBusyOperation(null);
    }
  };

  const tableStatus: DataTableStatus | undefined =
    watchlist.isLoading && watchlist.data === undefined
      ? { kind: "loading", label: "Loading your local Watchlist…" }
      : watchlist.error !== undefined && watchlist.data === undefined
        ? {
            kind: "error",
            message: "The local Watchlist could not be read.",
            onRetry: () => void watchlist.mutate(),
          }
        : undefined;
  const refreshing = watchlist.isValidating || busyOperation === "refresh";
  const removingAssetId = busyOperation?.startsWith("remove:")
    ? busyOperation.slice("remove:".length)
    : null;

  const closeMarketContext = () => {
    const inspectTrigger = inspectTriggerRef.current;
    setSelectedAssetId(null);
    inspectTriggerRef.current = null;
    if (inspectTrigger?.isConnected) inspectTrigger.focus();
  };

  return (
    <section className={styles.workspace} aria-labelledby="watchlist-title">
      <header className={styles.heading}>
        <div>
          <p>Market workspace</p>
          <h1 id="watchlist-title">Watchlist</h1>
          <span>Compare native values with source, session, and freshness intact.</span>
        </div>
        <div className={styles.toolbar} aria-label="Watchlist controls">
          {sort.columnId === "manual" ? null : (
            <Button
              variant="quiet"
              disabled={busyOperation !== null}
              onClick={() => setSort({ columnId: "manual", direction: "ascending" })}
            >
              Manual order
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => window.dispatchEvent(new Event("raz:open-asset-search"))}
          >
            <Search size={16} aria-hidden="true" /> Find asset
          </Button>
          <Button
            aria-label="Refresh"
            disabled={refreshing}
            onClick={() => void run("refresh", watchlist.refresh, "Visible quotes refreshed.")}
          >
            <RefreshCw size={16} aria-hidden="true" />
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
      </header>

      <div className={styles.content}>
        <div className={styles.tableArea}>
          <WatchlistTable
            rows={rows}
            sort={sort}
            status={tableStatus}
            removingAssetId={removingAssetId}
            reorderPending={busyOperation === "reorder"}
            onSortChange={setSort}
            onMove={move}
            onInspect={(row, trigger) => {
              inspectTriggerRef.current = trigger;
              setSelectedAssetId(row.asset.id);
            }}
            onRemove={(row) =>
              void run(
                `remove:${row.asset.id}`,
                () => watchlist.remove(row.asset.id),
                `${row.asset.displaySymbol} removed; portfolio history was preserved.`,
              )
            }
          />
        </div>
        <WatchlistRail item={selectedItem} onClose={closeMarketContext} />
      </div>

      {refreshing ? (
        <p className={styles.refreshStatus} role="status" aria-live="polite">
          Refreshing Watchlist quotes; prior values and provenance remain visible.
        </p>
      ) : null}
      {watchlist.error !== undefined && watchlist.data !== undefined ? (
        <p className={styles.refreshError} role="alert">
          The latest Watchlist refresh failed; prior local values remain visible.
        </p>
      ) : null}
      {operationError === null ? null : (
        <p className={styles.refreshError} role="alert">
          {operationError}
        </p>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {message}
      </p>
    </section>
  );
}
