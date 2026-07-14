import { CircleDot, Database, ShieldCheck } from "lucide-react";

import styles from "./desktop-shell.module.css";
import { WorkspaceStatusDetails } from "./workspace-status-details";

export function WorkspaceStatusBar({
  localStatus,
  providerStatus,
}: Readonly<{ localStatus: string; providerStatus: string }>) {
  return (
    <footer className={styles.statusBar} aria-label="Workspace status" data-workspace-status-bar="">
      <span title={localStatus}>
        <Database size={12} aria-hidden="true" /> {localStatus}
      </span>
      <span title={providerStatus}>
        <CircleDot size={12} aria-hidden="true" /> {providerStatus}
      </span>
      <span className={styles.disclaimer} title="Market data may be delayed or unavailable.">
        <ShieldCheck size={12} aria-hidden="true" />
        <strong>Research ledger, not financial advice.</strong> This app never places trades.
      </span>
      <WorkspaceStatusDetails localStatus={localStatus} providerStatus={providerStatus} />
    </footer>
  );
}
