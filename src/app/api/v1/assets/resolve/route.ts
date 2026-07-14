import { createAssetResolveHandler } from "@/app/api/v1/assets/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  try {
    const root = getCompositionRoot();
    return await createAssetResolveHandler({
      service: root.marketWorkspace,
    })(request);
  } catch (error) {
    return errorResponse(error);
  }
}
