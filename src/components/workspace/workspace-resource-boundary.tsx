"use client";

import { useMemo, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { getApi } from "@/lib/client/api";

import { RoutedWorkspace, type WorkspaceRouteResolver } from "./routed-workspace";
import type { WorkspaceRoute } from "./workspace-location";
import { useWorkspaceNotice } from "./workspace-notice";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const resolver: WorkspaceRouteResolver = {
  resolveAsset: async (assetId) => {
    try {
      const response = await getApi<unknown>(`/api/v1/assets/${encodeURIComponent(assetId)}`);
      const asset = isRecord(response.data) ? response.data.asset : null;
      return isRecord(asset) && asset.id === assetId ? { kind: "resolved" } : { kind: "missing" };
    } catch {
      return { kind: "missing" };
    }
  },
  resolvePosition: async (assetId) => {
    try {
      const response = await getApi<unknown>(`/api/v1/positions/${encodeURIComponent(assetId)}`);
      const position = isRecord(response.data) ? response.data.position : null;
      const asset = isRecord(position) ? position.asset : null;
      return isRecord(asset) && asset.id === assetId ? { kind: "resolved" } : { kind: "missing" };
    } catch {
      return { kind: "missing" };
    }
  },
};

function focusWorkspaceHeading(attempt = 0): void {
  const heading = document.querySelector<HTMLElement>("#main-content h1");
  if (heading !== null) {
    heading.tabIndex = -1;
    heading.focus();
    return;
  }
  if (attempt < 8) window.requestAnimationFrame(() => focusWorkspaceHeading(attempt + 1));
}

export function WorkspaceResourceBoundary({
  route,
  children,
}: Readonly<{ route: WorkspaceRoute; children: ReactNode }>) {
  const router = useRouter();
  const { announce } = useWorkspaceNotice();
  const navigation = useMemo(
    () => ({
      replace: (href: "/watchlist" | "/portfolio") => router.replace(href),
      announce,
      focusWorkspaceHeading: () => focusWorkspaceHeading(),
    }),
    [announce, router],
  );

  return (
    <RoutedWorkspace route={route} resolver={resolver} navigation={navigation}>
      {() => children}
    </RoutedWorkspace>
  );
}
