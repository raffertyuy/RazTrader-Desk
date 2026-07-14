import { AssetResearchRoute } from "@/components/workspace/workspace-route-adapters";
import { WorkspaceResourceBoundary } from "@/components/workspace/workspace-resource-boundary";
import { parseWorkspacePathname } from "@/components/workspace/workspace-location";

export default async function AssetResearchPage({
  params,
}: Readonly<{ params: Promise<{ assetId: string }> }>) {
  const { assetId } = await params;
  const route = parseWorkspacePathname(`/watchlist/${assetId}`);

  return (
    <WorkspaceResourceBoundary route={route}>
      <AssetResearchRoute assetId={assetId} />
    </WorkspaceResourceBoundary>
  );
}
