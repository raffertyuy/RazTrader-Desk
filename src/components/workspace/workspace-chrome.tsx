"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { SettingsDrawer } from "@/features/preferences/settings-drawer";
import {
  MarketDataPresentationProvider,
  providerStatusMessage,
  useMarketDataPresentation,
} from "@/features/market-data/presentation-context";
import { AssetSearchDialog } from "@/features/watchlist/asset-search-dialog";
import { MarketWorkspaceFrame } from "@/features/market-workspace/market-workspace-frame";

import { DesktopShell } from "./desktop-shell";
import { DesktopViewportGate } from "./desktop-viewport-gate";
import { WorkspaceNoticeProvider } from "./workspace-notice";

function WorkspaceChromeContents({ children }: Readonly<{ children: ReactNode }>) {
  const [assetSearchOpen, setAssetSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const assetSearchReturnFocusRef = useRef<HTMLElement | null>(null);
  const { providerStatus: reportedProviderStatus } = useMarketDataPresentation();

  const openAssetSearch = useCallback(() => {
    assetSearchReturnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setAssetSearchOpen(true);
  }, []);

  useEffect(() => {
    const updateOnlineState = () => setOnline(navigator.onLine);
    updateOnlineState();
    window.addEventListener("online", updateOnlineState);
    window.addEventListener("offline", updateOnlineState);
    return () => {
      window.removeEventListener("online", updateOnlineState);
      window.removeEventListener("offline", updateOnlineState);
    };
  }, []);

  useEffect(() => {
    window.addEventListener("raz:open-asset-search", openAssetSearch);
    return () => window.removeEventListener("raz:open-asset-search", openAssetSearch);
  }, [openAssetSearch]);

  useEffect(() => {
    const openSearch = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openAssetSearch();
      }
    };
    window.addEventListener("keydown", openSearch);
    return () => window.removeEventListener("keydown", openSearch);
  }, [openAssetSearch]);

  const localStatus = online ? "Local data ready" : "Browser offline; writes are not queued";
  const providerStatus = online
    ? providerStatusMessage(reportedProviderStatus)
    : "Provider reachability unavailable; eligible local evidence remains labelled";

  return (
    <>
      <DesktopShell
        localStatus={localStatus}
        providerStatus={providerStatus}
        onOpenAssetSearch={openAssetSearch}
        onOpenSettings={() => setSettingsOpen(true)}
      >
        <WorkspaceNoticeProvider>
          <MarketWorkspaceFrame>{children}</MarketWorkspaceFrame>
        </WorkspaceNoticeProvider>
      </DesktopShell>
      <AssetSearchDialog
        open={assetSearchOpen}
        onOpenChange={setAssetSearchOpen}
        returnFocusRef={assetSearchReturnFocusRef}
      />
      <SettingsDrawer open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  );
}

export function WorkspaceChrome({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <DesktopViewportGate>
      <MarketDataPresentationProvider>
        <WorkspaceChromeContents>{children}</WorkspaceChromeContents>
      </MarketDataPresentationProvider>
    </DesktopViewportGate>
  );
}
