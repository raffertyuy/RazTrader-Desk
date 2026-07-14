"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export interface HistoryEntry {
  readonly href: string;
  readonly state: unknown;
}

export interface DirtyNavigationHistoryAdapter {
  current(): HistoryEntry;
  push(entry: HistoryEntry): void;
  replace(entry: HistoryEntry): void;
  go(delta: number): void;
  subscribe(listener: (entry: HistoryEntry) => void): () => void;
}

export const DIRTY_NAVIGATION_STATE_KEY = "__razTraderWorkspaceNavigation";
export const GUARDED_WORKSPACE_NAVIGATION_EVENT = "raz:guarded-workspace-navigation";
const PRESERVED_STATE_KEY = "preservedState";

type PairRole = "base" | "top";
type PairStatus = "active" | "retired";

interface NavigationMetadata {
  readonly version: 1;
  readonly appIndex: number;
  readonly pair: {
    readonly id: string;
    readonly role: PairRole;
    readonly status: PairStatus;
  };
}

interface PairRecord {
  readonly id: string;
  status: PairStatus;
}

type PendingNavigation =
  | { readonly kind: "link"; readonly href: string; readonly label: string }
  | { readonly kind: "back"; readonly label: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function metadataFrom(state: unknown): NavigationMetadata | null {
  if (!isRecord(state)) return null;
  const candidate = state[DIRTY_NAVIGATION_STATE_KEY];
  if (!isRecord(candidate) || candidate.version !== 1 || typeof candidate.appIndex !== "number") {
    return null;
  }
  const pair = candidate.pair;
  if (
    !isRecord(pair) ||
    typeof pair.id !== "string" ||
    (pair.role !== "base" && pair.role !== "top") ||
    (pair.status !== "active" && pair.status !== "retired")
  ) {
    return null;
  }
  return candidate as unknown as NavigationMetadata;
}

function mergeMetadata(state: unknown, metadata: NavigationMetadata): Record<string, unknown> {
  if (isRecord(state)) return { ...state, [DIRTY_NAVIGATION_STATE_KEY]: metadata };
  return {
    [DIRTY_NAVIGATION_STATE_KEY]: {
      ...metadata,
      [PRESERVED_STATE_KEY]: state,
    },
  };
}

function browserHref(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function createBrowserHistoryAdapter(): DirtyNavigationHistoryAdapter {
  return {
    current: () => ({ href: browserHref(), state: window.history.state }),
    push: (entry) => window.history.pushState(entry.state, "", entry.href),
    replace: (entry) => window.history.replaceState(entry.state, "", entry.href),
    go: (delta) => window.history.go(delta),
    subscribe: (listener) => {
      const handlePopState = (event: PopStateEvent) => {
        listener({ href: browserHref(), state: event.state });
      };
      window.addEventListener("popstate", handlePopState);
      return () => window.removeEventListener("popstate", handlePopState);
    },
  };
}

function destinationLabel(href: string): string {
  if (href === "/portfolio" || href.startsWith("/portfolio/")) return "Portfolio";
  if (href === "/watchlist" || href.startsWith("/watchlist/")) return "Watchlist";
  return "the selected workspace";
}

export function requestGuardedWorkspaceNavigation(
  href: string,
  navigate: (href: string) => void,
): boolean {
  const event = new CustomEvent<{ readonly href: string }>(GUARDED_WORKSPACE_NAVIGATION_EVENT, {
    cancelable: true,
    detail: { href },
  });
  const allowed = window.dispatchEvent(event);
  if (allowed) navigate(href);
  return allowed;
}

export interface DirtyNavigationProviderProps {
  readonly children: ReactNode;
  readonly dirty: boolean;
  readonly draftKind: "ledger" | "thesis" | "target" | "settings" | "importSource";
  readonly focusTargetRef: RefObject<HTMLElement | null>;
  readonly historyAdapter?: DirtyNavigationHistoryAdapter;
  readonly onDiscard: () => void;
  readonly onNavigate: (href: string) => void;
}

export function DirtyNavigationProvider({
  children,
  dirty,
  focusTargetRef,
  historyAdapter,
  onDiscard,
  onNavigate,
}: DirtyNavigationProviderProps) {
  const defaultAdapter = useMemo(
    () => (historyAdapter === undefined ? createBrowserHistoryAdapter() : null),
    [historyAdapter],
  );
  const history = historyAdapter ?? defaultAdapter!;
  const [pending, setPending] = useState<PendingNavigation | null>(null);
  const pairsRef = useRef(new Map<string, PairRecord>());
  const activePairIdRef = useRef<string | null>(null);
  const nextAppIndexRef = useRef(1);
  const suppressedEventsRef = useRef(0);
  const suspendedUntilCleanRef = useRef(false);
  const lastEntryRef = useRef<HistoryEntry>(history.current());
  const outsideSideRef = useRef<"before" | null>(null);
  const promptOpenRef = useRef(false);
  const stayButtonRef = useRef<HTMLButtonElement>(null);

  const retireActivePair = useCallback(() => {
    const pairId = activePairIdRef.current;
    if (pairId === null) return;
    const pair = pairsRef.current.get(pairId);
    if (pair !== undefined) pair.status = "retired";

    const current = history.current();
    const metadata = metadataFrom(current.state);
    if (metadata?.pair.id === pairId) {
      const retired: NavigationMetadata = {
        ...metadata,
        pair: { ...metadata.pair, status: "retired" },
      };
      const entry = { ...current, state: mergeMetadata(current.state, retired) };
      history.replace(entry);
      lastEntryRef.current = entry;
    }
    activePairIdRef.current = null;
  }, [history]);

  useEffect(() => {
    if (!dirty) {
      retireActivePair();
      suspendedUntilCleanRef.current = false;
      promptOpenRef.current = false;
      const clearPendingTimer = window.setTimeout(() => setPending(null), 0);
      return () => window.clearTimeout(clearPendingTimer);
    }
    if (activePairIdRef.current !== null || suspendedUntilCleanRef.current) return;

    const current = history.current();
    const existingMetadata = metadataFrom(current.state);
    const baseIndex = Math.max(nextAppIndexRef.current, existingMetadata?.appIndex ?? 0);
    const pairId = globalThis.crypto.randomUUID();
    const baseMetadata: NavigationMetadata = {
      version: 1,
      appIndex: baseIndex,
      pair: { id: pairId, role: "base", status: "active" },
    };
    const topMetadata: NavigationMetadata = {
      version: 1,
      appIndex: baseIndex + 1,
      pair: { id: pairId, role: "top", status: "active" },
    };
    const base = { ...current, state: mergeMetadata(current.state, baseMetadata) };
    const top = { ...current, state: mergeMetadata(current.state, topMetadata) };

    pairsRef.current.set(pairId, { id: pairId, status: "active" });
    activePairIdRef.current = pairId;
    nextAppIndexRef.current = baseIndex + 2;
    history.replace(base);
    history.push(top);
    lastEntryRef.current = top;
  }, [dirty, history, retireActivePair]);

  useEffect(() => {
    return history.subscribe((entry) => {
      const previousMetadata = metadataFrom(lastEntryRef.current.state);
      const metadata = metadataFrom(entry.state);
      lastEntryRef.current = entry;

      if (suppressedEventsRef.current > 0) {
        suppressedEventsRef.current -= 1;
        return;
      }
      if (metadata === null) return;

      const pair = pairsRef.current.get(metadata.pair.id);
      if (pair?.status === "retired" || metadata.pair.status === "retired") {
        const cameFromTop =
          previousMetadata?.pair.id === metadata.pair.id && previousMetadata.pair.role === "top";
        const delta = cameFromTop ? -1 : outsideSideRef.current === "before" ? 1 : -1;
        outsideSideRef.current = delta < 0 ? "before" : null;
        suppressedEventsRef.current += 1;
        history.go(delta);
        return;
      }

      if (
        dirty &&
        !suspendedUntilCleanRef.current &&
        metadata.pair.id === activePairIdRef.current &&
        metadata.pair.role === "base" &&
        !promptOpenRef.current
      ) {
        promptOpenRef.current = true;
        setPending({ kind: "back", label: "the previous workspace" });
      }
    });
  }, [dirty, history]);

  useEffect(() => {
    if (!dirty || suspendedUntilCleanRef.current) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (suspendedUntilCleanRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    const handleGuardedNavigation = (event: Event) => {
      if (
        event.defaultPrevented ||
        !dirty ||
        suspendedUntilCleanRef.current ||
        promptOpenRef.current ||
        !(event instanceof CustomEvent)
      ) {
        return;
      }
      const detail = event.detail as unknown;
      if (!isRecord(detail) || typeof detail.href !== "string") return;
      const url = new URL(detail.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      event.preventDefault();
      const href = `${url.pathname}${url.search}${url.hash}`;
      promptOpenRef.current = true;
      setPending({ kind: "link", href, label: destinationLabel(href) });
    };

    window.addEventListener(GUARDED_WORKSPACE_NAVIGATION_EVENT, handleGuardedNavigation);
    return () =>
      window.removeEventListener(GUARDED_WORKSPACE_NAVIGATION_EVENT, handleGuardedNavigation);
  }, [dirty]);

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      if (
        !dirty ||
        suspendedUntilCleanRef.current ||
        promptOpenRef.current ||
        event.defaultPrevented ||
        event.button !== 0
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (anchor === null || anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      event.preventDefault();
      const href = `${url.pathname}${url.search}${url.hash}`;
      promptOpenRef.current = true;
      setPending({ kind: "link", href, label: destinationLabel(href) });
    };

    document.addEventListener("click", handleDocumentClick, true);
    return () => document.removeEventListener("click", handleDocumentClick, true);
  }, [dirty]);

  useEffect(() => {
    if (pending !== null) stayButtonRef.current?.focus();
  }, [pending]);

  const stay = () => {
    const navigation = pending;
    promptOpenRef.current = false;
    setPending(null);
    if (navigation?.kind === "back") {
      suppressedEventsRef.current += 1;
      history.go(1);
    }
    queueMicrotask(() => focusTargetRef.current?.focus());
  };

  const discard = () => {
    const navigation = pending;
    if (navigation === null) return;
    promptOpenRef.current = false;
    setPending(null);
    suspendedUntilCleanRef.current = true;
    retireActivePair();
    onDiscard();
    if (navigation.kind === "link") {
      onNavigate(navigation.href);
      return;
    }
    suppressedEventsRef.current += 1;
    outsideSideRef.current = "before";
    history.go(-1);
  };

  return (
    <>
      {children}
      <Dialog
        open={pending !== null && dirty}
        onOpenChange={(next) => {
          if (!next) stay();
        }}
        title="Unsaved changes"
        description={pending === null ? undefined : `Leave this editor for ${pending.label}?`}
        allowOutsideClose={false}
        closeLabel="Close unsaved changes prompt"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          stayButtonRef.current?.focus();
        }}
        footer={
          <>
            <Button ref={stayButtonRef} onClick={stay}>
              Stay
            </Button>
            <Button variant="danger" onClick={discard}>
              Discard and leave
            </Button>
          </>
        }
      >
        <p>Your unsaved editor draft stays local until you explicitly discard it.</p>
      </Dialog>
    </>
  );
}
