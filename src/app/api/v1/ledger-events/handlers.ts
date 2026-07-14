import { ledgerMutationInputSchema } from "@/application/services/ledger-service";
import { portableIdSchema } from "@/domain/shared/schemas";
import { AppError } from "@/lib/api/errors";
import { errorResponse, successResponse } from "@/lib/api/responses";
import { assertSameOrigin, parseBoundedJson, parsePathValue } from "@/lib/security/requests";

import { assertIfMatch, requireIdempotencyKey } from "../user-domain-handler-support";

interface LedgerHandlerService {
  list(assetId: string): unknown;
  readEvent(eventId: string): { readonly list: unknown };
  create(
    assetId: string,
    input: unknown,
    idempotencyKey: string,
  ): { readonly statusCode: number; readonly response: unknown; readonly replayed: boolean };
  update(eventId: string, input: unknown): unknown;
  delete(eventId: string): unknown;
}

export function createLedgerHandlers(dependencies: { readonly service: LedgerHandlerService }) {
  return {
    list: async (_request: Request, assetId: string): Promise<Response> => {
      try {
        const parsedAssetId = parsePathValue(assetId, portableIdSchema);
        return successResponse(await dependencies.service.list(parsedAssetId));
      } catch (error) {
        return errorResponse(error);
      }
    },

    create: async (request: Request, assetId: string): Promise<Response> => {
      try {
        assertSameOrigin(request);
        const parsedAssetId = parsePathValue(assetId, portableIdSchema);
        const idempotencyKey = requireIdempotencyKey(request);
        const input = await parseBoundedJson(request, ledgerMutationInputSchema, 32 * 1_024);
        const result = await dependencies.service.create(parsedAssetId, input, idempotencyKey);
        return successResponse(result.response, {
          status: result.statusCode,
          headers: { "idempotency-replayed": String(result.replayed) },
        });
      } catch (error) {
        return errorResponse(error);
      }
    },

    update: async (request: Request, eventId: string): Promise<Response> => {
      try {
        assertSameOrigin(request);
        const parsedEventId = parsePathValue(eventId, portableIdSchema);
        const current = await dependencies.service.readEvent(parsedEventId);
        assertIfMatch(request, current.list);
        const input = await parseBoundedJson(request, ledgerMutationInputSchema, 32 * 1_024);
        return successResponse(await dependencies.service.update(parsedEventId, input));
      } catch (error) {
        return errorResponse(error);
      }
    },

    remove: async (request: Request, eventId: string): Promise<Response> => {
      try {
        assertSameOrigin(request);
        if (request.headers.get("x-confirm-destructive") !== "delete-ledger-event") {
          throw new AppError({
            code: "INVALID_REQUEST",
            status: 400,
            message: "Ledger deletion requires explicit destructive confirmation.",
          });
        }
        const parsedEventId = parsePathValue(eventId, portableIdSchema);
        const current = await dependencies.service.readEvent(parsedEventId);
        assertIfMatch(request, current.list);
        return successResponse(await dependencies.service.delete(parsedEventId));
      } catch (error) {
        return errorResponse(error);
      }
    },
  };
}
