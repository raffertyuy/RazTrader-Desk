"use client";

import { PositionWorkspace } from "@/features/portfolio/position-workspace";
import { AssetResearchWorkspace } from "@/features/research/asset-research-workspace";

export function AssetResearchRoute({ assetId }: Readonly<{ assetId: string }>) {
  return <AssetResearchWorkspace assetId={assetId} />;
}

export function PositionWorkspaceRoute({ assetId }: Readonly<{ assetId: string }>) {
  return <PositionWorkspace assetId={assetId} />;
}
