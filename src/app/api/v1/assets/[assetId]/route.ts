import { createAssetDetailHandler } from "@/app/api/v1/assets/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";
import { parsePathValue } from "@/lib/security/requests";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { readonly params: Promise<{ readonly assetId: string }> },
): Promise<Response> {
  try {
    const root = getCompositionRoot();
    const assetId = parsePathValue((await context.params).assetId, z.string().uuid());
    return await createAssetDetailHandler({
      service: root.marketWorkspace,
    })(assetId);
  } catch (error) {
    return errorResponse(error);
  }
}
