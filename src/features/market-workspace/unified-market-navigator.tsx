"use client";

import { ArrowDown, ArrowUp, ListRestart, RefreshCw, Search, Settings2 } from "lucide-react";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";

import { useMarketWorkspace, type WatchlistSort } from "./market-workspace-context";
import styles from "./market-workspace.module.css";
import {
  PortfolioOverviewNavigatorRow,
  PositionNavigatorRow,
  WatchlistNavigatorRow,
} from "./navigator-rows";

const nextSort: Readonly<Record<WatchlistSort, WatchlistSort>> = {
  manual: "symbolAscending",
  symbolAscending: "symbolDescending",
  symbolDescending: "manual",
};

const sortLabels: Readonly<Record<WatchlistSort, string>> = {
  manual: "Manual order",
  symbolAscending: "Symbol A to Z",
  symbolDescending: "Symbol Z to A",
};

export function UnifiedMarketNavigator() {
  const {
    route,
    watchlist,
    portfolio,
    manualWatchlistItems,
    visibleWatchlistItems,
    watchlistSort,
    manageOrder,
    busyOperation,
    operationError,
    setWatchlistSort,
    setManageOrder,
    refreshWatchlist,
    removeFromWatchlist,
    moveWatchlistItem,
    clearOperationError,
  } = useMarketWorkspace();
  const navigatorRef = useRef<HTMLElement>(null);
  const busy = busyOperation !== null;
  const activeGroup =
    route.kind === "portfolio" || route.kind === "position" ? "portfolio" : "watchlist";

  useEffect(() => {
    navigatorRef.current
      ?.querySelector<HTMLElement>('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [route]);

  const focusAfterRemoval = (assetId: string) => {
    window.setTimeout(() => {
      const links = [
        ...(navigatorRef.current?.querySelectorAll<HTMLAnchorElement>(
          '[data-navigator-row="watchlist"] a',
        ) ?? []),
      ];
      const next = links.find((link) => !link.href.includes(assetId));
      (
        next ?? navigatorRef.current?.querySelector<HTMLElement>("[data-watchlist-heading]")
      )?.focus();
    }, 0);
  };

  return (
    <aside
      className={styles.navigator}
      aria-label="Market navigator"
      data-active-group={activeGroup}
      ref={navigatorRef}
    >
      <nav className={`${styles.group} ${styles.portfolioGroup}`} aria-label="Portfolio navigation">
        <div className={styles.groupHeader}>
          <div>
            <p>Local ledger</p>
            <h2>Portfolio</h2>
          </div>
          <span className={styles.groupCount}>
            {portfolio.data === undefined ? "…" : portfolio.data.positions.length}
          </span>
        </div>
        <div
          className={styles.rowScroller}
          role="region"
          aria-label="Portfolio navigation items"
          tabIndex={0}
        >
          <PortfolioOverviewNavigatorRow
            aggregate={portfolio.data?.baseAggregate}
            isCurrent={route.kind === "portfolio"}
          />
          {portfolio.isLoading && portfolio.data === undefined ? (
            <p className={styles.compactState} role="status">
              Loading Portfolio…
            </p>
          ) : null}
          {portfolio.error !== undefined && portfolio.data === undefined ? (
            <div className={styles.compactState} role="alert">
              <span>Portfolio unavailable.</span>
              <Button size="compact" onClick={() => void portfolio.mutate()}>
                Retry
              </Button>
            </div>
          ) : null}
          {portfolio.data?.positions.map((position) => (
            <PositionNavigatorRow
              key={position.asset.id}
              position={position}
              isCurrent={route.kind === "position" && route.assetId === position.asset.id}
            />
          ))}
        </div>
      </nav>

      <nav className={`${styles.group} ${styles.watchlistGroup}`} aria-label="Watchlist navigation">
        <div className={styles.groupHeader}>
          <div tabIndex={-1} data-watchlist-heading="">
            <p>Market scan</p>
            <h2>Watchlist</h2>
          </div>
          <span className={styles.groupCount}>
            {watchlist.data === undefined ? "…" : manualWatchlistItems.length}
          </span>
        </div>
        <div className={styles.groupToolbar} aria-label="Watchlist controls">
          <Button
            size="compact"
            variant="quiet"
            onClick={() => window.dispatchEvent(new Event("raz:open-asset-search"))}
          >
            <Search size={14} aria-hidden="true" /> Find
          </Button>
          <Button
            size="compact"
            variant="quiet"
            disabled={busy}
            onClick={() => void refreshWatchlist()}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {busyOperation === "refreshWatchlist" ? "Refreshing…" : "Refresh"}
          </Button>
          <Button
            size="compact"
            variant="quiet"
            disabled={busy}
            title={`Current sort: ${sortLabels[watchlistSort]}`}
            onClick={() => setWatchlistSort(nextSort[watchlistSort])}
          >
            <ListRestart size={14} aria-hidden="true" /> Sort
          </Button>
          <Button
            size="compact"
            variant={manageOrder ? "secondary" : "quiet"}
            disabled={busy || watchlistSort !== "manual" || manualWatchlistItems.length === 0}
            aria-pressed={manageOrder}
            onClick={() => setManageOrder(!manageOrder)}
          >
            <Settings2 size={14} aria-hidden="true" /> Manage
          </Button>
        </div>
        <p className={styles.sortState}>Showing {sortLabels[watchlistSort].toLowerCase()}.</p>
        <div
          className={styles.rowScroller}
          role="region"
          aria-label="Watchlist navigation items"
          tabIndex={0}
          aria-busy={watchlist.isValidating || busyOperation === "refreshWatchlist"}
        >
          {watchlist.isLoading && watchlist.data === undefined ? (
            <p className={styles.compactState} role="status">
              Loading Watchlist…
            </p>
          ) : null}
          {watchlist.error !== undefined && watchlist.data === undefined ? (
            <div className={styles.compactState} role="alert">
              <span>Watchlist unavailable.</span>
              <Button size="compact" onClick={() => void watchlist.mutate()}>
                Retry
              </Button>
            </div>
          ) : null}
          {watchlist.data !== undefined && visibleWatchlistItems.length === 0 ? (
            <div className={styles.compactState}>
              <span>No Watchlist members yet.</span>
              <Button
                size="compact"
                onClick={() => window.dispatchEvent(new Event("raz:open-asset-search"))}
              >
                Find an asset
              </Button>
            </div>
          ) : null}
          {visibleWatchlistItems.map((item) => {
            const manualIndex = manualWatchlistItems.findIndex(
              (candidate) => candidate.asset.id === item.asset.id,
            );
            const current = route.kind === "assetResearch" && route.assetId === item.asset.id;
            return (
              <div className={styles.rowWithActions} key={item.asset.id}>
                <WatchlistNavigatorRow item={item} isCurrent={current} />
                {manageOrder ? (
                  <div
                    className={styles.rowActions}
                    aria-label={`${item.asset.displaySymbol} actions`}
                  >
                    <Button
                      size="compact"
                      variant="quiet"
                      aria-label={`Move ${item.asset.displaySymbol} up`}
                      disabled={busy || manualIndex <= 0}
                      onClick={() => void moveWatchlistItem(item, -1)}
                    >
                      <ArrowUp size={13} aria-hidden="true" />
                    </Button>
                    <Button
                      size="compact"
                      variant="quiet"
                      aria-label={`Move ${item.asset.displaySymbol} down`}
                      disabled={busy || manualIndex >= manualWatchlistItems.length - 1}
                      onClick={() => void moveWatchlistItem(item, 1)}
                    >
                      <ArrowDown size={13} aria-hidden="true" />
                    </Button>
                    <Button
                      size="compact"
                      variant="danger"
                      aria-label={`Remove ${item.asset.displaySymbol} from Watchlist`}
                      disabled={busy}
                      onClick={() =>
                        void removeFromWatchlist(item).then((removed) => {
                          if (removed) focusAfterRemoval(item.asset.id);
                        })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        {operationError === null ? null : (
          <div className={styles.operationError} role="alert">
            <span>{operationError}</span>
            <Button size="compact" variant="quiet" onClick={clearOperationError}>
              Dismiss
            </Button>
          </div>
        )}
      </nav>
    </aside>
  );
}
