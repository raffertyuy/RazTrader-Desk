import { PositionWorkspaceRoute } from "@/components/workspace/workspace-route-adapters";
import { WorkspaceResourceBoundary } from "@/components/workspace/workspace-resource-boundary";
import { parseWorkspacePathname } from "@/components/workspace/workspace-location";

export default async function PositionPage({
  params,
}: Readonly<{ params: Promise<{ assetId: string }> }>) {
  const { assetId } = await params;
  const route = parseWorkspacePathname(`/portfolio/${assetId}`);

  return (
    <WorkspaceResourceBoundary route={route}>
      <PositionWorkspaceRoute assetId={assetId} />
    </WorkspaceResourceBoundary>
  );
}
