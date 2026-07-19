import { describe, expect, it } from "vitest";

import { IbkrDiagnosticsService } from "@/application/services/ibkr-diagnostics-service";
import {
  IbkrGatewayClient,
  type IbkrGatewayResponse,
  type IbkrGatewayTransport,
  projectAuthenticationStatus,
} from "@/infrastructure/market-data/ibkr/ibkr-gateway-client";
import { loadConfig } from "@/lib/config/env";

const NOW = new Date("2026-07-18T12:00:00.000Z");

function transport(response: IbkrGatewayResponse | Error): IbkrGatewayTransport {
  return {
    async readAuthenticationStatus() {
      if (response instanceof Error) throw response;
      return response;
    },
  };
}

function client(
  response: IbkrGatewayResponse | Error,
  mode: "yahoo" | "hybrid" | "ibkr" = "hybrid",
): IbkrGatewayClient {
  const config = loadConfig({ RAZ_MARKET_DATA_MODE: mode });
  return new IbkrGatewayClient(config.ibkr, {
    now: () => NOW,
    transport: transport(response),
  });
}

describe("IBKR Client Portal Gateway diagnostics", () => {
  it("reports disabled without contacting the gateway", async () => {
    const config = loadConfig({ RAZ_MARKET_DATA_MODE: "yahoo" });
    let calls = 0;
    const instance = new IbkrGatewayClient(config.ibkr, {
      now: () => NOW,
      transport: {
        async readAuthenticationStatus() {
          calls += 1;
          throw new Error("must not run");
        },
      },
    });

    await expect(instance.getConnectionStatus()).resolves.toMatchObject({
      state: "DISABLED",
      authenticated: false,
      checkedAt: NOW.toISOString(),
      loginUrl: null,
    });
    expect(calls).toBe(0);
  });

  it("maps unreachable, login, authenticated, competing, maintenance, and rate-limit states", async () => {
    await expect(client(new Error("ECONNREFUSED")).getConnectionStatus()).resolves.toMatchObject({
      state: "GATEWAY_UNREACHABLE",
      authenticated: false,
    });
    await expect(
      client({
        status: 200,
        retryAfter: null,
        body: { authenticated: false, connected: true, competing: false },
      }).getConnectionStatus(),
    ).resolves.toMatchObject({
      state: "LOGIN_REQUIRED",
      loginUrl: "https://127.0.0.1:5000/",
    });
    await expect(
      client({
        status: 401,
        retryAfter: null,
        body: { authenticated: false, connected: null, competing: false },
      }).getConnectionStatus(),
    ).resolves.toMatchObject({
      state: "LOGIN_REQUIRED",
      loginUrl: "https://127.0.0.1:5000/",
    });
    await expect(
      client({
        status: 200,
        retryAfter: null,
        body: { authenticated: true, connected: true, competing: false },
      }).getConnectionStatus(),
    ).resolves.toMatchObject({
      state: "AUTHENTICATED",
      authenticated: true,
      loginUrl: null,
    });
    await expect(
      client({
        status: 200,
        retryAfter: null,
        body: { authenticated: false, connected: null, competing: true },
      }).getConnectionStatus(),
    ).resolves.toMatchObject({ state: "COMPETING_SESSION" });
    await expect(
      client({
        status: 503,
        retryAfter: null,
        body: { authenticated: false, connected: null, competing: false },
      }).getConnectionStatus(),
    ).resolves.toMatchObject({ state: "MAINTENANCE" });
    await expect(
      client({
        status: 429,
        retryAfter: "30",
        body: { authenticated: false, connected: null, competing: false },
      }).getConnectionStatus(),
    ).resolves.toMatchObject({ state: "RATE_LIMITED", retryAfterSeconds: 30 });
  });

  it("does not expose raw upstream fields, credentials, sessions, or account identifiers", async () => {
    const projected = projectAuthenticationStatus({
      authenticated: false,
      connected: true,
      username: "private-user",
      session: "secret-session",
      accountId: "U1234567",
      cookie: "private-cookie",
      MAC: "private-mac",
      serverInfo: { serverName: "private-server" },
      message: "login required for private-user U1234567",
    });
    const status = await client({
      status: 200,
      retryAfter: null,
      body: projected,
    }).getConnectionStatus();

    const encoded = JSON.stringify({ projected, status });
    expect(encoded).not.toContain("private-user");
    expect(encoded).not.toContain("secret-session");
    expect(encoded).not.toContain("U1234567");
    expect(encoded).not.toContain("private-cookie");
    expect(encoded).not.toContain("private-mac");
    expect(encoded).not.toContain("private-server");
    expect(encoded).not.toContain("login required");
    expect(status.state).toBe("LOGIN_REQUIRED");
  });

  it("hard-bounds diagnostics even when the caller supplies a longer-lived signal", async () => {
    const config = loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" });
    const instance = new IbkrGatewayClient(config.ibkr, {
      now: () => NOW,
      timeoutMs: 1,
      transport: {
        readAuthenticationStatus(signal) {
          return new Promise((_, reject) => {
            signal.addEventListener("abort", () => reject(signal.reason), { once: true });
          });
        },
      },
    });

    await expect(instance.getConnectionStatus(new AbortController().signal)).resolves.toMatchObject(
      {
        state: "GATEWAY_UNREACHABLE",
        authenticated: false,
      },
    );
  });

  it("marks Yahoo fallback active only for degraded hybrid mode", async () => {
    const gateway = client(new Error("offline"));
    await expect(
      new IbkrDiagnosticsService({ client: gateway, marketDataMode: "hybrid" }).getStatus(),
    ).resolves.toMatchObject({ state: "GATEWAY_UNREACHABLE", fallbackActive: true });
    await expect(
      new IbkrDiagnosticsService({ client: gateway, marketDataMode: "ibkr" }).getStatus(),
    ).resolves.toMatchObject({ state: "GATEWAY_UNREACHABLE", fallbackActive: false });
  });

  it("reports an authenticated gateway as ready without activating Yahoo fallback", async () => {
    const gateway = client({
      status: 200,
      retryAfter: null,
      body: { authenticated: true, connected: true, competing: false },
    });

    await expect(
      new IbkrDiagnosticsService({
        client: gateway,
        marketDataMode: "hybrid",
      }).getStatus(),
    ).resolves.toMatchObject({
      state: "AUTHENTICATED",
      authenticated: true,
      fallbackActive: false,
    });
  });
});
