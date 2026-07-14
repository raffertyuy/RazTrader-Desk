import { afterEach, describe, expect, it, vi } from "vitest";

import nextConfig, { currentInterfaceDevOrigins } from "../../../next.config";

type HeaderRules = Awaited<ReturnType<NonNullable<typeof nextConfig.headers>>>;

async function headersFor(nodeEnv: "development" | "production"): Promise<HeaderRules> {
  vi.stubEnv("NODE_ENV", nodeEnv);

  const headers = await nextConfig.headers?.();
  expect(headers).toBeDefined();

  return headers ?? [];
}

function contentSecurityPolicy(rules: HeaderRules): string {
  const policy = rules
    .flatMap((rule) => rule.headers)
    .find((header) => header.key === "Content-Security-Policy")?.value;

  expect(policy).toBeDefined();
  return policy ?? "";
}

function withoutDevelopmentEval(rules: HeaderRules): HeaderRules {
  return rules.map((rule) => ({
    ...rule,
    headers: rule.headers.map((header) =>
      header.key === "Content-Security-Policy"
        ? { ...header, value: header.value.replace(" 'unsafe-eval'", "") }
        : header,
    ),
  }));
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("runtime security headers", () => {
  it("allows only URL-normalized loopback and current interface IP hostnames in development", () => {
    const origins = currentInterfaceDevOrigins({
      Ethernet: [
        { address: "192.168.50.20" },
        { address: "2001:0DB8:0:0:0:0:0:1" },
        { address: "workstation.lan" },
        { address: "*" },
        { address: "**" },
      ],
      Loopback: [{ address: "127.0.0.1" }, { address: "::1" }, { address: "127.0.0.1" }],
      Empty: undefined,
    });

    expect(origins).toEqual(["127.0.0.1", "192.168.50.20", "[2001:db8::1]", "[::1]"]);
    expect(origins).not.toContain("workstation.lan");
    expect(origins.every((origin) => !origin.includes("*"))).toBe(true);
    expect(nextConfig.allowedDevOrigins).toContain("127.0.0.1");
    expect(nextConfig.allowedDevOrigins).not.toContain("*");
    expect(nextConfig.allowedDevOrigins).not.toContain("**");
  });

  it("allows React development evaluation without weakening the production policy", async () => {
    const development = await headersFor("development");
    const production = await headersFor("production");

    expect(contentSecurityPolicy(development)).toContain(
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    );
    expect(contentSecurityPolicy(production)).toContain("script-src 'self' 'unsafe-inline'");
    expect(contentSecurityPolicy(production)).not.toContain("'unsafe-eval'");
    expect(withoutDevelopmentEval(development)).toEqual(production);
  });
});
