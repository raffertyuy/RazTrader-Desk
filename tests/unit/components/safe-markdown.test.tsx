import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SafeMarkdown } from "@/components/ui/safe-markdown";

describe("SafeMarkdown", () => {
  it("renders useful Markdown without raw HTML execution", () => {
    render(
      <SafeMarkdown markdown={'## Thesis\n\n**Durable** demand <script>alert("x")</script>'} />,
    );
    expect(screen.getByRole("heading", { name: "Thesis" })).toBeInTheDocument();
    expect(screen.getByText("Durable")).toBeInTheDocument();
    expect(document.querySelector("script")).toBeNull();
  });

  it("allows only hardened HTTPS links", () => {
    render(
      <SafeMarkdown markdown="[Safe](https://example.com/report) [Unsafe](javascript:alert(1))" />,
    );
    const link = screen.getByRole("link", { name: "Safe" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(screen.queryByRole("link", { name: "Unsafe" })).toBeNull();
    expect(screen.getByText("Unsafe")).toBeInTheDocument();
  });

  it("neutralizes hostile raw HTML, event handlers, embedded content, and encoded schemes", () => {
    render(
      <SafeMarkdown
        markdown={[
          '<img src=x onerror="alert(1)">',
          '<iframe src="https://attacker.test"></iframe>',
          '<form action="https://attacker.test"><button>Submit</button></form>',
          "[Encoded](jav&#x61;script:alert(1))",
          'Formula-like note: =HYPERLINK("https://attacker.test")',
        ].join("\n\n")}
      />,
    );

    expect(document.querySelector("img, iframe, form, button, script")).toBeNull();
    expect(screen.queryByRole("link", { name: "Encoded" })).toBeNull();
    expect(screen.getByText("Encoded")).toBeInTheDocument();
    expect(screen.getByText(/Formula-like note:/)).toHaveTextContent(
      '=HYPERLINK("https://attacker.test")',
    );
  });
});
