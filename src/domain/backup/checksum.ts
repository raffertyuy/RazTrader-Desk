import { createHash, timingSafeEqual } from "node:crypto";

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue =
  JsonPrimitive | readonly JsonValue[] | { readonly [key: string]: JsonValue };

function canonicalize(value: unknown, seen: Set<object>): string {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      throw new TypeError("Canonical JSON does not support non-finite numbers.");
    return JSON.stringify(value);
  }
  if (typeof value !== "object") {
    throw new TypeError(`Canonical JSON does not support ${typeof value} values.`);
  }
  if (seen.has(value)) throw new TypeError("Canonical JSON does not support cyclic values.");
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      if (Object.keys(value).length !== value.length) {
        throw new TypeError("Canonical JSON does not support sparse arrays.");
      }
      return `[${value.map((entry) => canonicalize(entry, seen)).join(",")}]`;
    }
    const prototype = Object.getPrototypeOf(value) as unknown;
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError("Canonical JSON requires plain objects.");
    }
    const record = value as Record<string, unknown>;
    const entries = Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalize(record[key], seen)}`);
    return `{${entries.join(",")}}`;
  } finally {
    seen.delete(value);
  }
}

export function canonicalizeJson(value: unknown): string {
  return canonicalize(value, new Set());
}

function withoutChecksum(document: object): Record<string, unknown> {
  const record = document as Record<string, unknown>;
  return Object.fromEntries(Object.entries(record).filter(([key]) => key !== "checksumSha256"));
}

export function computeBackupChecksum(document: object): string {
  return createHash("sha256")
    .update(canonicalizeJson(withoutChecksum(document)), "utf8")
    .digest("hex");
}

export function withBackupChecksum<T extends object>(
  document: T,
): T & { readonly checksumSha256: string } {
  return { ...document, checksumSha256: computeBackupChecksum(document) };
}

export function verifyBackupChecksum(
  document: object & { readonly checksumSha256?: unknown },
): boolean {
  if (
    typeof document.checksumSha256 !== "string" ||
    !/^[a-f0-9]{64}$/.test(document.checksumSha256)
  ) {
    return false;
  }
  const supplied = Buffer.from(document.checksumSha256, "hex");
  const expected = Buffer.from(computeBackupChecksum(document), "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
