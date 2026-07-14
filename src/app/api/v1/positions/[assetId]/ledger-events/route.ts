import { getDefaultLedgerService } from "@/application/services/ledger-service";
import { createLedgerHandlers } from "@/app/api/v1/ledger-events/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { readonly params: Promise<{ readonly assetId: string }> };

export async function GET(request: Request, context: Context): Promise<Response> {
  try {
    getCompositionRoot();
    return await createLedgerHandlers({
      service: getDefaultLedgerService(),
    }).list(request, (await context.params).assetId);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: Context): Promise<Response> {
  try {
    getCompositionRoot();
    return await createLedgerHandlers({
      service: getDefaultLedgerService(),
    }).create(request, (await context.params).assetId);
  } catch (error) {
    return errorResponse(error);
  }
}
