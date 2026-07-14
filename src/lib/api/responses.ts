import { createHash, randomUUID } from "node:crypto";

import { AppError, errorFromUnknown } from "./errors";

export interface ResponseOptions {
  readonly requestId?: string;
  readonly generatedAt?: Date | string;
  readonly status?: number;
  readonly headers?: HeadersInit;
  readonly etag?: boolean;
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>).sort(([left], [right]) =>
    left.localeCompare(right),
  );
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(",")}}`;
}

export function createEtag(value: unknown): string {
  const digest = createHash("sha256").update(canonicalJson(value)).digest("base64url");
  return `"${digest}"`;
}

function baseHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  headers.set("cache-control", "no-store");
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("x-content-type-options", "nosniff");
  return headers;
}

export function successResponse<T>(data: T, options: ResponseOptions = {}): Response {
  const generatedAt =
    options.generatedAt instanceof Date
      ? options.generatedAt.toISOString()
      : (options.generatedAt ?? new Date().toISOString());
  const body = {
    data,
    meta: { requestId: options.requestId ?? randomUUID(), generatedAt },
  };
  const headers = baseHeaders(options.headers);
  if (options.etag !== false) headers.set("etag", createEtag(data));
  return Response.json(body, { status: options.status ?? 200, headers });
}

export function errorResponse(error: unknown, options: ResponseOptions = {}): Response {
  const applicationError = errorFromUnknown(error);
  const requestId = options.requestId ?? randomUUID();
  const headers = baseHeaders(options.headers);
  if (applicationError.retryAfterSeconds !== null) {
    headers.set("retry-after", String(applicationError.retryAfterSeconds));
  }
  return Response.json(
    {
      error: {
        code: applicationError.code,
        message: applicationError.message,
        status: applicationError.status,
        requestId,
        retryable: applicationError.retryable,
        retryAfterSeconds: applicationError.retryAfterSeconds,
        issues: applicationError.issues,
      },
    },
    { status: applicationError.status, headers },
  );
}

export function notFound(message = "The requested local resource was not found."): AppError {
  return new AppError({ code: "NOT_FOUND", status: 404, message });
}
