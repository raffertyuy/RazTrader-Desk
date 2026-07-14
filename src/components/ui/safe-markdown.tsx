import ReactMarkdown, { type Components } from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

import {
  getSafeMarkdownLinkProps,
  SAFE_MARKDOWN_REHYPE_SCHEMA,
  transformSafeMarkdownUrl,
} from "@/lib/security/markdown-policy";

const components: Components = {
  a({ href, children }) {
    const safe = href === undefined ? null : getSafeMarkdownLinkProps(href);
    if (safe === null) return <span>{children}</span>;
    return <a {...safe}>{children}</a>;
  },
};

export function SafeMarkdown({
  markdown,
  className,
}: Readonly<{ markdown: string; className?: string }>) {
  return (
    <div className={className ?? "safe-markdown"} data-content-classification="USER_ENTERED">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeSanitize, SAFE_MARKDOWN_REHYPE_SCHEMA]]}
        urlTransform={transformSafeMarkdownUrl}
        components={components}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
