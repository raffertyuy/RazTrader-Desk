"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import {
  requestWorkspaceFallbackFocus,
  WORKSPACE_FALLBACK_FOCUS_EVENT,
  workspaceFallbackHrefFromEvent,
  type WorkspaceFallbackHref,
} from "@/components/workspace/workspace-fallback-focus";
import {
  parseWorkspacePathname,
  serializeWorkspaceRoute,
  type WorkspaceRoute,
} from "@/components/workspace/workspace-location";
import { useWorkspaceNotice } from "@/components/workspace/workspace-notice";

import { MarketWorkspaceProvider, useMarketWorkspace } from "./market-workspace-context";
import styles from "./market-workspace.module.css";
import { UnifiedMarketNavigator } from "./unified-market-navigator";

function isPrimaryMarketRoute(
  route: WorkspaceRoute,
): route is Extract<
  WorkspaceRoute,
  { kind: "watchlist" | "assetResearch" | "portfolio" | "position" }
> {
  return ["watchlist", "assetResearch", "portfolio", "position"].includes(route.kind);
}

function focusDetailHeading(attempt = 0): void {
  const heading = document.querySelector<HTMLElement>("[data-market-detail] h1");
  if (heading !== null) {
    heading.tabIndex = -1;
    heading.focus();
    return;
  }
  if (attempt < 8) window.requestAnimationFrame(() => focusDetailHeading(attempt + 1));
}

function MarketWorkspaceContents({ children }: Readonly<{ children: ReactNode }>) {
  const router = useRouter();
  const { announce } = useWorkspaceNotice();
  const { route, watchlist, portfolio, manualWatchlistItems } = useMarketWorkspace();
  const [pendingFallbackFocus, setPendingFallbackFocus] = useState<WorkspaceFallbackHref | null>(
    null,
  );
  const selectedLabel = useMemo(() => {
    if (route.kind === "portfolio") return "Portfolio Overview";
    if (route.kind === "position") {
      return (
        portfolio.data?.positions.find((position) => position.asset.id === route.assetId)?.asset
          .displaySymbol ?? "Selected position"
      );
    }
    if (route.kind === "assetResearch") {
      return (
        manualWatchlistItems.find((item) => item.asset.id === route.assetId)?.asset.displaySymbol ??
        "Non-member asset research"
      );
    }
    return "Watchlist";
  }, [manualWatchlistItems, portfolio.data?.positions, route]);

  useEffect(() => {
    const requestFocus = (event: Event) => {
      const href = workspaceFallbackHrefFromEvent(event);
      if (href !== null) setPendingFallbackFocus(href);
    };
    window.addEventListener(WORKSPACE_FALLBACK_FOCUS_EVENT, requestFocus);
    return () => window.removeEventListener(WORKSPACE_FALLBACK_FOCUS_EVENT, requestFocus);
  }, []);

  useEffect(() => {
    const restoredHref =
      route.kind === "watchlist" ? "/watchlist" : route.kind === "portfolio" ? "/portfolio" : null;
    if (pendingFallbackFocus === null || pendingFallbackFocus !== restoredHref) return;
    const requestedHref = pendingFallbackFocus;
    const frame = window.requestAnimationFrame(() => {
      focusDetailHeading();
      setPendingFallbackFocus((current) => (current === requestedHref ? null : current));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pendingFallbackFocus, route.kind]);

  useEffect(() => {
    if (route.kind !== "watchlist" || watchlist.data === undefined) return;
    const firstMember = manualWatchlistItems[0];
    if (firstMember === undefined) return;
    router.replace(
      serializeWorkspaceRoute({ kind: "assetResearch", assetId: firstMember.asset.id }),
    );
  }, [manualWatchlistItems, route.kind, router, watchlist.data]);

  useEffect(() => {
    if (
      route.kind !== "position" ||
      portfolio.data === undefined ||
      portfolio.error !== undefined ||
      portfolio.isValidating
    ) {
      return;
    }
    const remainsCurrent = portfolio.data.positions.some(
      (position) => position.asset.id === route.assetId,
    );
    if (remainsCurrent) return;
    router.replace("/portfolio");
    announce("That position is no longer current. Portfolio Overview has been restored.");
    requestWorkspaceFallbackFocus("/portfolio");
  }, [announce, portfolio.data, portfolio.error, portfolio.isValidating, route, router]);

  return (
    <div className={styles.frame} data-market-workspace="">
      <UnifiedMarketNavigator />
      <section
        className={styles.detail}
        data-market-detail=""
        role="region"
        aria-label="Market workspace detail"
      >
        <p className="sr-only" role="status" aria-live="polite">
          {selectedLabel} detail selected.
        </p>
        {children}
      </section>
    </div>
  );
}

export function MarketWorkspaceFrame({ children }: Readonly<{ children: ReactNode }>) {
  const pathname = usePathname();
  const route = useMemo(() => parseWorkspacePathname(pathname), [pathname]);

  if (!isPrimaryMarketRoute(route)) return children;

  return (
    <MarketWorkspaceProvider route={route}>
      <MarketWorkspaceContents>{children}</MarketWorkspaceContents>
    </MarketWorkspaceProvider>
  );
}
