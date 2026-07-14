import { personalTargetInputSchema } from "@/domain/planning/personal-target";
import { thesisInputSchema } from "@/domain/planning/thesis";
import { portableIdSchema } from "@/domain/shared/schemas";
import { AppError } from "@/lib/api/errors";
import { errorResponse, successResponse } from "@/lib/api/responses";
import { assertSameOrigin, parseBoundedJson, parsePathValue } from "@/lib/security/requests";

import {
  assertIfMatch,
  assertOptionalIfMatch,
  noContentResponse,
  requireIdempotencyKey,
} from "../user-domain-handler-support";

interface PlanningHandlerService {
  getThesis(assetId: string): unknown | null;
  saveThesis(
    assetId: string,
    input: unknown,
  ): { readonly thesis: unknown; readonly created: boolean };
  deleteThesis(assetId: string): boolean;
  listTargets(assetId: string): readonly unknown[];
  getTarget(targetId: string): unknown;
  createTarget(assetId: string, input: unknown, idempotencyKey?: string): unknown;
  updateTarget(targetId: string, input: unknown): unknown;
  deleteTarget(targetId: string): boolean;
}

function targetAssetId(target: unknown): string {
  if (
    typeof target === "object" &&
    target !== null &&
    "assetId" in target &&
    typeof target.assetId === "string"
  ) {
    return parsePathValue(target.assetId, portableIdSchema);
  }
  throw new AppError({
    code: "INTERNAL_ERROR",
    status: 500,
    message: "The local target record is invalid.",
  });
}

export function createPlanningHandlers(dependencies: { readonly service: PlanningHandlerService }) {
  return {
    getThesis: async (_request: Request, assetId: string): Promise<Response> => {
      try {
        const parsedAssetId = parsePathValue(assetId, portableIdSchema);
        return successResponse(await dependencies.service.getThesis(parsedAssetId));
      } catch (error) {
        return errorResponse(error);
      }
    },

    putThesis: async (request: Request, assetId: string): Promise<Response> => {
      try {
        assertSameOrigin(request);
        const parsedAssetId = parsePathValue(assetId, portableIdSchema);
        const current = await dependencies.service.getThesis(parsedAssetId);
        assertOptionalIfMatch(request, current);
        const input = await parseBoundedJson(request, thesisInputSchema, 64 * 1_024);
        const result = await dependencies.service.saveThesis(parsedAssetId, input);
        return successResponse(result.thesis, { status: result.created ? 201 : 200 });
      } catch (error) {
        return errorResponse(error);
      }
    },

    deleteThesis: async (request: Request, assetId: string): Promise<Response> => {
      try {
        assertSameOrigin(request);
        const parsedAssetId = parsePathValue(assetId, portableIdSchema);
        const current = await dependencies.service.getThesis(parsedAssetId);
        assertIfMatch(request, current);
        await dependencies.service.deleteThesis(parsedAssetId);
        return noContentResponse();
      } catch (error) {
        return errorResponse(error);
      }
    },

    listTargets: async (_request: Request, assetId: string): Promise<Response> => {
      try {
        const parsedAssetId = parsePathValue(assetId, portableIdSchema);
        return successResponse(await dependencies.service.listTargets(parsedAssetId));
      } catch (error) {
        return errorResponse(error);
      }
    },

    createTarget: async (request: Request, assetId: string): Promise<Response> => {
      try {
        assertSameOrigin(request);
        const parsedAssetId = parsePathValue(assetId, portableIdSchema);
        const idempotencyKey = requireIdempotencyKey(request);
        const input = await parseBoundedJson(request, personalTargetInputSchema, 32 * 1_024);
        return successResponse(
          await dependencies.service.createTarget(parsedAssetId, input, idempotencyKey),
          {
            status: 201,
          },
        );
      } catch (error) {
        return errorResponse(error);
      }
    },

    updateTarget: async (request: Request, targetId: string): Promise<Response> => {
      try {
        assertSameOrigin(request);
        const parsedTargetId = parsePathValue(targetId, portableIdSchema);
        const current = await dependencies.service.getTarget(parsedTargetId);
        assertIfMatch(request, await dependencies.service.listTargets(targetAssetId(current)));
        const input = await parseBoundedJson(request, personalTargetInputSchema, 32 * 1_024);
        return successResponse(await dependencies.service.updateTarget(parsedTargetId, input));
      } catch (error) {
        return errorResponse(error);
      }
    },

    deleteTarget: async (request: Request, targetId: string): Promise<Response> => {
      try {
        assertSameOrigin(request);
        const parsedTargetId = parsePathValue(targetId, portableIdSchema);
        const current = await dependencies.service.getTarget(parsedTargetId);
        assertIfMatch(request, await dependencies.service.listTargets(targetAssetId(current)));
        await dependencies.service.deleteTarget(parsedTargetId);
        return noContentResponse();
      } catch (error) {
        return errorResponse(error);
      }
    },
  };
}
