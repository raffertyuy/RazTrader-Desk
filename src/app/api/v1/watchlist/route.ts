import { getDefaultWatchlistService } from "@/application/services/watchlist-service";
import { createWatchlistHandlers } from "@/app/api/v1/watchlist/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    getCompositionRoot();
    return await createWatchlistHandlers({
      service: getDefaultWatchlistService(),
    }).get(request);
  } catch (error) {
    return errorResponse(error);
  }
}
