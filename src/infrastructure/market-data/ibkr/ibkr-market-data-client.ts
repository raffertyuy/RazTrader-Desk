import { request as httpsRequest } from "node:https";

import type { IbkrRuntimeConfig } from "@/lib/config/env";

if (typeof window !== "undefined") {
  throw new Error("The IBKR market-data client is server-only.");
}

export type IbkrSecurityType = "STK" | "CASH";

export interface IbkrHistoryRequest {
  readonly conid: string;
  readonly period: string;
  readonly bar: string;
  readonly outsideRth: boolean;
}

export interface IbkrMarketDataTransport {
  bootstrap(signal: AbortSignal): Promise<unknown>;
  searchContracts(
    symbol: string,
    securityType: IbkrSecurityType,
    signal: AbortSignal,
  ): Promise<unknown>;
  readSnapshots(
    conids: readonly string[],
    fields: readonly string[],
    signal: AbortSignal,
  ): Promise<unknown>;
  readHistory(request: IbkrHistoryRequest, signal: AbortSignal): Promise<unknown>;
}

export class IbkrHttpError extends Error {
  public constructor(
    public readonly status: number,
    public readonly retryAfterSeconds: number | null,
  ) {
    super("The IBKR gateway rejected a read-only market-data request.");
    this.name = "IbkrHttpError";
  }
}

const MAX_RESPONSE_BYTES = 1_048_576;
const SYMBOL_PATTERN = /^[A-Z0-9 .&/-]{1,32}$/;
const CONID_PATTERN = /^\d{1,20}$/;
const FIELD_PATTERN = /^\d{1,5}$/;
const PERIOD_PATTERN = /^\d{1,3}[dwmy]$/;
const BAR_VALUES = new Set(["1min", "2min", "5min", "15min", "30min", "1h", "1d", "1w", "1m"]);

function parseRetryAfter(value: string | string[] | undefined): number | null {
  const text = Array.isArray(value) ? value[0] : value;
  if (text === undefined || !/^\d+$/.test(text)) return null;
  const parsed = Number(text);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function normalizePeriod(value: string): string {
  const compact = value.replace(/\s+/g, "").toLowerCase();
  if (!PERIOD_PATTERN.test(compact)) {
    throw new TypeError("The IBKR historical period is invalid.");
  }
  return compact;
}

class NodeIbkrMarketDataTransport implements IbkrMarketDataTransport {
  public constructor(private readonly config: IbkrRuntimeConfig) {}

  private request(path: string, query: URLSearchParams, signal: AbortSignal): Promise<unknown> {
    const url = new URL(`${this.config.baseUrl}${path}`);
    url.search = query.toString();
    if (url.origin !== this.config.origin || !url.pathname.startsWith("/v1/api/")) {
      throw new TypeError("The IBKR request escaped the configured gateway origin.");
    }

    return new Promise((resolve, reject) => {
      const request = httpsRequest(
        url,
        {
          method: "GET",
          headers: { accept: "application/json" },
          rejectUnauthorized: this.config.tlsMode === "strict",
          signal,
        },
        (response) => {
          const status = response.statusCode ?? 502;
          if (status >= 300 && status < 400) {
            response.resume();
            reject(new Error("IBKR_REDIRECT_REJECTED"));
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
            if (status < 200 || status >= 300) {
              reject(new IbkrHttpError(status, parseRetryAfter(response.headers["retry-after"])));
              return;
            }
            try {
              const text = Buffer.concat(chunks).toString("utf8");
              resolve(text.length === 0 ? {} : JSON.parse(text));
            } catch {
              reject(new Error("IBKR_RESPONSE_INVALID"));
            }
          });
        },
      );
      request.on("error", reject);
      request.end();
    });
  }

  public bootstrap(signal: AbortSignal): Promise<unknown> {
    return this.request("/iserver/accounts", new URLSearchParams(), signal);
  }

  public searchContracts(
    symbol: string,
    securityType: IbkrSecurityType,
    signal: AbortSignal,
  ): Promise<unknown> {
    return this.request(
      "/iserver/secdef/search",
      new URLSearchParams({ symbol, secType: securityType }),
      signal,
    );
  }

  public readSnapshots(
    conids: readonly string[],
    fields: readonly string[],
    signal: AbortSignal,
  ): Promise<unknown> {
    return this.request(
      "/iserver/marketdata/snapshot",
      new URLSearchParams({ conids: conids.join(","), fields: fields.join(",") }),
      signal,
    );
  }

  public readHistory(request: IbkrHistoryRequest, signal: AbortSignal): Promise<unknown> {
    return this.request(
      "/iserver/marketdata/history",
      new URLSearchParams({
        conid: request.conid,
        period: request.period,
        bar: request.bar,
        outsideRth: String(request.outsideRth),
      }),
      signal,
    );
  }
}

export class IbkrMarketDataClient {
  private readonly transport: IbkrMarketDataTransport;
  private readonly sleep: (milliseconds: number) => Promise<void>;
  private bootstrapValidUntil = 0;

  public constructor(
    config: IbkrRuntimeConfig,
    options: {
      readonly transport?: IbkrMarketDataTransport;
      readonly sleep?: (milliseconds: number) => Promise<void>;
      readonly nowMs?: () => number;
    } = {},
  ) {
    this.transport = options.transport ?? new NodeIbkrMarketDataTransport(config);
    this.sleep =
      options.sleep ??
      ((milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)));
    this.nowMs = options.nowMs ?? Date.now;
  }

  private readonly nowMs: () => number;

  private async ensureBootstrap(signal: AbortSignal): Promise<void> {
    const now = this.nowMs();
    if (now < this.bootstrapValidUntil) return;
    await this.transport.bootstrap(signal);
    this.bootstrapValidUntil = now + 60_000;
  }

  public async searchContracts(
    symbol: string,
    securityType: IbkrSecurityType,
    signal: AbortSignal,
  ): Promise<unknown> {
    const normalized = symbol.trim().toUpperCase();
    if (
      !SYMBOL_PATTERN.test(normalized) ||
      normalized.includes("..") ||
      normalized.startsWith("/") ||
      normalized.endsWith("/") ||
      normalized.includes("//")
    ) {
      throw new TypeError("The IBKR contract search symbol is invalid.");
    }
    return this.transport.searchContracts(normalized, securityType, signal);
  }

  public async getSnapshots(
    conids: readonly string[],
    fields: readonly string[],
    signal: AbortSignal,
  ): Promise<unknown> {
    if (
      conids.length < 1 ||
      conids.length > 100 ||
      conids.some((value) => !CONID_PATTERN.test(value))
    ) {
      throw new TypeError("The IBKR snapshot conid list is invalid.");
    }
    if (
      fields.length < 1 ||
      fields.length > 50 ||
      fields.some((value) => !FIELD_PATTERN.test(value))
    ) {
      throw new TypeError("The IBKR snapshot field list is invalid.");
    }
    await this.ensureBootstrap(signal);
    await this.transport.readSnapshots(conids, fields, signal);
    await this.sleep(500);
    return this.transport.readSnapshots(conids, fields, signal);
  }

  public async getHistory(request: IbkrHistoryRequest, signal: AbortSignal): Promise<unknown> {
    if (!CONID_PATTERN.test(request.conid)) {
      throw new TypeError("The IBKR historical conid is invalid.");
    }
    const normalized = { ...request, period: normalizePeriod(request.period) };
    if (!BAR_VALUES.has(normalized.bar)) {
      throw new TypeError("The IBKR historical bar size is unsupported.");
    }
    await this.ensureBootstrap(signal);
    return this.transport.readHistory(normalized, signal);
  }
}
