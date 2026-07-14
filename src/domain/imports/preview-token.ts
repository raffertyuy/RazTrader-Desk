import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import type { ImportMode } from "@/domain/imports/import-preview";

const TOKEN_VERSION = "v1";
const MAX_TOKEN_LENGTH = 512;
const MAX_TOKEN_LIFETIME_MS = 15 * 60 * 1_000;
const sha256Pattern = /^[a-f0-9]{64}$/;

export interface ImportPreviewTokenClaims {
  readonly contentSha256: string;
  readonly decisionSha256: string;
  readonly mode: ImportMode;
  readonly timezone: string;
  readonly issuedAtMs: number;
  readonly expiresAtMs: number;
}

export type ImportPreviewTokenErrorCode = "INVALID_PREVIEW_TOKEN" | "PREVIEW_TOKEN_EXPIRED";

export class ImportPreviewTokenError extends Error {
  readonly code: ImportPreviewTokenErrorCode;

  constructor(code: ImportPreviewTokenErrorCode, message: string) {
    super(message);
    this.name = "ImportPreviewTokenError";
    this.code = code;
  }
}

function secretBytes(secret: string | Uint8Array): Uint8Array {
  const bytes = typeof secret === "string" ? new TextEncoder().encode(secret) : secret;
  if (bytes.byteLength < 32) {
    throw new ImportPreviewTokenError(
      "INVALID_PREVIEW_TOKEN",
      "Preview token secret must contain at least 32 bytes.",
    );
  }
  return bytes;
}

function validateClaims(value: unknown): ImportPreviewTokenClaims {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ImportPreviewTokenError("INVALID_PREVIEW_TOKEN", "Preview token claims are invalid.");
  }
  const record = value as Record<string, unknown>;
  const expectedKeys = [
    "contentSha256",
    "decisionSha256",
    "mode",
    "timezone",
    "issuedAtMs",
    "expiresAtMs",
  ];
  if (
    Object.keys(record).length !== expectedKeys.length ||
    expectedKeys.some((key) => !(key in record)) ||
    typeof record.contentSha256 !== "string" ||
    !sha256Pattern.test(record.contentSha256) ||
    typeof record.decisionSha256 !== "string" ||
    !sha256Pattern.test(record.decisionSha256) ||
    (record.mode !== "ADD_NEW_ONLY" && record.mode !== "RESET_MATCHING") ||
    typeof record.timezone !== "string" ||
    record.timezone.length < 1 ||
    record.timezone.length > 100 ||
    !isValidIanaTimezone(record.timezone) ||
    !Number.isSafeInteger(record.issuedAtMs) ||
    !Number.isSafeInteger(record.expiresAtMs) ||
    Number(record.issuedAtMs) < 0 ||
    Number(record.expiresAtMs) <= Number(record.issuedAtMs) ||
    Number(record.expiresAtMs) - Number(record.issuedAtMs) > MAX_TOKEN_LIFETIME_MS
  ) {
    throw new ImportPreviewTokenError("INVALID_PREVIEW_TOKEN", "Preview token claims are invalid.");
  }

  return record as unknown as ImportPreviewTokenClaims;
}

function isValidIanaTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(0);
    return true;
  } catch {
    return false;
  }
}

function serializeClaims(claims: ImportPreviewTokenClaims): string {
  const validated = validateClaims(claims);
  return JSON.stringify({
    contentSha256: validated.contentSha256,
    decisionSha256: validated.decisionSha256,
    mode: validated.mode,
    timezone: validated.timezone,
    issuedAtMs: validated.issuedAtMs,
    expiresAtMs: validated.expiresAtMs,
  });
}

export function computeCsvSha256(input: string | Uint8Array): string {
  return createHash("sha256").update(input).digest("hex");
}

export function createImportPreviewToken(
  claims: ImportPreviewTokenClaims,
  secret: string | Uint8Array,
): string {
  const payload = Buffer.from(serializeClaims(claims), "utf8").toString("base64url");
  const signature = createHmac("sha256", secretBytes(secret))
    .update(`${TOKEN_VERSION}.${payload}`, "utf8")
    .digest("base64url");
  const token = `${TOKEN_VERSION}.${payload}.${signature}`;
  if (token.length > MAX_TOKEN_LENGTH) {
    throw new ImportPreviewTokenError("INVALID_PREVIEW_TOKEN", "Preview token is too long.");
  }
  return token;
}

export function verifyImportPreviewToken(
  token: string,
  secret: string | Uint8Array,
  nowMs: number = Date.now(),
): ImportPreviewTokenClaims {
  if (token.length < 32 || token.length > MAX_TOKEN_LENGTH) {
    throw new ImportPreviewTokenError("INVALID_PREVIEW_TOKEN", "Preview token is invalid.");
  }
  const segments = token.split(".");
  if (segments.length !== 3 || segments[0] !== TOKEN_VERSION) {
    throw new ImportPreviewTokenError("INVALID_PREVIEW_TOKEN", "Preview token is invalid.");
  }
  const payload = segments[1] ?? "";
  const suppliedSignature = Buffer.from(segments[2] ?? "", "base64url");
  const expectedSignature = createHmac("sha256", secretBytes(secret))
    .update(`${TOKEN_VERSION}.${payload}`, "utf8")
    .digest();
  if (
    suppliedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(suppliedSignature, expectedSignature)
  ) {
    throw new ImportPreviewTokenError("INVALID_PREVIEW_TOKEN", "Preview token is invalid.");
  }

  let claims: ImportPreviewTokenClaims;
  try {
    claims = validateClaims(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
  } catch (error) {
    if (error instanceof ImportPreviewTokenError) throw error;
    throw new ImportPreviewTokenError("INVALID_PREVIEW_TOKEN", "Preview token is invalid.");
  }
  if (!Number.isSafeInteger(nowMs) || nowMs < claims.issuedAtMs) {
    throw new ImportPreviewTokenError("INVALID_PREVIEW_TOKEN", "Preview token is not yet valid.");
  }
  if (nowMs >= claims.expiresAtMs) {
    throw new ImportPreviewTokenError("PREVIEW_TOKEN_EXPIRED", "Preview token has expired.");
  }
  return claims;
}
