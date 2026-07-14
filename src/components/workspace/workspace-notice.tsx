"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import styles from "./desktop-shell.module.css";

interface WorkspaceNoticeContextValue {
  readonly announce: (message: string) => void;
}

const WorkspaceNoticeContext = createContext<WorkspaceNoticeContextValue | null>(null);

export function WorkspaceNoticeProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [message, setMessage] = useState("");
  const value = useMemo(() => ({ announce: setMessage }), []);

  return (
    <WorkspaceNoticeContext value={value}>
      {message === "" ? null : (
        <div className={styles.workspaceNotice} role="status" aria-live="polite" aria-atomic="true">
          {message}
        </div>
      )}
      {children}
    </WorkspaceNoticeContext>
  );
}

export function useWorkspaceNotice(): WorkspaceNoticeContextValue {
  const value = useContext(WorkspaceNoticeContext);
  if (value === null)
    throw new Error("useWorkspaceNotice must be used inside WorkspaceNoticeProvider.");
  return value;
}
