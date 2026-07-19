import { describe, expect, it } from "vitest";

import { createIbkrStatusHandler } from "@/app/api/v1/ibkr/status/handler";

interface SuccessEnvelope<T> {
  readonly data: T;
  readonly meta: { readonly requestId: string; readonly generatedAt: string };
}

describe("IBKR diagnostics API contract", () => {
  it("returns bounded read-only status without ETag or private brokerage data", async () => {
    const handler = createIbkrStatusHandler({
      service: {
        async getStatus() {
          return {
            state: "LOGIN_REQUIRED",
            checkedAt: "2026-07-18T12:00:00.000Z",
            authenticated: false,
            gatewayOrigin: "https://127.0.0.1:5000",
            loginUrl: "https://127.0.0.1:5000/",
            retryAfterSeconds: null,
            safeMessage: "Open the local IBKR gateway login page and authenticate.",
            fallbackActive: true,
          };
        },
      },
    });

    const response = await handler(new Request("http://127.0.0.1:3000/api/v1/ibkr/status"));
    const body = (await response.json()) as SuccessEnvelope<Record<string, unknown>>;
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("etag")).toBeNull();
    expect(body.data).toMatchObject({
      state: "LOGIN_REQUIRED",
      authenticated: false,
      fallbackActive: true,
      gatewayOrigin: "https://127.0.0.1:5000",
    });
    const encoded = JSON.stringify(body);
    expect(encoded).not.toContain("password");
    expect(encoded).not.toContain("cookie");
    expect(encoded).not.toContain("session");
    expect(encoded).not.toContain("U123");
  });
});
