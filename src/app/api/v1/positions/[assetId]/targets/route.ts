import { getDefaultPlanningService } from "@/application/services/planning-service";
import { createPlanningHandlers } from "@/app/api/v1/planning/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { readonly params: Promise<{ readonly assetId: string }> };

function handlers() {
  getCompositionRoot();
  return createPlanningHandlers({
    service: getDefaultPlanningService(),
  });
}

export async function GET(request: Request, context: Context): Promise<Response> {
  try {
    return await handlers().listTargets(request, (await context.params).assetId);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: Context): Promise<Response> {
  try {
    return await handlers().createTarget(request, (await context.params).assetId);
  } catch (error) {
    return errorResponse(error);
  }
}
