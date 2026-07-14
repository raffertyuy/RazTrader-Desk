import { getDefaultLedgerService } from "@/application/services/ledger-service";
import { getDefaultPlanningService } from "@/application/services/planning-service";
import { getDefaultPortfolioService } from "@/application/services/portfolio-service";
import { createPortfolioHandlers } from "@/app/api/v1/portfolio/handlers";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { errorResponse } from "@/lib/api/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    getCompositionRoot();
    return await createPortfolioHandlers({
      portfolio: getDefaultPortfolioService(),
      ledger: getDefaultLedgerService(),
      planning: getDefaultPlanningService(),
    }).getPortfolio(request);
  } catch (error) {
    return errorResponse(error);
  }
}
