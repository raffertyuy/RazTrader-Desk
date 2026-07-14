import { preferencesPatchSchema } from "@/application/services/preferences-service";
import { errorResponse, successResponse } from "@/lib/api/responses";
import { assertSameOrigin, parseBoundedJson } from "@/lib/security/requests";

import { assertIfMatch } from "../user-domain-handler-support";

interface PreferencesHandlerService {
  get(): unknown;
  update(input: unknown): unknown;
}

export function createPreferencesHandlers(dependencies: {
  readonly service: PreferencesHandlerService;
}) {
  return {
    get: async (_request: Request): Promise<Response> => {
      try {
        void _request;
        return successResponse(await dependencies.service.get());
      } catch (error) {
        return errorResponse(error);
      }
    },

    patch: async (request: Request): Promise<Response> => {
      try {
        assertSameOrigin(request);
        assertIfMatch(request, await dependencies.service.get());
        const input = await parseBoundedJson(request, preferencesPatchSchema, 16 * 1_024);
        return successResponse(await dependencies.service.update(input));
      } catch (error) {
        return errorResponse(error);
      }
    },
  };
}
