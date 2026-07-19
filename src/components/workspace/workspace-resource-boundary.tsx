"use client";

import { useMemo, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { ClientApiError, getApi } from "@/lib/client/api";

import { RoutedWorkspace, type WorkspaceRouteResolver } from "./routed-workspace";
import { requestWorkspaceFallbackFocus } from "./workspace-fallback-focus";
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
    } catch (caught) {
      if (caught instanceof ClientApiError && [404, 410].includes(caught.status)) {
        return { kind: "missing" };
      }
      throw caught;
    }
  },
  resolvePosition: async (assetId) => {
    try {
      const response = await getApi<unknown>(`/api/v1/positions/${encodeURIComponent(assetId)}`);
      const position = isRecord(response.data) ? response.data.position : null;
      const asset = isRecord(position) ? position.asset : null;
      return isRecord(asset) && asset.id === assetId ? { kind: "resolved" } : { kind: "missing" };
    } catch (caught) {
      if (caught instanceof ClientApiError && [404, 410].includes(caught.status)) {
        return { kind: "missing" };
      }
      throw caught;
    }
  },
};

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
      requestFallbackFocus: requestWorkspaceFallbackFocus,
    }),
    [announce, router],
  );

  return (
    <RoutedWorkspace route={route} resolver={resolver} navigation={navigation}>
      {() => children}
    </RoutedWorkspace>
  );
}
