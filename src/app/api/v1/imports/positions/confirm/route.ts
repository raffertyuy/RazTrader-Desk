import { createImportConfirmHandler } from "@/app/api/v1/imports/positions/confirm/handler";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  try {
    const root = getCompositionRoot();
    return await createImportConfirmHandler({
      service: root.importConfirmationService,
      idempotency: root.idempotency,
    })(request);
  } catch (error) {
    return errorResponse(error);
  }
}
