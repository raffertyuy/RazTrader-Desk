import { AppError } from "@/lib/api/errors";
import { createEtag } from "@/lib/api/responses";

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{16,128}$/;

export function assertIfMatch(request: Request, current: unknown): void {
  const supplied = request.headers.get("if-match");
  if (supplied === null || supplied.length > 100 || supplied !== createEtag(current)) {
    throw new AppError({
      code: "VERSION_CONFLICT",
      status: 412,
      message: "The resource changed after it was loaded.",
    });
  }
}

export function assertOptionalIfMatch(request: Request, current: unknown | null): void {
  const supplied = request.headers.get("if-match");
  if (supplied === null && current === null) return;
  assertIfMatch(request, current);
}

export function requireIdempotencyKey(request: Request): string {
  const key = request.headers.get("idempotency-key");
  if (key === null || !IDEMPOTENCY_KEY_PATTERN.test(key)) {
    throw new AppError({
      code: "INVALID_REQUEST",
      status: 400,
      message: "A valid Idempotency-Key header is required.",
    });
  }
  return key;
}

export function optionalIdempotencyKey(request: Request): string | null {
  const key = request.headers.get("idempotency-key");
  if (key === null) return null;
  if (!IDEMPOTENCY_KEY_PATTERN.test(key)) {
    throw new AppError({
      code: "INVALID_REQUEST",
      status: 400,
      message: "The Idempotency-Key header is invalid.",
    });
  }
  return key;
}

export function noContentResponse(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
