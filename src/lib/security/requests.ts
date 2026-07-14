import { createHash } from "node:crypto";
import { isIP } from "node:net";

import type { ZodType } from "zod";

import { AppError, issuesFromZod } from "../api/errors";

export const DEFAULT_JSON_BODY_LIMIT = 256 * 1024;

export function assertJsonContentType(request: Request): void {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (contentType !== "application/json") {
    throw new AppError({
      code: "INVALID_REQUEST",
      status: 415,
      message: "This operation requires an application/json request body.",
    });
  }
}

function normalizedRequestTargetOrigin(request: Request): string | null {
  const host = request.headers.get("host");
  if (host === null || host.length === 0) return null;

  let target: URL;
  try {
    // Supported local commands expose direct HTTP only. Next.js can derive
    // request.url's scheme from client-supplied X-Forwarded-Proto, so it is not
    // a transport authority for this non-proxied runtime.
    target = new URL(`http://${host}`);
  } catch {
    return null;
  }
  if (
    target.username !== "" ||
    target.password !== "" ||
    target.pathname !== "/" ||
    target.search !== "" ||
    target.hash !== ""
  ) {
    return null;
  }

  const hostname =
    target.hostname.startsWith("[") && target.hostname.endsWith("]")
      ? target.hostname.slice(1, -1)
      : target.hostname;
  if (hostname !== "localhost" && isIP(hostname) === 0) return null;

  return target.origin;
}

function normalizedBrowserOrigin(value: string | null): string | null {
  if (value === null) return null;

  let origin: URL;
  try {
    origin = new URL(value);
  } catch {
    return null;
  }
  if (
    (origin.protocol !== "http:" && origin.protocol !== "https:") ||
    origin.username !== "" ||
    origin.password !== "" ||
    origin.pathname !== "/" ||
    origin.search !== "" ||
    origin.hash !== ""
  ) {
    return null;
  }
  return origin.origin;
}

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  const normalized = normalizedBrowserOrigin(origin);
  const targetOrigin = normalizedRequestTargetOrigin(request);

  if (
    targetOrigin === null ||
    normalized !== targetOrigin ||
    (fetchSite !== null && fetchSite !== "same-origin")
  ) {
    throw new AppError({
      code: "ORIGIN_NOT_ALLOWED",
      status: 403,
      message: "The mutation was rejected because it did not originate from this local app.",
    });
  }
}

export async function parseBoundedJson<T>(
  request: Request,
  schema: ZodType<T>,
  maximumBytes = DEFAULT_JSON_BODY_LIMIT,
): Promise<T> {
  assertJsonContentType(request);
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const bytes = Number(declaredLength);
    if (!Number.isSafeInteger(bytes) || bytes < 0 || bytes > maximumBytes) {
      throw new AppError({
        code: "PAYLOAD_TOO_LARGE",
        status: 413,
        message: `The request body exceeds the ${maximumBytes}-byte limit.`,
      });
    }
  }

  const buffer = await request.arrayBuffer();
  if (buffer.byteLength > maximumBytes) {
    throw new AppError({
      code: "PAYLOAD_TOO_LARGE",
      status: 413,
      message: `The request body exceeds the ${maximumBytes}-byte limit.`,
    });
  }

  let unknownValue: unknown;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    unknownValue = JSON.parse(text) as unknown;
  } catch {
    throw new AppError({
      code: "INVALID_REQUEST",
      status: 400,
      message: "The request body is not valid UTF-8 JSON.",
    });
  }

  const result = schema.safeParse(unknownValue);
  if (!result.success) {
    throw new AppError({
      code: "INVALID_REQUEST",
      status: 400,
      message: "The request body failed validation.",
      issues: issuesFromZod(result.error),
    });
  }
  return result.data;
}

export function parseSearchParams<T>(searchParams: URLSearchParams, schema: ZodType<T>): T {
  const input: Record<string, string | string[]> = {};
  for (const key of new Set(searchParams.keys())) {
    const values = searchParams.getAll(key);
    input[key] = values.length === 1 ? (values[0] ?? "") : values;
  }
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError({
      code: "INVALID_REQUEST",
      status: 400,
      message: "The request query failed validation.",
      issues: issuesFromZod(result.error),
    });
  }
  return result.data;
}

export function parsePathValue<T>(value: string, schema: ZodType<T>): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new AppError({
      code: "INVALID_REQUEST",
      status: 400,
      message: "The request path failed validation.",
      issues: issuesFromZod(result.error),
    });
  }
  return result.data;
}

export function requestDigest(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
