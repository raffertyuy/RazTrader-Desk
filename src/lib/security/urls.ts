const MAX_URL_LENGTH = 2_048;
const unsafeCodePointPattern = /[\u0000-\u001F\u007F]/;
const whitespacePattern = /\s/u;
const yahooImageHostFamilies = ["yimg.com", "zenfs.com"] as const;

export interface SafeExternalLinkProps {
  readonly href: string;
  readonly target: "_blank";
  readonly rel: "noopener noreferrer";
  readonly referrerPolicy: "no-referrer";
}

function parseSafeHttpsUrl(value: string): URL | null {
  if (
    value.length === 0 ||
    value.length > MAX_URL_LENGTH ||
    value.trim() !== value ||
    unsafeCodePointPattern.test(value) ||
    whitespacePattern.test(value) ||
    value.startsWith("//")
  ) {
    return null;
  }
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username !== "" ||
      url.password !== "" ||
      url.hostname.length === 0
    ) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

export function isSafeHttpsUrl(value: string): boolean {
  return parseSafeHttpsUrl(value) !== null;
}

export function canonicalizeSafeHttpsUrl(value: string): string | null {
  const url = parseSafeHttpsUrl(value);
  if (url === null) return null;
  url.hash = "";
  return url.toString();
}

export function getSafeExternalLinkProps(value: string): SafeExternalLinkProps | null {
  if (!isSafeHttpsUrl(value)) return null;
  return {
    href: value,
    target: "_blank",
    rel: "noopener noreferrer",
    referrerPolicy: "no-referrer",
  };
}

export function isAllowedYahooThumbnailUrl(value: string): boolean {
  const url = parseSafeHttpsUrl(value);
  if (url === null) return false;
  const hostname = url.hostname.toLowerCase();
  return yahooImageHostFamilies.some(
    (family) => hostname === family || hostname.endsWith(`.${family}`),
  );
}
