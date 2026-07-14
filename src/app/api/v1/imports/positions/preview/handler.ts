import type { ImportPreviewRequest } from "@/application/services/import-preview-service";
import { successResponse, errorResponse } from "@/lib/api/responses";
import { AppError, issuesFromZod } from "@/lib/api/errors";
import { assertSameOrigin, parseBoundedJson } from "@/lib/security/requests";
import { z } from "zod";

const importModeSchema = z.enum(["ADD_NEW_ONLY", "RESET_MATCHING"]);
const jsonPreviewSchema = z
  .object({
    csvText: z.string().min(1).max(1_048_576),
    mode: importModeSchema,
    fileName: z.string().max(255).nullable(),
    timezone: z.string().min(1).max(100),
  })
  .strict();
const multipartFieldsSchema = z
  .object({
    mode: importModeSchema,
    timezone: z.string().min(1).max(100),
  })
  .strict();

export interface ImportPreviewHandlerDependencies {
  readonly service: {
    preview(request: ImportPreviewRequest): Promise<unknown>;
  };
}

function assertDeclaredSize(request: Request, maximumBytes: number): void {
  const declared = request.headers.get("content-length");
  if (declared === null) return;
  const bytes = Number(declared);
  if (!Number.isSafeInteger(bytes) || bytes < 0 || bytes > maximumBytes) {
    throw new AppError({
      code: "PAYLOAD_TOO_LARGE",
      status: 413,
      message: "The import request exceeds its bounded input limit.",
    });
  }
}

export function createImportPreviewHandler(
  dependencies: ImportPreviewHandlerDependencies,
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      assertSameOrigin(request);
      const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
      if (contentType.startsWith("application/json")) {
        const input = await parseBoundedJson(request, jsonPreviewSchema, 2_200_000);
        const preview = await dependencies.service.preview({
          csv: input.csvText,
          mode: input.mode,
          fileName: input.fileName,
          timezone: input.timezone,
        });
        return successResponse(preview, { etag: false });
      }
      if (contentType.startsWith("multipart/form-data")) {
        assertDeclaredSize(request, 1_200_000);
        const form = await request.formData();
        const file = form.get("file");
        const fields = multipartFieldsSchema.safeParse({
          mode: form.get("mode"),
          timezone: form.get("timezone"),
        });
        if (!(file instanceof File) || !fields.success) {
          throw new AppError({
            code: "INVALID_REQUEST",
            status: 400,
            message: "Multipart import preview requires one CSV file, mode, and timezone.",
            issues: fields.success ? [] : issuesFromZod(fields.error),
          });
        }
        if (file.size > 1_048_576) {
          throw new AppError({
            code: "PAYLOAD_TOO_LARGE",
            status: 413,
            message: "The CSV exceeds the 1 MiB input limit.",
          });
        }
        const preview = await dependencies.service.preview({
          csv: new Uint8Array(await file.arrayBuffer()),
          mode: fields.data.mode,
          fileName: file.name,
          timezone: fields.data.timezone,
        });
        return successResponse(preview, { etag: false });
      }
      throw new AppError({
        code: "INVALID_REQUEST",
        status: 415,
        message: "Import preview requires application/json or multipart/form-data.",
      });
    } catch (error) {
      return errorResponse(error);
    }
  };
}
