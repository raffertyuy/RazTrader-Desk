import type { ReactNode } from "react";

import { Button } from "./button";
import styles from "./feedback.module.css";

export function LiveRegion({ message }: Readonly<{ message: string }>) {
  return (
    <span className="sr-only" role="status" aria-live="polite">
      {message}
    </span>
  );
}

export function Feedback({
  kind = "status",
  title,
  description,
  action,
}: Readonly<{
  kind?: "status" | "error" | "empty";
  title: string;
  description?: string;
  action?: ReactNode;
}>) {
  return (
    <div
      className={`${styles.feedback} ${styles[kind]}`}
      role={kind === "error" ? "alert" : "status"}
    >
      <strong>{title}</strong>
      {description === undefined ? null : <p>{description}</p>}
      {action === undefined ? null : <div>{action}</div>}
    </div>
  );
}

export function RetryFeedback({
  message,
  onRetry,
}: Readonly<{ message: string; onRetry: () => void }>) {
  return (
    <Feedback
      kind="error"
      title="Unable to load this region"
      description={message}
      action={<Button onClick={onRetry}>Try again</Button>}
    />
  );
}
