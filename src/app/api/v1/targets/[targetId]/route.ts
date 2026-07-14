import { getDefaultPlanningService } from "@/application/services/planning-service";
import { createPlanningHandlers } from "@/app/api/v1/planning/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";

type Context = { readonly params: Promise<{ readonly targetId: string }> };

function handlers() {
  getCompositionRoot();
  return createPlanningHandlers({
    service: getDefaultPlanningService(),
  });
}

export async function PATCH(request: Request, context: Context): Promise<Response> {
  try {
    return await handlers().updateTarget(request, (await context.params).targetId);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context): Promise<Response> {
  try {
    return await handlers().deleteTarget(request, (await context.params).targetId);
  } catch (error) {
    return errorResponse(error);
  }
}
