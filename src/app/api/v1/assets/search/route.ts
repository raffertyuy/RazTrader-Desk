import { createAssetSearchHandler } from "@/app/api/v1/assets/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    const root = getCompositionRoot();
    return await createAssetSearchHandler({
      service: root.marketWorkspace,
    })(request);
  } catch (error) {
    return errorResponse(error);
  }
}
