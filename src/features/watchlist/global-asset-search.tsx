"use client";

import { useEffect, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { useSWRConfig } from "swr";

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

export function GlobalAssetSearch({
  open,
  onOpenChange,
  returnFocusRef,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}>) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [query, setQuery] = useState("");
  const [marketHint, setMarketHint] = useState<MarketHint>("US");
  const [results, setResults] = useState<readonly AssetSearchResultDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || query.trim() === "") return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      void getApi<AssetSearchDto>(
        `/api/v1/assets/search?q=${encodeURIComponent(query.trim())}&marketHint=${marketHint}&limit=10`,
        controller.signal,
      )
        .then((response) => setResults(response.data.candidates))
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

  const resolve = async (candidate: AssetSearchResultDto): Promise<string> => {
    if (candidate.existingAssetId !== null) return candidate.existingAssetId;
    const response = await mutateApi<AssetDto>("/api/v1/assets/resolve", "POST", {
      provider: candidate.provider,
      providerSymbol: candidate.providerSymbol,
      displaySymbol: candidate.displaySymbol,
      marketHint,
    });
    if (response === null) throw new Error("The asset could not be resolved.");
    return response.data.id;
  };

  const openResearch = async (candidate: AssetSearchResultDto) => {
    setBusy(`open:${candidate.providerSymbol}`);
    setError(null);
    try {
      const assetId = await resolve(candidate);
      onOpenChange(false);
      setQuery("");
      router.push(`/watchlist/${assetId}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The asset could not be opened.");
    } finally {
      setBusy(null);
    }
  };

  const add = async (candidate: AssetSearchResultDto) => {
    setBusy(`add:${candidate.providerSymbol}`);
    setError(null);
    try {
      const assetId = await resolve(candidate);
      await mutateApi("/api/v1/watchlist/items", "POST", { assetId });
      await mutate("/api/v1/watchlist");
      onOpenChange(false);
      setQuery("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The asset could not be added.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Find an asset"
      description="Confirm the exchange, instrument type, and native currency before acting."
      kind="wide"
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        returnFocusRef.current?.focus();
        returnFocusRef.current = null;
      }}
    >
      <div className={styles.controls}>
        <Field label="Symbol or company name" htmlFor="global-asset-query">
          <Input
            id="global-asset-query"
            autoFocus
            value={query}
            maxLength={100}
            placeholder="AAPL, D05, EUR/USD…"
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>
        <Field label="Market" htmlFor="global-asset-market">
          <Select
            id="global-asset-market"
            value={marketHint}
            onChange={(event) => setMarketHint(event.target.value as MarketHint)}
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
                  <Button
                    variant="quiet"
                    disabled={busy !== null}
                    onClick={() => void openResearch(candidate)}
                  >
                    {busy === `open:${candidate.providerSymbol}` ? "Opening…" : "Open research"}
                  </Button>
                  <Button disabled={busy !== null} onClick={() => void add(candidate)}>
                    {busy === `add:${candidate.providerSymbol}` ? "Adding…" : "Add to Watchlist"}
                  </Button>
                </div>
              </article>
            ))}
      </div>
    </Dialog>
  );
}
