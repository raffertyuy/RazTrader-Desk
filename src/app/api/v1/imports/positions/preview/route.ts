import { createImportPreviewHandler } from "@/app/api/v1/imports/positions/preview/handler";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  try {
    const root = getCompositionRoot();
    return await createImportPreviewHandler({
      service: root.importPreviewService,
    })(request);
  } catch (error) {
    return errorResponse(error);
  }
}
