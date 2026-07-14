import {
  getSafeExternalLinkProps,
  isSafeHttpsUrl,
  type SafeExternalLinkProps,
} from "@/lib/security/urls";

export const SAFE_MARKDOWN_ALLOWED_ELEMENTS = [
  "p",
  "br",
  "hr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "strong",
  "em",
  "del",
  "ul",
  "ol",
  "li",
  "code",
  "pre",
  "a",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
] as const;

export const SAFE_MARKDOWN_REHYPE_SCHEMA = {
  tagNames: SAFE_MARKDOWN_ALLOWED_ELEMENTS,
  attributes: {
    a: ["href"],
    code: ["className"],
    th: ["align"],
    td: ["align"],
  },
  protocols: {
    href: ["https"],
  },
  clobberPrefix: "raz-user-content-",
  strip: ["script", "style", "iframe", "object", "embed", "form", "input", "button"],
} as const;

export function transformSafeMarkdownUrl(url: string): string {
  return isSafeHttpsUrl(url) ? url : "";
}

export function getSafeMarkdownLinkProps(url: string): SafeExternalLinkProps | null {
  return getSafeExternalLinkProps(url);
}
