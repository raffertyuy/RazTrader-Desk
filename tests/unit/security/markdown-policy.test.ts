import { describe, expect, it } from "vitest";

import {
  SAFE_MARKDOWN_ALLOWED_ELEMENTS,
  SAFE_MARKDOWN_REHYPE_SCHEMA,
  getSafeMarkdownLinkProps,
  transformSafeMarkdownUrl,
} from "@/lib/security/markdown-policy";

describe("restricted Markdown policy", () => {
  it("supports useful text structure without raw HTML/script-capable elements", () => {
    expect(SAFE_MARKDOWN_ALLOWED_ELEMENTS).toEqual(
      expect.arrayContaining(["p", "strong", "em", "ul", "ol", "li", "code", "pre", "a"]),
    );
    expect(SAFE_MARKDOWN_ALLOWED_ELEMENTS).not.toEqual(
      expect.arrayContaining(["script", "style", "iframe", "object", "embed", "img"]),
    );
    expect(SAFE_MARKDOWN_REHYPE_SCHEMA.tagNames).toEqual(SAFE_MARKDOWN_ALLOWED_ELEMENTS);
  });

  it.each(["javascript:alert(1)", "data:text/html,bad", "http://example.com", "/api/v1/foo"])(
    "neutralizes unsafe link target %j",
    (url) => {
      expect(transformSafeMarkdownUrl(url)).toBe("");
      expect(getSafeMarkdownLinkProps(url)).toBeNull();
    },
  );

  it("preserves safe HTTPS Markdown links with isolation attributes", () => {
    expect(transformSafeMarkdownUrl("https://example.com/research")).toBe(
      "https://example.com/research",
    );
    expect(getSafeMarkdownLinkProps("https://example.com/research")).toEqual({
      href: "https://example.com/research",
      target: "_blank",
      rel: "noopener noreferrer",
      referrerPolicy: "no-referrer",
    });
  });

  it("permits only safe anchor attributes in the sanitizer schema", () => {
    expect(SAFE_MARKDOWN_REHYPE_SCHEMA.attributes).toMatchObject({
      a: ["href"],
      code: ["className"],
    });
  });
});
