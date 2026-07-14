import type { ConfirmRestoreRequest } from "@/application/services/backup-service";
import { requireIdempotencyKey } from "@/app/api/v1/user-domain-handler-support";
import { AppError } from "@/lib/api/errors";
import { errorResponse, successResponse } from "@/lib/api/responses";
import { assertSameOrigin, parseBoundedJson } from "@/lib/security/requests";
import { z } from "zod";

const MAX_BACKUP_BYTES = 10_485_760;
const confirmRestoreSchema = z
  .object({
    restoreToken: z.string().min(32).max(512),
    checksumSha256: z.string().regex(/^[a-f0-9]{64}$/),
    replaceExistingConfirmed: z.boolean(),
  })
  .strict();

interface ExportService {
  exportBackup(): Promise<{ readonly exportedAt: string }>;
}
interface PreviewService {
  previewRestore(input: string | Uint8Array): Promise<unknown>;
}
interface ConfirmService {
  confirmRestore(request: ConfirmRestoreRequest): Promise<unknown>;
}

interface AsyncIdempotency {
  executeAsync<T>(
    request: {
      readonly scope: string;
      readonly key: string;
      readonly canonicalRequest: string;
      readonly nowMs: number;
    },
    operation: () => Promise<{ readonly statusCode: number; readonly response: T }>,
  ): Promise<{ readonly statusCode: number; readonly response: T; readonly replayed: boolean }>;
}

function mapIdempotencyError(error: unknown): never {
  const code =
    typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
  if (code === "IDEMPOTENCY_KEY_REUSED" || code === "IDEMPOTENCY_REQUEST_IN_PROGRESS") {
    throw new AppError({
      code: "IDEMPOTENCY_CONFLICT",
      status: 409,
      message: "The idempotency key conflicts with an existing restore confirmation.",
      cause: error,
    });
  }
  throw error;
}

function jsonHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  headers.set("cache-control", "no-store");
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("x-content-type-options", "nosniff");
  return headers;
}

async function readBoundedBytes(request: Request, maximumBytes: number): Promise<Uint8Array> {
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    const value = Number(declared);
    if (!Number.isSafeInteger(value) || value < 0 || value > maximumBytes) {
      throw new AppError({
        code: "PAYLOAD_TOO_LARGE",
        status: 413,
        message: "The backup exceeds the 10 MiB restore limit.",
      });
    }
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength > maximumBytes) {
    throw new AppError({
      code: "PAYLOAD_TOO_LARGE",
      status: 413,
      message: "The backup exceeds the 10 MiB restore limit.",
    });
  }
  return bytes;
}

export function createBackupExportHandler(dependencies: {
  readonly service: ExportService;
}): () => Promise<Response> {
  return async () => {
    try {
      const document = await dependencies.service.exportBackup();
      const stamp = String(document.exportedAt).replace(/[:.]/g, "-");
      return Response.json(document, {
        headers: jsonHeaders({
          "content-disposition": `attachment; filename="raz-trader-backup-${stamp}.json"`,
        }),
      });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export function createBackupRestorePreviewHandler(dependencies: {
  readonly service: PreviewService;
}): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      assertSameOrigin(request);
      const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
      if (contentType.startsWith("application/json")) {
        const bytes = await readBoundedBytes(request, MAX_BACKUP_BYTES);
        const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        const preview = await dependencies.service.previewRestore(text);
        return successResponse(preview, { etag: false });
      }
      if (contentType.startsWith("multipart/form-data")) {
        const form = await request.formData();
        const file = form.get("file");
        if (!(file instanceof File)) {
          throw new AppError({
            code: "INVALID_REQUEST",
            status: 400,
            message: "Restore preview requires one JSON backup file.",
          });
        }
        if (file.size > MAX_BACKUP_BYTES) {
          throw new AppError({
            code: "PAYLOAD_TOO_LARGE",
            status: 413,
            message: "The backup exceeds the 10 MiB restore limit.",
          });
        }
        const preview = await dependencies.service.previewRestore(
          new Uint8Array(await file.arrayBuffer()),
        );
        return successResponse(preview, { etag: false });
      }
      throw new AppError({
        code: "INVALID_REQUEST",
        status: 415,
        message: "Restore preview requires application/json or multipart/form-data.",
      });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export function createBackupRestoreConfirmHandler(dependencies: {
  readonly service: ConfirmService;
  readonly idempotency?: AsyncIdempotency;
  readonly nowMs?: () => number;
}): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      assertSameOrigin(request);
      const idempotencyKey = requireIdempotencyKey(request);
      const input = await parseBoundedJson(request, confirmRestoreSchema, 64 * 1_024);
      let result: unknown;
      try {
        result =
          dependencies.idempotency === undefined
            ? await dependencies.service.confirmRestore(input)
            : (
                await dependencies.idempotency.executeAsync(
                  {
                    scope: "backup:restore:confirm",
                    key: idempotencyKey,
                    canonicalRequest: JSON.stringify(input),
                    nowMs: dependencies.nowMs?.() ?? Date.now(),
                  },
                  async () => ({
                    statusCode: 200,
                    response: await dependencies.service.confirmRestore(input),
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
