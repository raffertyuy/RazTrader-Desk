"use client";

import { Search, Settings } from "lucide-react";

import { Button } from "@/components/ui/button";

import styles from "./desktop-shell.module.css";

export function WorkspaceCommandBar({
  onOpenAssetSearch,
  onOpenSettings,
}: Readonly<{ onOpenAssetSearch: () => void; onOpenSettings: () => void }>) {
  return (
    <header
      className={styles.commandBar}
      role="banner"
      aria-label="Workspace command bar"
      data-workspace-command-bar=""
    >
      <button
        className={styles.searchCommand}
        type="button"
        aria-label="Search assets"
        onClick={onOpenAssetSearch}
      >
        <Search size={16} aria-hidden="true" />
        <span>Search assets</span>
        <kbd>Ctrl K</kbd>
      </button>
      <span className={styles.commandDivider} aria-hidden="true" />
      <Button variant="quiet" size="compact" onClick={onOpenSettings} aria-label="Open settings">
        <Settings size={17} aria-hidden="true" />
      </Button>
    </header>
  );
}
