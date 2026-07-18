import { getDefaultIbkrDiagnosticsService } from "@/application/services/ibkr-diagnostics-service";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse, successResponse } from "@/lib/api/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    getCompositionRoot();
    const status = await getDefaultIbkrDiagnosticsService().getStatus(request.signal);
    return successResponse(status, { etag: false });
  } catch (error) {
    return errorResponse(error);
  }
}
