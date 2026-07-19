"use client";

import { useCallback, type ReactNode } from "react";

import { DesktopNavigation } from "./desktop-navigation";
import styles from "./desktop-shell.module.css";
import { WorkspaceCommandBar } from "./workspace-command-bar";
import { WorkspaceStatusBar } from "./workspace-status-bar";

export interface DesktopShellProps {
  readonly children: ReactNode;
  readonly localStatus?: string;
  readonly providerStatus?: string;
  readonly onOpenAssetSearch?: () => void;
  readonly onOpenSettings?: () => void;
}

export function DesktopShell({
  children,
  localStatus = "Local data ready",
  providerStatus = "Market data status available in each workspace",
  onOpenAssetSearch = () => undefined,
  onOpenSettings = () => undefined,
}: DesktopShellProps) {
  const focusWorkspace = useCallback((event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.querySelector<HTMLElement>("#main-content")?.focus();
  }, []);

  return (
    <div className={styles.shell} data-desktop-shell="">
      <a className={styles.skipLink} href="#main-content" onClick={focusWorkspace}>
        Skip to main content
      </a>
      <header className={styles.topBar} aria-label="RazTrader Desk workspace">
        <DesktopNavigation />
        <WorkspaceCommandBar
          onOpenAssetSearch={onOpenAssetSearch}
          onOpenSettings={onOpenSettings}
        />
      </header>
      <main id="main-content" className={styles.main} tabIndex={-1} aria-label="Workspace content">
        {children}
      </main>
      <WorkspaceStatusBar localStatus={localStatus} providerStatus={providerStatus} />
    </div>
  );
}
