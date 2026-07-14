import { isIP } from "node:net";
import { networkInterfaces } from "node:os";

import type { NextConfig } from "next";

type RuntimeMode = "development" | "production";

interface NetworkInterfaceAddress {
  readonly address: string;
}

type NetworkInterfaceMap = Readonly<Record<string, readonly NetworkInterfaceAddress[] | undefined>>;

export function currentInterfaceDevOrigins(interfaces: NetworkInterfaceMap): string[] {
  const origins = new Set<string>(["127.0.0.1"]);

  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      const version = isIP(entry.address);
      if (version === 0) {
        continue;
      }

      const authority = version === 6 ? `[${entry.address}]` : entry.address;
      origins.add(new URL(`http://${authority}`).hostname);
    }
  }

  return [...origins].sort();
}

function securityHeaders(mode: RuntimeMode) {
  const scriptSource = [
    "script-src",
    "'self'",
    "'unsafe-inline'",
    ...(mode === "development" ? ["'unsafe-eval'"] : []),
  ].join(" ");

  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "no-referrer" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
    {
      key: "Content-Security-Policy",
      value: [
        "default-src 'self'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        "object-src 'none'",
        scriptSource,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: https://*.yimg.com https://*.zenfs.com",
        "connect-src 'self'",
        "font-src 'self' data:",
        "worker-src 'none'",
        "manifest-src 'none'",
      ].join("; "),
    },
  ];
}

const nextConfig: NextConfig = {
  allowedDevOrigins: currentInterfaceDevOrigins(networkInterfaces()),
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["better-sqlite3"],
  outputFileTracingIncludes: {
    "/*": ["./drizzle/**/*"],
  },
  experimental: {
    typedEnv: true,
  },
  async headers() {
    const mode: RuntimeMode = process.env.NODE_ENV === "development" ? "development" : "production";

    return [
      { source: "/:path*", headers: securityHeaders(mode) },
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
