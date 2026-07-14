import styles from "./desktop-shell.module.css";

export function WorkspaceStatusDetails({
  localStatus,
  providerStatus,
}: Readonly<{ localStatus: string; providerStatus: string }>) {
  return (
    <details className={styles.statusDetails}>
      <summary>Status details</summary>
      <div>
        <strong>Local application</strong>
        <span>{localStatus}</span>
        <strong>Market data</strong>
        <span>{providerStatus}</span>
        <p>
          Values can be delayed, stale, or unavailable. The ledger is informational and never
          submits trades.
        </p>
      </div>
    </details>
  );
}
