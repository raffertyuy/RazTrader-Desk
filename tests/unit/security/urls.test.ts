import { describe, expect, it } from "vitest";

import {
  canonicalizeSafeHttpsUrl,
  getSafeExternalLinkProps,
  isAllowedYahooThumbnailUrl,
  isSafeHttpsUrl,
} from "@/lib/security/urls";

describe("safe URL policy", () => {
  it("rejects representative executable, insecure, credentialed, and relative URLs", () => {
    for (const value of [
      "javascript:alert(1)",
      "http://example.com/article",
      "https://user:pass@example.com/article",
      "/relative/path",
    ]) {
      expect(isSafeHttpsUrl(value)).toBe(false);
      expect(getSafeExternalLinkProps(value)).toBeNull();
    }
  });

  it("returns isolated no-referrer attributes for an absolute HTTPS link", () => {
    expect(getSafeExternalLinkProps("https://example.com/story#section")).toEqual({
      href: "https://example.com/story#section",
      target: "_blank",
      rel: "noopener noreferrer",
      referrerPolicy: "no-referrer",
    });
  });

  it("canonicalizes HTTPS URLs for deterministic deduplication", () => {
    expect(canonicalizeSafeHttpsUrl("https://EXAMPLE.com:443/story?b=2&a=1#fragment")).toBe(
      "https://example.com/story?b=2&a=1",
    );
  });

  it("allows explicit Yahoo image hosts while rejecting a hostile lookalike", () => {
    expect(isAllowedYahooThumbnailUrl("https://s.yimg.com/image.jpg")).toBe(true);
    expect(isAllowedYahooThumbnailUrl("https://media.zenfs.com/en/example.jpg")).toBe(true);
    expect(isAllowedYahooThumbnailUrl("https://yimg.com.evil.example/image.jpg")).toBe(false);
  });
});
