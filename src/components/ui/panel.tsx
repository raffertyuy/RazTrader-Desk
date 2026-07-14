import type { HTMLAttributes, ReactNode } from "react";

import styles from "./panel.module.css";

export function Panel({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={[styles.panel, className].filter(Boolean).join(" ")} {...props} />;
}

export function PanelHeader({
  eyebrow,
  title,
  actions,
}: Readonly<{ eyebrow?: string; title: ReactNode; actions?: ReactNode }>) {
  return (
    <header className={styles.header}>
      <div>
        {eyebrow === undefined ? null : <p className={styles.eyebrow}>{eyebrow}</p>}
        <h2 className={styles.title}>{title}</h2>
      </div>
      {actions === undefined ? null : <div className={styles.actions}>{actions}</div>}
    </header>
  );
}
