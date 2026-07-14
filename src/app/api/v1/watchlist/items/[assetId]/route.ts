import { getDefaultWatchlistService } from "@/application/services/watchlist-service";
import { createWatchlistHandlers } from "@/app/api/v1/watchlist/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";

export async function DELETE(
  request: Request,
  context: { readonly params: Promise<{ readonly assetId: string }> },
): Promise<Response> {
  try {
    getCompositionRoot();
    return await createWatchlistHandlers({
      service: getDefaultWatchlistService(),
    }).remove(request, (await context.params).assetId);
  } catch (error) {
    return errorResponse(error);
  }
}
