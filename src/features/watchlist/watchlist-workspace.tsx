"use client";

import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useMarketWorkspace } from "@/features/market-workspace/market-workspace-context";

import styles from "./watchlist-workspace.module.css";

export function WatchlistWorkspace() {
  const { watchlist, manualWatchlistItems } = useMarketWorkspace();
  const loading = watchlist.isLoading && watchlist.data === undefined;
  const failed = watchlist.error !== undefined && watchlist.data === undefined;
  const empty = watchlist.data !== undefined && manualWatchlistItems.length === 0;

  return (
    <section className={styles.entryWorkspace} aria-labelledby="watchlist-title">
      <div className={styles.entryPanel}>
        <p>Market workspace</p>
        <h1 id="watchlist-title">
          {loading
            ? "Opening Watchlist…"
            : failed
              ? "Watchlist unavailable"
              : empty
                ? "Build your Watchlist"
                : "Opening first Watchlist asset…"}
        </h1>
        <span>
          {loading
            ? "Loading the manual order before selecting a valid asset."
            : failed
              ? "The local Watchlist could not be read; no market value was fabricated."
              : empty
                ? "Find a supported asset to start research. Portfolio Overview remains available in the navigator."
                : "Restoring the first manual-order member without adding a redundant history step."}
        </span>
        <div className={styles.entryActions}>
          {failed ? <Button onClick={() => void watchlist.mutate()}>Retry Watchlist</Button> : null}
          {empty ? (
            <Button
              variant="primary"
              onClick={() => window.dispatchEvent(new Event("raz:open-asset-search"))}
            >
              <Search size={16} aria-hidden="true" /> Find an asset
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
