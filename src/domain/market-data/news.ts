import type { ProviderNewsItem } from "./types";

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f-\u009f]/g;
const PROVIDER_SYMBOL_PATTERN = /^[A-Z0-9.^=_-]{1,32}$/;

function boundedPlainText(value: string, maximumCodePoints: number): string {
  const normalized = value.replace(CONTROL_CHARACTERS, " ").replace(/\s+/g, " ").trim();
  return [...normalized].slice(0, maximumCodePoints).join("");
}

function safeHttpsUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username.length > 0 ||
      url.password.length > 0 ||
      (url.port !== "" && url.port !== "443")
    ) {
      return null;
    }
    url.hash = "";
    return url.toString().replace(/\/$/, url.pathname === "/" ? "/" : "");
  } catch {
    return null;
  }
}

function safeThumbnail(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  const normalized = safeHttpsUrl(value);
  if (normalized === null) {
    return null;
  }
  const hostname = new URL(normalized).hostname.toLowerCase();
  return hostname === "yimg.com" || hostname.endsWith(".yimg.com") ? normalized : null;
}

/**
 * Normalize provider news into bounded, display-only plain text. Article URLs
 * are never fetched here; they are retained only as HTTPS user-navigation
 * destinations.
 */
export function normalizeNewsItems(
  items: readonly ProviderNewsItem[],
  maximumItems = 50,
): readonly ProviderNewsItem[] {
  if (!Number.isSafeInteger(maximumItems) || maximumItems < 0 || maximumItems > 50) {
    throw new RangeError("News item limit must be between zero and 50");
  }

  const ids = new Set<string>();
  const urls = new Set<string>();
  const content = new Set<string>();
  const normalized: ProviderNewsItem[] = [];

  for (const item of items) {
    const articleUrl = safeHttpsUrl(item.articleUrl);
    const headline = boundedPlainText(item.headline, 300);
    const publisher = boundedPlainText(item.publisher, 120);
    if (articleUrl === null || headline.length === 0 || publisher.length === 0) {
      continue;
    }

    const providerItemId =
      item.providerItemId === null ? null : boundedPlainText(item.providerItemId, 128) || null;
    const summary = item.summary === null ? null : boundedPlainText(item.summary, 1_000) || null;
    const contentKey = `${headline.toLocaleLowerCase("en")}\u001f${publisher.toLocaleLowerCase("en")}\u001f${item.publishedAt}`;

    if (
      (providerItemId !== null && ids.has(providerItemId)) ||
      urls.has(articleUrl) ||
      content.has(contentKey)
    ) {
      continue;
    }

    if (providerItemId !== null) {
      ids.add(providerItemId);
    }
    urls.add(articleUrl);
    content.add(contentKey);
    normalized.push({
      articleUrl,
      headline,
      provider: item.provider,
      providerItemId,
      providerSymbol: item.providerSymbol,
      publishedAt: item.publishedAt,
      publisher,
      relatedProviderSymbols: [...new Set(item.relatedProviderSymbols)]
        .map((symbol) => symbol.trim().toUpperCase())
        .filter((symbol) => PROVIDER_SYMBOL_PATTERN.test(symbol))
        .slice(0, 20),
      summary,
      thumbnailUrl: safeThumbnail(item.thumbnailUrl),
    });
    if (normalized.length >= maximumItems) {
      break;
    }
  }

  return normalized;
}
