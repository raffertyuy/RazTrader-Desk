"use client";

import { useEffect, useState, type ReactNode } from "react";

import {
  cleanupLegacyPwa,
  type LegacyCacheStorageLike,
  type LegacyPwaCleanupEnvironment,
  type LegacyPwaCleanupResult,
  type LegacyServiceWorkerContainerLike,
  type LegacySessionStorageLike,
} from "./legacy-pwa-cleanup";
import styles from "./legacy-pwa-retirement.module.css";

type RetirementState = LegacyPwaCleanupResult | { readonly kind: "checking" };

const BOUNDED_FAILURE_MESSAGE =
  "Old offline browser state could not be removed completely. Retry, then reload this tab manually.";

let cleanupForThisDocument: Promise<LegacyPwaCleanupResult> | undefined;

function optionalBrowserApi<T>(read: () => T): T | undefined {
  try {
    return read();
  } catch {
    return undefined;
  }
}

function browserEnvironment(): LegacyPwaCleanupEnvironment {
  return {
    serviceWorker: optionalBrowserApi(
      () => navigator.serviceWorker as LegacyServiceWorkerContainerLike,
    ),
    cacheStorage: optionalBrowserApi(() => window.caches as LegacyCacheStorageLike),
    sessionStorage: optionalBrowserApi(() => window.sessionStorage as LegacySessionStorageLike),
    location: {
      origin: window.location.origin,
      href: window.location.href,
      replace: (url) => window.location.replace(url),
    },
  };
}

function runCleanup(): Promise<LegacyPwaCleanupResult> {
  cleanupForThisDocument ??= cleanupLegacyPwa(browserEnvironment()).catch(() => ({
    kind: "failed",
    retryable: true,
    message: BOUNDED_FAILURE_MESSAGE,
  }));
  return cleanupForThisDocument;
}

function RetirementNotice({
  state,
  onRetry,
}: Readonly<{ state: RetirementState; onRetry: () => void }>) {
  const checking = state.kind === "checking";
  const reloadRequired = state.kind === "reloadRequired";

  return (
    <main className={styles.screen}>
      <section
        className={styles.notice}
        aria-labelledby="legacy-pwa-retirement-title"
        aria-live="polite"
        aria-busy={checking}
      >
        <p className={styles.eyebrow}>RazTrader Desk · desktop workspace</p>
        <h1 id="legacy-pwa-retirement-title">
          {checking
            ? "Preparing your workspace"
            : reloadRequired
              ? "Reload this desktop tab"
              : "Browser cleanup needs attention"}
        </h1>
        {checking ? (
          <p>Checking for retired offline browser state before opening any editors…</p>
        ) : reloadRequired ? (
          <p>
            The old offline worker was removed, but it still controls this tab. Reload this tab once
            to open the current desktop application.
          </p>
        ) : (
          <p>{state.kind === "failed" ? state.message : BOUNDED_FAILURE_MESSAGE}</p>
        )}

        {checking ? null : (
          <div className={styles.actions}>
            {state.kind === "failed" ? (
              <button type="button" onClick={onRetry}>
                Retry cleanup
              </button>
            ) : null}
            <button type="button" onClick={() => window.location.reload()}>
              Reload this tab
            </button>
          </div>
        )}

        {checking ? null : (
          <p className={styles.guidance}>
            A shortcut installed by an older version is not removed automatically. Remove that
            shortcut through your browser or operating system after this tab opens normally.
          </p>
        )}
      </section>
    </main>
  );
}

export function LegacyPwaRetirement({ children }: Readonly<{ children: ReactNode }>) {
  const [state, setState] = useState<RetirementState>({ kind: "checking" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void runCleanup().then((result) => {
      if (current) setState(result);
    });
    return () => {
      current = false;
    };
  }, [attempt]);

  const retry = () => {
    cleanupForThisDocument = undefined;
    setState({ kind: "checking" });
    setAttempt((value) => value + 1);
  };

  if (state.kind === "notSupported" || state.kind === "nothingToDo" || state.kind === "cleaned") {
    return children;
  }

  return <RetirementNotice state={state} onRetry={retry} />;
}
