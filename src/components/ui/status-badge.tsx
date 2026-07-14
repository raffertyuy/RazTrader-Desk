import type { ReactNode } from "react";

import styles from "./status-badge.module.css";

export function StatusBadge({
  tone = "neutral",
  size = "standard",
  icon,
  children,
}: Readonly<{
  tone?: "neutral" | "positive" | "negative" | "warning" | "info";
  size?: "standard" | "compact";
  icon?: ReactNode;
  children: ReactNode;
}>) {
  return (
    <span className={`${styles.badge} ${styles[tone]} ${styles[size]}`}>
      {icon === undefined ? null : <span aria-hidden="true">{icon}</span>}
      {children}
    </span>
  );
}
