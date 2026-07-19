"use client";

import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { MarketDataTimestamp } from "@/features/market-data/provenance";
import type { WatchlistItemDto } from "@/lib/client/contracts/market-data";

import styles from "./watchlist-workspace.module.css";

export function WatchlistRail({
  item,
  onClose,
}: Readonly<{ item: WatchlistItemDto | null; onClose: () => void }>) {
  if (item === null) return null;
  const { asset, quote } = item;

  return (
    <aside className={styles.rail} aria-label={`${asset.displaySymbol} market context`}>
      <header>
        <div>
          <span>Selected context</span>
          <h2>{asset.displaySymbol}</h2>
        </div>
        <Button variant="quiet" size="compact" aria-label="Close market context" onClick={onClose}>
          <X size={16} aria-hidden="true" />
        </Button>
      </header>
      <p className={styles.railName}>{asset.name ?? asset.providerSymbol}</p>
      <dl>
        <div>
          <dt>Market</dt>
          <dd>{asset.exchangeName ?? asset.exchangeCode ?? "Unavailable"}</dd>
        </div>
        <div>
          <dt>Instrument</dt>
          <dd>{asset.assetType.replaceAll("_", " ")}</dd>
        </div>
        <div>
          <dt>Native currency</dt>
          <dd>{asset.nativeCurrency}</dd>
        </div>
        <div>
          <dt>Source</dt>
          <dd>{quote.cache.sourceLabel}</dd>
        </div>
        <div>
          <dt>Source observation</dt>
          <dd>
            <MarketDataTimestamp label="Source observation" value={quote.cache.sourceTimestamp} />
          </dd>
        </div>
        <div>
          <dt>Last success</dt>
          <dd>
            <MarketDataTimestamp label="Last success" value={quote.cache.lastSuccessfulAt} />
          </dd>
        </div>
        <div>
          <dt>Session</dt>
          <dd>{quote.cache.session}</dd>
        </div>
        <div>
          <dt>Freshness</dt>
          <dd>{quote.cache.state}</dd>
        </div>
        {quote.cache.lastError === null ? null : (
          <div>
            <dt>Provider issue</dt>
            <dd>{quote.cache.lastError.message}</dd>
          </div>
        )}
        {quote.cache.fallback === null || quote.cache.fallback === undefined ? null : (
          <div>
            <dt>Fallback</dt>
            <dd>{quote.cache.fallback.reasonCode.replaceAll("_", " ").toLowerCase()}</dd>
          </div>
        )}
      </dl>
      <p className={styles.railNote}>Market values can be delayed, stale, or unavailable.</p>
    </aside>
  );
}
