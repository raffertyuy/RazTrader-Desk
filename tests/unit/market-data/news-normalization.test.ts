import { describe, expect, it } from "vitest";

import { normalizeNewsItems } from "@/domain/market-data/news";

const item = (overrides: Record<string, unknown> = {}) => ({
  articleUrl: "https://finance.yahoo.com/news/example",
  headline: "  Headline\u0000 with   spacing  ",
  provider: "YAHOO" as const,
  providerItemId: "item-1",
  providerSymbol: "AAPL",
  publishedAt: "2026-07-14T00:00:00.000Z",
  publisher: "Example Wire",
  relatedProviderSymbols: ["AAPL"],
  summary: null,
  thumbnailUrl: "https://s.yimg.com/image.jpg",
  ...overrides,
});

describe("news safety normalization", () => {
  it("keeps bounded plain text and allowlisted HTTPS destinations", () => {
    expect(normalizeNewsItems([item()])).toEqual([
      expect.objectContaining({
        articleUrl: "https://finance.yahoo.com/news/example",
        headline: "Headline with spacing",
        summary: null,
        thumbnailUrl: "https://s.yimg.com/image.jpg",
      }),
    ]);
  });

  it("rejects non-HTTPS articles and omits untrusted thumbnails", () => {
    expect(normalizeNewsItems([item({ articleUrl: "http://example.com/story" })])).toEqual([]);
    expect(
      normalizeNewsItems([item({ thumbnailUrl: "https://images.example.com/a.jpg" })])[0],
    ).toMatchObject({ thumbnailUrl: null });
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "https://trusted.example@attacker.test/story",
    "https://finance.yahoo.com:444/news/story",
  ])("drops hostile provider article destinations without reflecting them: %j", (articleUrl) => {
    expect(normalizeNewsItems([item({ articleUrl })])).toEqual([]);
  });

  it("deduplicates by item ID, canonical URL, then normalized content", () => {
    const result = normalizeNewsItems([
      item(),
      item({ articleUrl: "https://example.com/other", headline: "Other" }),
      item({ providerItemId: null }),
      item({ articleUrl: "https://finance.yahoo.com/news/example#fragment", providerItemId: null }),
      item({ articleUrl: "https://example.com/third", providerItemId: null }),
    ]);

    expect(result).toHaveLength(1);
  });
});
