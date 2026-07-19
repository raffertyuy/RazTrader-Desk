import { request as httpsRequest } from "node:https";

import type { IbkrConnectionStatus, IbkrGatewayPort } from "@/application/ports/ibkr-gateway";
import type { IbkrRuntimeConfig } from "@/lib/config/env";

import { IbkrRequestGovernor, type IbkrRequestGate } from "./ibkr-request-governor";

if (typeof window !== "undefined") {
  throw new Error("The IBKR gateway client is server-only.");
}

export interface IbkrGatewayAuthenticationState {
  readonly authenticated: boolean;
  readonly connected: boolean | null;
  readonly competing: boolean;
}

export interface IbkrGatewayResponse {
  readonly status: number;
  readonly retryAfter: string | null;
  readonly body: IbkrGatewayAuthenticationState;
}

export interface IbkrGatewayTransport {
  readAuthenticationStatus(signal: AbortSignal): Promise<IbkrGatewayResponse>;
}

const MAX_RESPONSE_BYTES = 64 * 1_024;
const DIAGNOSTICS_TIMEOUT_MS = 5_000;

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

export function projectAuthenticationStatus(value: unknown): IbkrGatewayAuthenticationState {
  const source = safeRecord(value);
  return {
    authenticated: source.authenticated === true,
    connected: typeof source.connected === "boolean" ? source.connected : null,
    competing: source.competing === true,
  };
}

class NodeIbkrGatewayTransport implements IbkrGatewayTransport {
  public constructor(private readonly config: IbkrRuntimeConfig) {}

  private request(path: "/iserver/auth/status", signal: AbortSignal): Promise<IbkrGatewayResponse> {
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
          const status = response.statusCode ?? 502;
          if (
            response.statusCode !== undefined &&
            response.statusCode >= 300 &&
            response.statusCode < 400
          ) {
            response.destroy();
            request.destroy();
            reject(new Error("IBKR_REDIRECT_REJECTED"));
            return;
          }
          const parseBody = status >= 200 && status < 300;
          const chunks: Buffer[] = [];
          let bytes = 0;
          response.on("data", (chunk: Buffer | string) => {
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            bytes += buffer.length;
            if (bytes > MAX_RESPONSE_BYTES) {
              request.destroy(new Error("IBKR_RESPONSE_TOO_LARGE"));
              return;
            }
            if (parseBody) chunks.push(buffer);
          });
          response.on("end", () => {
            try {
              resolve({
                status,
                retryAfter:
                  typeof response.headers["retry-after"] === "string"
                    ? response.headers["retry-after"]
                    : null,
                body: parseBody
                  ? projectAuthenticationStatus(boundedJson(Buffer.concat(chunks).toString("utf8")))
                  : projectAuthenticationStatus({}),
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

  public readAuthenticationStatus(signal: AbortSignal): Promise<IbkrGatewayResponse> {
    return this.request("/iserver/auth/status", signal);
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

export class IbkrGatewayClient implements IbkrGatewayPort {
  private readonly transport: IbkrGatewayTransport;
  private readonly now: () => Date;
  private readonly governor: IbkrRequestGate;
  private readonly timeoutMs: number;

  public constructor(
    private readonly config: IbkrRuntimeConfig,
    options: {
      readonly transport?: IbkrGatewayTransport;
      readonly now?: () => Date;
      readonly governor?: IbkrRequestGate;
      readonly timeoutMs?: number;
    } = {},
  ) {
    this.transport = options.transport ?? new NodeIbkrGatewayTransport(config);
    this.now = options.now ?? (() => new Date());
    this.governor = options.governor ?? new IbkrRequestGovernor();
    this.timeoutMs = options.timeoutMs ?? DIAGNOSTICS_TIMEOUT_MS;
    if (
      !Number.isSafeInteger(this.timeoutMs) ||
      this.timeoutMs < 1 ||
      this.timeoutMs > DIAGNOSTICS_TIMEOUT_MS
    ) {
      throw new RangeError(
        "The IBKR diagnostics timeout must be between 1 and 5,000 milliseconds.",
      );
    }
  }

  public async getConnectionStatus(signal?: AbortSignal): Promise<IbkrConnectionStatus> {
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
      const timeoutSignal = AbortSignal.timeout(this.timeoutMs);
      const boundedSignal =
        signal === undefined ? timeoutSignal : AbortSignal.any([signal, timeoutSignal]);
      await this.governor.acquire(boundedSignal);
      const response = await this.transport.readAuthenticationStatus(boundedSignal);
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
      if (response.status === 401 || response.status === 403) {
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

      if (response.body.competing) {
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
      const authenticated = response.body.authenticated;
      const connected = response.body.connected ?? true;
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
}
