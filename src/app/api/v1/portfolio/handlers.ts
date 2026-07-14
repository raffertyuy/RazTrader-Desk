import { currencyCodeSchema, portableIdSchema } from "@/domain/shared/schemas";
import { errorResponse, successResponse } from "@/lib/api/responses";
import { parsePathValue, parseSearchParams } from "@/lib/security/requests";
import { z } from "zod";

const portfolioQuerySchema = z.object({ baseCurrency: currencyCodeSchema.optional() }).strict();

interface PortfolioHandlerService {
  read(baseCurrency?: string): unknown;
  getPosition(assetId: string): unknown;
}

interface PositionLedgerService {
  list(assetId: string): { readonly events: readonly unknown[] };
}

interface PositionPlanningService {
  getThesis(assetId: string): unknown | null;
  listTargets(assetId: string): readonly unknown[];
}

export function createPortfolioHandlers(dependencies: {
  readonly portfolio: PortfolioHandlerService;
  readonly ledger: PositionLedgerService;
  readonly planning: PositionPlanningService;
}) {
  return {
    getPortfolio: async (request: Request): Promise<Response> => {
      try {
        const query = parseSearchParams(new URL(request.url).searchParams, portfolioQuerySchema);
        return successResponse(await dependencies.portfolio.read(query.baseCurrency));
      } catch (error) {
        return errorResponse(error);
      }
    },

    getPosition: async (_request: Request, assetId: string): Promise<Response> => {
      try {
        const parsedAssetId = parsePathValue(assetId, portableIdSchema);
        const position = await dependencies.portfolio.getPosition(parsedAssetId);
        const ledger = await dependencies.ledger.list(parsedAssetId);
        const thesis = await dependencies.planning.getThesis(parsedAssetId);
        const targets = await dependencies.planning.listTargets(parsedAssetId);
        return successResponse({ position, ledger: ledger.events, thesis, targets });
      } catch (error) {
        return errorResponse(error);
      }
    },
  };
}
