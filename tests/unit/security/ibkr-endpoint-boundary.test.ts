import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const gatewayClient = readFileSync(
  resolve("src/infrastructure/market-data/ibkr/ibkr-gateway-client.ts"),
  "utf8",
);
const marketDataClient = readFileSync(
  resolve("src/infrastructure/market-data/ibkr/ibkr-market-data-client.ts"),
  "utf8",
);
const combined = `${gatewayClient}\n${marketDataClient}`;

const allowedPaths = [
  "/iserver/auth/status",
  "/iserver/accounts",
  "/iserver/secdef/search",
  "/iserver/contract/${conid}/info",
  "/iserver/marketdata/snapshot",
  "/iserver/marketdata/history",
  "/tickle",
] as const;

const forbiddenFragments = [
  "/iserver/account/",
  "/iserver/account/orders",
  "/iserver/account/order",
  "/iserver/reply",
  "/iserver/questions",
  "/iserver/account/trades",
  "/portfolio/",
  "/portfolio/accounts",
  "/portfolio/positions",
  "/iserver/trades",
  "/iserver/orders",
  "/pa/transactions",
  "/fyi/notifications/more",
  "NODE_TLS_REJECT_UNAUTHORIZED",
] as const;

describe("IBKR read-only endpoint boundary", () => {
  it("contains only the reviewed gateway and market-data endpoint literals", () => {
    for (const path of allowedPaths) {
      expect(combined).toContain(path);
    }
    const endpointLiterals = [...combined.matchAll(/["'`](\/[^"'`\s?]+)["'`]/g)].map(
      (match) => match[1]!,
    );
    const ibkrEndpoints = endpointLiterals.filter(
      (path) => path.startsWith("/iserver/") || path === "/tickle",
    );
    expect(new Set(ibkrEndpoints)).toEqual(new Set(allowedPaths));
  });

  it("contains no account mutation, order, reply, transaction, or process-wide TLS escape", () => {
    for (const fragment of forbiddenFragments) {
      expect(combined).not.toContain(fragment);
    }
    expect(combined).not.toMatch(/method:\s*["'](?:PUT|PATCH|DELETE)["']/);
    expect(marketDataClient).toContain('method: "GET"');
    expect(marketDataClient).toMatch(
      /requestDiscardingResponse\(\s*"\/tickle",\s*"POST",\s*signal\s*\)/,
    );
    expect(gatewayClient.match(/method:\s*"POST"/g)).toHaveLength(1);
  });

  it("keeps identifier-bearing session bodies discard-only and more tightly bounded", () => {
    const discardMethod = marketDataClient.match(
      /private requestDiscardingResponse[\s\S]*?\n  public bootstrap/,
    )?.[0];
    expect(discardMethod).toBeDefined();
    expect(discardMethod).not.toContain("JSON.parse");
    expect(discardMethod).not.toContain("chunks");
    expect(marketDataClient).toContain("const MAX_DISCARDED_RESPONSE_BYTES = 65_536;");
    expect(marketDataClient).toContain("const MAX_PARSED_RESPONSE_BYTES = 1_048_576;");
    expect(marketDataClient).toContain("const REQUEST_TIMEOUT_MS = 10_000;");
    expect(marketDataClient).toContain("const SESSION_KEEPALIVE_INTERVAL_MS = 60_000;");
  });
});
