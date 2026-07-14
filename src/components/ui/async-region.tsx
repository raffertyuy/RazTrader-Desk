"use client";

import { Children, Fragment, cloneElement, isValidElement, type ReactNode } from "react";

import { MarketDataProvenance, type ProvenanceView } from "@/features/market-data/provenance";

import styles from "./async-region.module.css";

export { MarketDataProvenance } from "@/features/market-data/provenance";
export type { ProvenanceView } from "@/features/market-data/provenance";

export interface SafeIssue {
  readonly code: string;
  readonly message: string;
}

interface DataState<Data> {
  readonly data: Data;
  readonly provenance?: ProvenanceView;
}

export type AsyncRegionState<Data> =
  | { readonly kind: "initialLoading" }
  | { readonly kind: "empty" }
  | ({ readonly kind: "ready" | "success" } & DataState<Data>)
  | ({ readonly kind: "refreshing" } & DataState<Data>)
  | ({ readonly kind: "partial" | "stale"; readonly issue: SafeIssue } & DataState<Data>)
  | {
      readonly kind: "recoverableError";
      readonly issue: SafeIssue;
      readonly data?: Data;
      readonly provenance?: ProvenanceView;
    }
  | { readonly kind: "blockingError"; readonly issue: SafeIssue }
  | { readonly kind: "unavailable"; readonly reason: SafeIssue }
  | { readonly kind: "notApplicable"; readonly reason: SafeIssue };

export interface AsyncRegionRenderContext<Data> {
  readonly data: Data;
  readonly isRefreshing: boolean;
}

export interface AsyncRegionProps<Data> {
  readonly label: string;
  readonly state: AsyncRegionState<Data>;
  readonly emptyMessage: string;
  readonly onRetry?: () => void;
  readonly children: (context: AsyncRegionRenderContext<Data>) => ReactNode;
}

function RetryableIssue({
  issue,
  onRetry,
  interruptive,
}: Readonly<{
  issue: SafeIssue;
  onRetry?: () => void;
  interruptive: boolean;
}>) {
  return (
    <div
      className={interruptive ? styles.error : styles.degraded}
      role={interruptive ? "alert" : "status"}
      aria-live={interruptive ? "assertive" : "polite"}
    >
      <span>{issue.message}</span>
      {onRetry === undefined ? null : (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

function centralizeStatusAnnouncements(node: ReactNode): ReactNode {
  return Children.map(node, (child) => {
    if (!isValidElement<{ readonly children?: ReactNode; readonly role?: string }>(child)) {
      return child;
    }

    // <output> has an implicit status role. Values retained during refresh are
    // static context; the AsyncRegion's named message is the single live status.
    if (child.type === "output" && child.props.role === undefined) {
      return cloneElement(child, { role: "group" });
    }

    if (
      child.props.children !== undefined &&
      (child.type === Fragment || typeof child.type === "string")
    ) {
      return cloneElement(child, {
        children: centralizeStatusAnnouncements(child.props.children),
      });
    }

    return child;
  });
}

function DataContents<Data>({
  data,
  provenance,
  isRefreshing,
  children,
}: Readonly<{
  data: Data;
  provenance?: ProvenanceView;
  isRefreshing: boolean;
  children: (context: AsyncRegionRenderContext<Data>) => ReactNode;
}>) {
  const renderedContents = centralizeStatusAnnouncements(children({ data, isRefreshing }));

  return (
    <>
      <div className={styles.contents}>{renderedContents}</div>
      {provenance === undefined ? null : <MarketDataProvenance provenance={provenance} />}
    </>
  );
}

export function AsyncRegion<Data>({
  label,
  state,
  emptyMessage,
  onRetry,
  children,
}: Readonly<AsyncRegionProps<Data>>) {
  const busy = state.kind === "initialLoading" || state.kind === "refreshing";

  let contents: ReactNode;
  switch (state.kind) {
    case "initialLoading":
      contents = (
        <p className={styles.message} role="status" aria-live="polite">
          Loading {label}…
        </p>
      );
      break;
    case "empty":
      contents = <p className={styles.message}>{emptyMessage}</p>;
      break;
    case "ready":
    case "success":
      contents = (
        <DataContents data={state.data} provenance={state.provenance} isRefreshing={false}>
          {children}
        </DataContents>
      );
      break;
    case "refreshing":
      contents = (
        <>
          <DataContents data={state.data} provenance={state.provenance} isRefreshing>
            {children}
          </DataContents>
          <p className={styles.refreshing} role="status" aria-live="polite">
            Refreshing {label}…
          </p>
        </>
      );
      break;
    case "partial":
    case "stale":
      contents = (
        <>
          <DataContents data={state.data} provenance={state.provenance} isRefreshing={false}>
            {children}
          </DataContents>
          <RetryableIssue issue={state.issue} onRetry={onRetry} interruptive={false} />
        </>
      );
      break;
    case "recoverableError":
      contents = (
        <>
          {state.data === undefined ? null : (
            <DataContents data={state.data} provenance={state.provenance} isRefreshing={false}>
              {children}
            </DataContents>
          )}
          <RetryableIssue issue={state.issue} onRetry={onRetry} interruptive />
        </>
      );
      break;
    case "blockingError":
      contents = <RetryableIssue issue={state.issue} onRetry={onRetry} interruptive />;
      break;
    case "unavailable":
      contents = (
        <div className={styles.unavailable}>
          <strong>Unavailable</strong>
          <span>{state.reason.message}</span>
        </div>
      );
      break;
    case "notApplicable":
      contents = (
        <div className={styles.unavailable}>
          <strong>Not applicable</strong>
          <span>{state.reason.message}</span>
        </div>
      );
      break;
  }

  return (
    <section className={styles.region} aria-label={label} aria-busy={busy || undefined}>
      {contents}
    </section>
  );
}
