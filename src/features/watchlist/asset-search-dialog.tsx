"use client";

import type { RefObject } from "react";

import { GlobalAssetSearch } from "./global-asset-search";

/**
 * Feature-level asset search entry point. Opening research and adding Watchlist
 * membership remain deliberately separate actions inside GlobalAssetSearch.
 */
export function AssetSearchDialog({
  open,
  onOpenChange,
  returnFocusRef,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}>) {
  return (
    <GlobalAssetSearch open={open} onOpenChange={onOpenChange} returnFocusRef={returnFocusRef} />
  );
}
