import { getDefaultLedgerService } from "@/application/services/ledger-service";
import { createLedgerHandlers } from "@/app/api/v1/ledger-events/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";

type Context = { readonly params: Promise<{ readonly eventId: string }> };

export async function PATCH(request: Request, context: Context): Promise<Response> {
  try {
    getCompositionRoot();
    return await createLedgerHandlers({
      service: getDefaultLedgerService(),
    }).update(request, (await context.params).eventId);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context): Promise<Response> {
  try {
    getCompositionRoot();
    return await createLedgerHandlers({
      service: getDefaultLedgerService(),
    }).remove(request, (await context.params).eventId);
  } catch (error) {
    return errorResponse(error);
  }
}
