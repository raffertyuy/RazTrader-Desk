"use client";

import { useEffect, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

import type { WorkspaceFallbackHref } from "./workspace-fallback-focus";
import { getWorkspaceFallback, type WorkspaceRoute } from "./workspace-location";

export type AssetRouteResolution =
  | { readonly kind: "resolved"; readonly membership?: string }
  | { readonly kind: "missing" | "deleted" | "inaccessible"; readonly privateReason?: string };

export type PositionRouteResolution =
  | { readonly kind: "resolved" }
  | { readonly kind: "missing" | "closed" | "inaccessible"; readonly privateReason?: string };

export interface WorkspaceRouteResolver {
  resolveAsset(assetId: string): Promise<AssetRouteResolution>;
  resolvePosition(assetId: string): Promise<PositionRouteResolution>;
}

export interface WorkspaceRouteNavigation {
  replace(href: "/watchlist" | "/portfolio"): void;
  announce(message: string): void;
  requestFallbackFocus(href: WorkspaceFallbackHref): void;
}

export interface RoutedWorkspaceProps {
  readonly route: WorkspaceRoute;
  readonly resolver: WorkspaceRouteResolver;
  readonly navigation: WorkspaceRouteNavigation;
  readonly children: (route: WorkspaceRoute) => ReactNode;
}

export function RoutedWorkspace({ route, resolver, navigation, children }: RoutedWorkspaceProps) {
  const [resolvedRouteKey, setResolvedRouteKey] = useState<string | null>(null);
  const [failedRouteKey, setFailedRouteKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    queueMicrotask(() => {
      if (current) setFailedRouteKey(null);
    });

    const restoreParent = (href: "/watchlist" | "/portfolio", notice: string | null) => {
      if (!current) return;
      navigation.replace(href);
      if (notice !== null) navigation.announce(notice);
      navigation.requestFallbackFocus(href);
    };

    const fallback = getWorkspaceFallback(route);
    if (route.kind === "entry" || route.kind === "invalid") {
      if (fallback !== null) restoreParent(fallback.href, fallback.notice);
      return () => {
        current = false;
      };
    }

    if (route.kind === "assetResearch") {
      void resolver.resolveAsset(route.assetId).then(
        (result) => {
          if (!current) return;
          if (result.kind === "resolved") {
            setResolvedRouteKey(`asset:${route.assetId}`);
            return;
          }
          const assetFallback = getWorkspaceFallback(route);
          if (assetFallback !== null) restoreParent(assetFallback.href, assetFallback.notice);
        },
        () => {
          if (!current) return;
          setFailedRouteKey(`asset:${route.assetId}`);
        },
      );
    } else if (route.kind === "position") {
      void resolver.resolvePosition(route.assetId).then(
        (result) => {
          if (!current) return;
          if (result.kind === "resolved") {
            setResolvedRouteKey(`position:${route.assetId}`);
            return;
          }
          const positionFallback = getWorkspaceFallback(route);
          if (positionFallback !== null) {
            restoreParent(positionFallback.href, positionFallback.notice);
          }
        },
        () => {
          if (!current) return;
          setFailedRouteKey(`position:${route.assetId}`);
        },
      );
    }

    return () => {
      current = false;
    };
  }, [attempt, navigation, resolver, route]);

  if (route.kind === "entry" || route.kind === "invalid") return null;
  const currentRouteKey =
    route.kind === "assetResearch"
      ? `asset:${route.assetId}`
      : route.kind === "position"
        ? `position:${route.assetId}`
        : null;
  if (currentRouteKey !== null && failedRouteKey === currentRouteKey) {
    return (
      <section role="region" aria-label="Workspace read error">
        <h1>Local workspace temporarily unavailable</h1>
        <p>The selected context could not be read. No unavailable value was replaced with zero.</p>
        <Button onClick={() => setAttempt((current) => current + 1)}>Try again</Button>
      </section>
    );
  }
  if (currentRouteKey !== null && resolvedRouteKey !== currentRouteKey) {
    return <p role="status">Opening workspace…</p>;
  }
  return children(route);
}
