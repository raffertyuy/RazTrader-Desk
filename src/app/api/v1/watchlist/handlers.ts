import { portableIdSchema } from "@/domain/shared/schemas";
import {
  type WatchlistMembershipRevisionSnapshot,
  watchlistMembershipRevision,
} from "@/application/services/watchlist-service";
import { createEtag, errorResponse, successResponse } from "@/lib/api/responses";
import { assertSameOrigin, parseBoundedJson, parsePathValue } from "@/lib/security/requests";
import { z } from "zod";

import {
  assertIfMatch,
  noContentResponse,
  optionalIdempotencyKey,
} from "../user-domain-handler-support";

const addSchema = z.object({ assetId: portableIdSchema }).strict();
const assetIdsSchema = z
  .array(portableIdSchema)
  .max(500)
  .refine((assetIds) => new Set(assetIds).size === assetIds.length, {
    message: "Watchlist order cannot contain duplicate assets.",
  });
const reorderSchema = z.object({ assetIds: assetIdsSchema }).strict();
const refreshSchema = z.object({ visibleAssetIds: assetIdsSchema.optional() }).strict();

interface WatchlistHandlerService {
  read(): WatchlistMembershipRevisionSnapshot;
  add(assetId: string): { readonly item: unknown; readonly created: boolean };
  remove(assetId: string): boolean;
  reorder(assetIds: readonly string[]): WatchlistMembershipRevisionSnapshot;
}

interface WatchlistRefreshService {
  refresh(visibleAssetIds: readonly string[] | null): unknown;
}

export function createWatchlistHandlers(dependencies: {
  readonly service: WatchlistHandlerService;
  readonly refreshService?: WatchlistRefreshService;
}) {
  const responseForSnapshot = (snapshot: WatchlistMembershipRevisionSnapshot): Response =>
    successResponse(snapshot, {
      etag: false,
      headers: { etag: createEtag(watchlistMembershipRevision(snapshot)) },
    });

  return {
    get: async (_request: Request): Promise<Response> => {
      try {
        void _request;
        return responseForSnapshot(await dependencies.service.read());
      } catch (error) {
        return errorResponse(error);
      }
    },

    add: async (request: Request): Promise<Response> => {
      try {
        assertSameOrigin(request);
        const input = await parseBoundedJson(request, addSchema, 8 * 1_024);
        const result = await dependencies.service.add(input.assetId);
        return successResponse(result.item, { status: result.created ? 201 : 200 });
      } catch (error) {
        return errorResponse(error);
      }
    },

    remove: async (request: Request, assetId: string): Promise<Response> => {
      try {
        assertSameOrigin(request);
        const parsedAssetId = parsePathValue(assetId, portableIdSchema);
        assertIfMatch(request, watchlistMembershipRevision(await dependencies.service.read()));
        await dependencies.service.remove(parsedAssetId);
        return noContentResponse();
      } catch (error) {
        return errorResponse(error);
      }
    },

    reorder: async (request: Request): Promise<Response> => {
      try {
        assertSameOrigin(request);
        assertIfMatch(request, watchlistMembershipRevision(await dependencies.service.read()));
        const input = await parseBoundedJson(request, reorderSchema, 64 * 1_024);
        return responseForSnapshot(await dependencies.service.reorder(input.assetIds));
      } catch (error) {
        return errorResponse(error);
      }
    },

    refresh: async (request: Request): Promise<Response> => {
      try {
        assertSameOrigin(request);
        optionalIdempotencyKey(request);
        let visibleAssetIds: readonly string[] | null = null;
        if (request.body !== null) {
          const input = await parseBoundedJson(request, refreshSchema, 64 * 1_024);
          visibleAssetIds = input.visibleAssetIds ?? null;
        }
        return successResponse(await dependencies.refreshService?.refresh(visibleAssetIds), {
          etag: false,
        });
      } catch (error) {
        return errorResponse(error);
      }
    },
  };
}
