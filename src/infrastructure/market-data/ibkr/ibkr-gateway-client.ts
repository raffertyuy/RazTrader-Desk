import "server-only";

import { request as httpsRequest } from "node:https";

import type { IbkrRuntimeConfig } from "@/lib/config/env";

export const ibkrConnectionStates = [
  "DISABLED",
  "GATEWAY_UNREACHABLE",
  "LOGIN_REQUIRED",
  "AUTHENTICATED",
  "COMPETING_SESSION",
  "RATE_LIMITED",
  "MAINTENANCE",
  "UNKNOWN",
] as const;

export type IbkrConnectionState = (typeof ibkrConnectionStates)[number];

export interface IbkrConnectionStatus {
  readonly state: IbkrConnectionState;
  readonly checkedAt: string;
  readonly authenticated: boolean;
  readonly gatewayOrigin: string;
  readonly loginUrl: string | null;
  readonly retryAfterSeconds: number | null;
  readonly safeMessage: string;
}

interface GatewayResponse {
  readonly status: number;
  readonly retryAfter: string | null;
  readonly body: unknown;
}

export interface IbkrGatewayTransport {
  readAuthenticationStatus(signal: AbortSignal): Promise<GatewayResponse>;
  keepAlive(signal: AbortSignal): Promise<GatewayResponse>;
}

const MAX_RESPONSE_BYTES = 64 * 1_024;

function boundedJson(text: string): unknown {
  if (Buffer.byteLength(text, "utf8") > MAX_RESPONSE_BYTES) {
    throw new Error("IBKR_RESPONSE_TOO_LARGE");
  }
  return text.length === 0 ? {} : JSON.parse(text);
}

function retryAfterSeconds(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function safeRecord(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Readonly<Record<string, unknown>>)
    : {};
}

function safeBoolean(record: Readonly<Record<string, unknown>>, key: string): boolean {
  return record[key] === true;
}

function safeMessage(record: Readonly<Record<string, unknown>>): string {
  const raw = typeof record.message === "string" ? record.message : "";
  const normalized = raw.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  return normalized.slice(0, 200);
}

function maintenanceMessage(message: string): boolean {
  return /maintenance|reset|temporarily unavailable|server unavailable/i.test(message);
}

class NodeIbkrGatewayTransport implements IbkrGatewayTransport {
  public constructor(private readonly config: IbkrRuntimeConfig) {}

  private request(path: "/iserver/auth/status" | "/tickle", signal: AbortSignal): Promise<GatewayResponse> {
    const url = new URL(`${this.config.baseUrl}${path}`);
    if (url.origin !== this.config.origin) {
      throw new Error("IBKR_ORIGIN_MISMATCH");
    }

    return new Promise((resolve, reject) => {
      const request = httpsRequest(
        url,
        {
          method: "POST",
          headers: { accept: "application/json" },
          rejectUnauthorized: this.config.tlsMode === "strict",
          signal,
        },
        (response) => {
          const location = response.headers.location;
          if (response.statusCode !== undefined && response.statusCode >= 300 && response.statusCode < 400) {
            response.resume();
            reject(new Error(location === undefined ? "IBKR_REDIRECT_REJECTED" : "IBKR_REDIRECT_REJECTED"));
            return;
          }
          const chunks: Buffer[] = [];
          let bytes = 0;
          response.on("data", (chunk: Buffer | string) => {
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            bytes += buffer.length;
            if (bytes > MAX_RESPONSE_BYTES) {
              request.destroy(new Error("IBKR_RESPONSE_TOO_LARGE"));
              return;
            }
            chunks.push(buffer);
          });
          response.on("end", () => {
            try {
              resolve({
                status: response.statusCode ?? 502,
                retryAfter:
                  typeof response.headers["retry-after"] === "string"
                    ? response.headers["retry-after"]
                    : null,
                body: boundedJson(Buffer.concat(chunks).toString("utf8")),
              });
            } catch (error) {
              reject(error);
            }
          });
        },
      );
      request.on("error", reject);
      request.end();
    });
  }

  public readAuthenticationStatus(signal: AbortSignal): Promise<GatewayResponse> {
    return this.request("/iserver/auth/status", signal);
  }

  public keepAlive(signal: AbortSignal): Promise<GatewayResponse> {
    return this.request("/tickle", signal);
  }
}

function publicStatus(
  config: IbkrRuntimeConfig,
  input: Omit<IbkrConnectionStatus, "checkedAt" | "gatewayOrigin" | "loginUrl">,
  now: Date,
): IbkrConnectionStatus {
  return {
    ...input,
    checkedAt: now.toISOString(),
    gatewayOrigin: config.origin,
    loginUrl: input.state === "LOGIN_REQUIRED" ? config.loginUrl : null,
  };
}

export class IbkrGatewayClient {
  private readonly transport: IbkrGatewayTransport;

  public constructor(
    private readonly config: IbkrRuntimeConfig,
    options: { readonly transport?: IbkrGatewayTransport; readonly now?: () => Date } = {},
  ) {
    this.transport = options.transport ?? new NodeIbkrGatewayTransport(config);
    this.now = options.now ?? (() => new Date());
  }

  private readonly now: () => Date;

  public async getConnectionStatus(signal: AbortSignal = AbortSignal.timeout(5_000)): Promise<IbkrConnectionStatus> {
    const now = this.now();
    if (!this.config.enabled) {
      return publicStatus(
        this.config,
        {
          state: "DISABLED",
          authenticated: false,
          retryAfterSeconds: null,
          safeMessage: "IBKR market data is disabled.",
        },
        now,
      );
    }

    try {
      const response = await this.transport.readAuthenticationStatus(signal);
      if (response.status === 429) {
        return publicStatus(
          this.config,
          {
            state: "RATE_LIMITED",
            authenticated: false,
            retryAfterSeconds: retryAfterSeconds(response.retryAfter),
            safeMessage: "The IBKR gateway is rate limited. Try again after the indicated delay.",
          },
          now,
        );
      }
      if (response.status >= 500) {
        return publicStatus(
          this.config,
          {
            state: "MAINTENANCE",
            authenticated: false,
            retryAfterSeconds: null,
            safeMessage: "The IBKR gateway is temporarily unavailable or resetting.",
          },
          now,
        );
      }
      if (response.status < 200 || response.status >= 300) {
        return publicStatus(
          this.config,
          {
            state: "UNKNOWN",
            authenticated: false,
            retryAfterSeconds: null,
            safeMessage: "The IBKR gateway returned an unexpected status.",
          },
          now,
        );
      }

      const record = safeRecord(response.body);
      const message = safeMessage(record);
      if (safeBoolean(record, "competing")) {
        return publicStatus(
          this.config,
          {
            state: "COMPETING_SESSION",
            authenticated: false,
            retryAfterSeconds: null,
            safeMessage: "Another IBKR brokerage session is active for this username.",
          },
          now,
        );
      }
      if (maintenanceMessage(message)) {
        return publicStatus(
          this.config,
          {
            state: "MAINTENANCE",
            authenticated: false,
            retryAfterSeconds: null,
            safeMessage: "The IBKR gateway is temporarily unavailable or resetting.",
          },
          now,
        );
      }
      const authenticated = safeBoolean(record, "authenticated");
      const connected = record.connected === undefined || safeBoolean(record, "connected");
      if (authenticated && connected) {
        return publicStatus(
          this.config,
          {
            state: "AUTHENTICATED",
            authenticated: true,
            retryAfterSeconds: null,
            safeMessage: "The local IBKR gateway is authenticated.",
          },
          now,
        );
      }
      return publicStatus(
        this.config,
        {
          state: "LOGIN_REQUIRED",
          authenticated: false,
          retryAfterSeconds: null,
          safeMessage: "Open the local IBKR gateway login page and authenticate.",
        },
        now,
      );
    } catch {
      return publicStatus(
        this.config,
        {
          state: "GATEWAY_UNREACHABLE",
          authenticated: false,
          retryAfterSeconds: null,
          safeMessage: "The local IBKR Client Portal Gateway could not be reached.",
        },
        now,
      );
    }
  }

  public async keepSessionAlive(signal: AbortSignal = AbortSignal.timeout(5_000)): Promise<boolean> {
    if (!this.config.enabled) return false;
    try {
      const response = await this.transport.keepAlive(signal);
      return response.status >= 200 && response.status < 300;
    } catch {
      return false;
    }
  }
}
