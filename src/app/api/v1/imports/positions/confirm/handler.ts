import type { ConfirmImportRequest } from "@/application/services/import-confirmation-service";
import { requireIdempotencyKey } from "@/app/api/v1/user-domain-handler-support";
import { AppError } from "@/lib/api/errors";
import { errorResponse, successResponse } from "@/lib/api/responses";
import { assertSameOrigin, parseBoundedJson } from "@/lib/security/requests";
import { z } from "zod";

const confirmImportSchema = z
  .object({
    previewToken: z.string().min(32).max(512),
    contentSha256: z.string().regex(/^[a-f0-9]{64}$/),
    csvText: z.string().min(1).max(1_048_576),
    mode: z.enum(["ADD_NEW_ONLY", "RESET_MATCHING"]),
    timezone: z.string().min(1).max(100),
    fileName: z.string().max(255).nullable().optional(),
    resetConfirmed: z.boolean(),
  })
  .strict();

export interface ImportConfirmHandlerDependencies {
  readonly service: {
    confirm(request: ConfirmImportRequest): Promise<unknown>;
  };
  readonly idempotency?: {
    executeAsync<T>(
      request: {
        readonly scope: string;
        readonly key: string;
        readonly canonicalRequest: string;
        readonly nowMs: number;
      },
      operation: () => Promise<{ readonly statusCode: number; readonly response: T }>,
    ): Promise<{ readonly statusCode: number; readonly response: T; readonly replayed: boolean }>;
  };
  readonly nowMs?: () => number;
}

function mapIdempotencyError(error: unknown): never {
  const code =
    typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
  if (code === "IDEMPOTENCY_KEY_REUSED" || code === "IDEMPOTENCY_REQUEST_IN_PROGRESS") {
    throw new AppError({
      code: "IDEMPOTENCY_CONFLICT",
      status: 409,
      message: "The idempotency key conflicts with an existing import confirmation.",
      cause: error,
    });
  }
  throw error;
}

export function createImportConfirmHandler(
  dependencies: ImportConfirmHandlerDependencies,
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      assertSameOrigin(request);
      const idempotencyKey = requireIdempotencyKey(request);
      const input = await parseBoundedJson(request, confirmImportSchema, 2_200_000);
      let result: unknown;
      try {
        result =
          dependencies.idempotency === undefined
            ? await dependencies.service.confirm(input)
            : (
                await dependencies.idempotency.executeAsync(
                  {
                    scope: "import:confirm",
                    key: idempotencyKey,
                    canonicalRequest: JSON.stringify({
                      previewToken: input.previewToken,
                      contentSha256: input.contentSha256,
                      mode: input.mode,
                      timezone: input.timezone,
                      fileName: input.fileName ?? null,
                      resetConfirmed: input.resetConfirmed,
                    }),
                    nowMs: dependencies.nowMs?.() ?? Date.now(),
                  },
                  async () => ({
                    statusCode: 200,
                    response: await dependencies.service.confirm(input),
                  }),
                )
              ).response;
      } catch (error) {
        mapIdempotencyError(error);
      }
      return successResponse(result, { etag: false });
    } catch (error) {
      return errorResponse(error);
    }
  };
}
