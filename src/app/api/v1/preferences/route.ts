import { getDefaultPreferencesService } from "@/application/services/preferences-service";
import { createPreferencesHandlers } from "@/app/api/v1/preferences/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    getCompositionRoot();
    return await createPreferencesHandlers({
      service: getDefaultPreferencesService(),
    }).get(request);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request): Promise<Response> {
  try {
    getCompositionRoot();
    return await createPreferencesHandlers({
      service: getDefaultPreferencesService(),
    }).patch(request);
  } catch (error) {
    return errorResponse(error);
  }
}
