"use client";

import { Search } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { getApi, mutateApi } from "@/lib/client/api";
import type {
  AssetDto,
  AssetSearchDto,
  AssetSearchResultDto,
  MarketHint,
} from "@/lib/client/contracts/market-data";

import styles from "./global-asset-search.module.css";

interface SearchContext {
  readonly query: string;
  readonly marketHint: MarketHint;
}

/**
 * Resolves an asset for a downstream workflow without changing Watchlist
 * membership. Ledger entry uses this explicit boundary so resolving identity
 * can never be mistaken for adding a watched instrument.
 */
export function AssetResolverDialog({
  onResolved,
  triggerLabel = "Find an asset",
}: Readonly<{
  onResolved: (asset: AssetDto) => void | Promise<void>;
  triggerLabel?: string;
}>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [marketHint, setMarketHint] = useState<MarketHint>("US");
  const [results, setResults] = useState<readonly AssetSearchResultDto[]>([]);
  const [searchContext, setSearchContext] = useState<SearchContext | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || query.trim() === "") return;
    const submitted: SearchContext = { query: query.trim(), marketHint };
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      void getApi<AssetSearchDto>(
        `/api/v1/assets/search?q=${encodeURIComponent(query.trim())}&marketHint=${marketHint}&limit=10`,
        controller.signal,
      )
        .then((response) => {
          if (controller.signal.aborted) return;
          setResults(response.data.candidates);
          setSearchContext(submitted);
        })
        .catch((caught: unknown) => {
          if (!controller.signal.aborted) {
            setError(caught instanceof Error ? caught.message : "Asset search failed.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [marketHint, open, query]);

  const resolve = async (candidate: AssetSearchResultDto) => {
    setBusy(candidate.providerSymbol);
    setError(null);
    try {
      if (searchContext === null) {
        throw new Error("Search again before resolving this asset.");
      }
      const response = await mutateApi<AssetDto>("/api/v1/assets/resolve", "POST", {
        query: searchContext.query,
        provider: candidate.provider,
        providerSymbol: candidate.providerSymbol,
        displaySymbol: candidate.displaySymbol,
        marketHint: searchContext.marketHint,
      });
      if (response === null) throw new Error("The asset could not be resolved.");
      await onResolved(response.data);
      setOpen(false);
      setQuery("");
      setResults([]);
      setSearchContext(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The asset could not be resolved.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Search size={16} aria-hidden="true" />
        {triggerLabel}
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Find an asset"
        description="Resolve a supported instrument without changing Watchlist membership."
        kind="wide"
      >
        <div className={styles.controls}>
          <Field label="Symbol or company name" htmlFor="asset-resolver-query">
            <Input
              id="asset-resolver-query"
              autoFocus
              value={query}
              maxLength={100}
              placeholder="AAPL, D05, EUR/USD…"
              onChange={(event) => {
                setQuery(event.target.value);
                setResults([]);
                setSearchContext(null);
                setError(null);
              }}
            />
          </Field>
          <Field label="Market" htmlFor="asset-resolver-market">
            <Select
              id="asset-resolver-market"
              value={marketHint}
              onChange={(event) => {
                setMarketHint(event.target.value as MarketHint);
                setResults([]);
                setSearchContext(null);
                setError(null);
              }}
            >
              <option value="US">United States</option>
              <option value="SG">Singapore</option>
              <option value="FOREX">Forex</option>
            </Select>
          </Field>
        </div>

        <div className={styles.results} aria-live="polite">
          {loading ? <p role="status">Searching supported instruments…</p> : null}
          {error === null ? null : <p role="alert">{error}</p>}
          {!loading && query.trim() !== "" && error === null && results.length === 0 ? (
            <p>No supported candidates found.</p>
          ) : null}
          {query.trim() === ""
            ? null
            : results.map((candidate) => (
                <article
                  className={styles.result}
                  key={`${candidate.provider}:${candidate.providerSymbol}`}
                >
                  <div>
                    <strong>{candidate.displaySymbol}</strong>
                    <span>{candidate.name}</span>
                    <small>
                      {candidate.exchangeName ?? "Exchange not confirmed"} ·{" "}
                      {candidate.assetType.replaceAll("_", " ")} ·{" "}
                      {candidate.currency ?? "Currency pending"}
                    </small>
                  </div>
                  <div className={styles.actions}>
                    <Button disabled={busy !== null} onClick={() => void resolve(candidate)}>
                      {busy === candidate.providerSymbol ? "Resolving…" : "Use asset"}
                    </Button>
                  </div>
                </article>
              ))}
        </div>
      </Dialog>
    </>
  );
}
