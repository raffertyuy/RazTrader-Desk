import { request as httpsRequest } from "node:https";

import type { IbkrRuntimeConfig } from "@/lib/config/env";

import { IbkrRequestGovernor, type IbkrRequestGate } from "./ibkr-request-governor";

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
  bootstrap(signal: AbortSignal): Promise<void>;
  keepAlive(signal: AbortSignal): Promise<void>;
  searchContracts(
    symbol: string,
    securityType: IbkrSecurityType,
    signal: AbortSignal,
  ): Promise<unknown>;
  readContractInfo(conid: string, signal: AbortSignal): Promise<unknown>;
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

const MAX_PARSED_RESPONSE_BYTES = 1_048_576;
const MAX_DISCARDED_RESPONSE_BYTES = 65_536;
const REQUEST_TIMEOUT_MS = 10_000;
const SESSION_KEEPALIVE_INTERVAL_MS = 60_000;
const SYMBOL_PATTERN = /^[A-Z0-9 .&/-]{1,32}$/;
const CONID_PATTERN = /^\d{1,20}$/;
const FIELD_PATTERN = /^\d{1,5}$/;
const PERIOD_PATTERN = /^\d{1,3}[dwmy]$/;
const BAR_VALUES = new Set(["1min", "2min", "5min", "15min", "30min", "1h", "1d", "1w", "1m"]);
const REVIEWED_JSON_GET_PATHS = new Set([
  "/iserver/secdef/search",
  "/iserver/marketdata/snapshot",
  "/iserver/marketdata/history",
]);
const CONTRACT_INFO_PATH_PATTERN = /^\/iserver\/contract\/\d{1,20}\/info$/;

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

  private url(
    path: string,
    method: "GET" | "POST",
    responsePolicy: "PARSED_JSON" | "DISCARDED",
    query: URLSearchParams = new URLSearchParams(),
  ): URL {
    const reviewed =
      (responsePolicy === "PARSED_JSON" &&
        method === "GET" &&
        (REVIEWED_JSON_GET_PATHS.has(path) || CONTRACT_INFO_PATH_PATTERN.test(path))) ||
      (responsePolicy === "DISCARDED" &&
        ((method === "GET" && path === "/iserver/accounts") ||
          (method === "POST" && path === "/tickle")));
    if (!reviewed) {
      throw new TypeError("The IBKR endpoint is outside the reviewed market-data boundary.");
    }
    const url = new URL(`${this.config.baseUrl}${path}`);
    url.search = query.toString();
    if (url.origin !== this.config.origin || !url.pathname.startsWith("/v1/api/")) {
      throw new TypeError("The IBKR request escaped the configured gateway origin.");
    }
    return url;
  }

  private requestJson(path: string, query: URLSearchParams, signal: AbortSignal): Promise<unknown> {
    const url = this.url(path, "GET", "PARSED_JSON", query);

    return new Promise((resolve, reject) => {
      let settled = false;
      let timeout: NodeJS.Timeout | null = null;
      const fail = (reason: unknown): void => {
        if (settled) return;
        settled = true;
        if (timeout !== null) clearTimeout(timeout);
        reject(reason);
      };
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
            response.destroy();
            request.destroy();
            fail(new Error("IBKR_REDIRECT_REJECTED"));
            return;
          }
          const chunks: Buffer[] = [];
          let bytes = 0;
          response.on("data", (chunk: Buffer | string) => {
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            bytes += buffer.length;
            if (bytes > MAX_PARSED_RESPONSE_BYTES) {
              const error = new Error("IBKR_RESPONSE_TOO_LARGE");
              response.destroy();
              request.destroy(error);
              fail(error);
              return;
            }
            chunks.push(buffer);
          });
          response.on("end", () => {
            if (settled) return;
            if (status < 200 || status >= 300) {
              fail(new IbkrHttpError(status, parseRetryAfter(response.headers["retry-after"])));
              return;
            }
            try {
              const text = Buffer.concat(chunks).toString("utf8");
              const parsed = text.length === 0 ? {} : JSON.parse(text);
              settled = true;
              if (timeout !== null) clearTimeout(timeout);
              resolve(parsed);
            } catch {
              fail(new Error("IBKR_RESPONSE_INVALID"));
            }
          });
          response.on("aborted", () => fail(new Error("IBKR_RESPONSE_ABORTED")));
          response.on("error", fail);
        },
      );
      request.on("error", fail);
      timeout = setTimeout(() => {
        const error = new Error("IBKR_REQUEST_TIMEOUT");
        request.destroy(error);
        fail(error);
      }, REQUEST_TIMEOUT_MS);
      timeout.unref();
      request.end();
    });
  }

  private requestDiscardingResponse(
    path: "/iserver/accounts" | "/tickle",
    method: "GET" | "POST",
    signal: AbortSignal,
  ): Promise<void> {
    const url = this.url(path, method, "DISCARDED");
    return new Promise((resolve, reject) => {
      let settled = false;
      let timeout: NodeJS.Timeout | null = null;
      const fail = (reason: unknown): void => {
        if (settled) return;
        settled = true;
        if (timeout !== null) clearTimeout(timeout);
        reject(reason);
      };
      const request = httpsRequest(
        url,
        {
          method,
          headers: { accept: "application/json" },
          rejectUnauthorized: this.config.tlsMode === "strict",
          signal,
        },
        (response) => {
          const status = response.statusCode ?? 502;
          if (status >= 300 && status < 400) {
            response.destroy();
            request.destroy();
            fail(new Error("IBKR_REDIRECT_REJECTED"));
            return;
          }
          let bytes = 0;
          response.on("data", (chunk: Buffer | string) => {
            bytes += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(chunk);
            if (bytes > MAX_DISCARDED_RESPONSE_BYTES) {
              const error = new Error("IBKR_RESPONSE_TOO_LARGE");
              response.destroy();
              request.destroy(error);
              fail(error);
            }
          });
          response.on("end", () => {
            if (settled) return;
            if (status < 200 || status >= 300) {
              fail(new IbkrHttpError(status, parseRetryAfter(response.headers["retry-after"])));
              return;
            }
            settled = true;
            if (timeout !== null) clearTimeout(timeout);
            resolve();
          });
          response.on("aborted", () => fail(new Error("IBKR_RESPONSE_ABORTED")));
          response.on("error", fail);
        },
      );
      request.on("error", fail);
      timeout = setTimeout(() => {
        const error = new Error("IBKR_REQUEST_TIMEOUT");
        request.destroy(error);
        fail(error);
      }, REQUEST_TIMEOUT_MS);
      timeout.unref();
      request.end();
    });
  }

  public bootstrap(signal: AbortSignal): Promise<void> {
    return this.requestDiscardingResponse("/iserver/accounts", "GET", signal);
  }

  public keepAlive(signal: AbortSignal): Promise<void> {
    return this.requestDiscardingResponse("/tickle", "POST", signal);
  }

  public searchContracts(
    symbol: string,
    securityType: IbkrSecurityType,
    signal: AbortSignal,
  ): Promise<unknown> {
    return this.requestJson(
      "/iserver/secdef/search",
      new URLSearchParams({ symbol, secType: securityType }),
      signal,
    );
  }

  public readContractInfo(conid: string, signal: AbortSignal): Promise<unknown> {
    return this.requestJson(`/iserver/contract/${conid}/info`, new URLSearchParams(), signal);
  }

  public readSnapshots(
    conids: readonly string[],
    fields: readonly string[],
    signal: AbortSignal,
  ): Promise<unknown> {
    return this.requestJson(
      "/iserver/marketdata/snapshot",
      new URLSearchParams({ conids: conids.join(","), fields: fields.join(",") }),
      signal,
    );
  }

  public readHistory(request: IbkrHistoryRequest, signal: AbortSignal): Promise<unknown> {
    return this.requestJson(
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
  private readonly enabled: boolean;
  private readonly governor: IbkrRequestGate;
  private bootstrapComplete = false;
  private bootstrapPromise: Promise<void> | null = null;
  private keepAlivePromise: Promise<void> | null = null;
  private lastSessionKeepAliveAt = 0;
  private activeHistoryRequests = 0;
  private readonly historyWaiters: Array<{
    readonly signal: AbortSignal;
    readonly resolve: (release: () => void) => void;
    readonly reject: (reason?: unknown) => void;
    readonly onAbort: () => void;
  }> = [];

  public constructor(
    config: IbkrRuntimeConfig,
    options: {
      readonly transport?: IbkrMarketDataTransport;
      readonly sleep?: (milliseconds: number) => Promise<void>;
      readonly nowMs?: () => number;
      readonly governor?: IbkrRequestGate;
    } = {},
  ) {
    this.enabled = config.enabled;
    this.transport = options.transport ?? new NodeIbkrMarketDataTransport(config);
    this.sleep =
      options.sleep ??
      ((milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)));
    this.nowMs = options.nowMs ?? Date.now;
    this.governor = options.governor ?? new IbkrRequestGovernor();
  }

  private readonly nowMs: () => number;

  private assertEnabled(): void {
    if (!this.enabled) {
      throw new Error("IBKR market data is disabled.");
    }
  }

  private async ensureBootstrap(signal: AbortSignal): Promise<void> {
    if (this.bootstrapComplete) return;

    if (this.bootstrapPromise === null) {
      const bootstrapPromise = this.governor
        .acquire(signal)
        .then(() => this.transport.bootstrap(signal))
        .then(() => {
          this.bootstrapComplete = true;
          this.lastSessionKeepAliveAt = this.nowMs();
        })
        .catch((error: unknown) => {
          this.invalidateSession(error);
          throw error;
        });
      this.bootstrapPromise = bootstrapPromise;
    }

    const bootstrapPromise = this.bootstrapPromise;
    try {
      await bootstrapPromise;
    } finally {
      if (this.bootstrapPromise === bootstrapPromise) {
        this.bootstrapPromise = null;
      }
    }
  }

  private invalidateSession(error: unknown): void {
    if (error instanceof IbkrHttpError && error.status === 401) {
      this.bootstrapComplete = false;
      this.lastSessionKeepAliveAt = 0;
    }
  }

  private async ensureSession(signal: AbortSignal): Promise<void> {
    await this.ensureBootstrap(signal);
    if (this.nowMs() - this.lastSessionKeepAliveAt < SESSION_KEEPALIVE_INTERVAL_MS) return;

    if (this.keepAlivePromise === null) {
      const keepAlivePromise = this.governor
        .acquire(signal)
        .then(() => this.transport.keepAlive(signal))
        .then(() => {
          this.lastSessionKeepAliveAt = this.nowMs();
        })
        .catch((error: unknown) => {
          this.invalidateSession(error);
          throw error;
        });
      this.keepAlivePromise = keepAlivePromise;
    }

    const keepAlivePromise = this.keepAlivePromise;
    try {
      await keepAlivePromise;
    } finally {
      if (this.keepAlivePromise === keepAlivePromise) {
        this.keepAlivePromise = null;
      }
    }
  }

  private async sessionRequest<T>(request: () => Promise<T>): Promise<T> {
    try {
      return await request();
    } catch (error) {
      this.invalidateSession(error);
      throw error;
    }
  }

  private acquireHistorySlot(signal: AbortSignal): Promise<() => void> {
    if (signal.aborted) {
      return Promise.reject(
        signal.reason ?? new DOMException("The operation was aborted.", "AbortError"),
      );
    }

    if (this.activeHistoryRequests < 5) {
      this.activeHistoryRequests += 1;
      return Promise.resolve(this.createHistoryRelease());
    }

    return new Promise((resolve, reject) => {
      const waiter = {
        signal,
        resolve,
        reject,
        onAbort: () => {
          const index = this.historyWaiters.indexOf(waiter);
          if (index >= 0) {
            this.historyWaiters.splice(index, 1);
          }
          reject(signal.reason ?? new DOMException("The operation was aborted.", "AbortError"));
        },
      };
      signal.addEventListener("abort", waiter.onAbort, { once: true });
      this.historyWaiters.push(waiter);
    });
  }

  private createHistoryRelease(): () => void {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.activeHistoryRequests -= 1;

      while (this.historyWaiters.length > 0) {
        const waiter = this.historyWaiters.shift();
        if (waiter === undefined) return;
        waiter.signal.removeEventListener("abort", waiter.onAbort);
        if (waiter.signal.aborted) {
          waiter.reject(
            waiter.signal.reason ?? new DOMException("The operation was aborted.", "AbortError"),
          );
          continue;
        }
        this.activeHistoryRequests += 1;
        waiter.resolve(this.createHistoryRelease());
        return;
      }
    };
  }

  public async searchContracts(
    symbol: string,
    securityType: IbkrSecurityType,
    signal: AbortSignal,
  ): Promise<unknown> {
    this.assertEnabled();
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
    await this.ensureSession(signal);
    await this.governor.acquire(signal);
    return this.sessionRequest(() =>
      this.transport.searchContracts(normalized, securityType, signal),
    );
  }

  public async getContractInfo(conid: string, signal: AbortSignal): Promise<unknown> {
    this.assertEnabled();
    if (!CONID_PATTERN.test(conid)) {
      throw new TypeError("The IBKR contract-info conid is invalid.");
    }
    await this.ensureSession(signal);
    await this.governor.acquire(signal);
    return this.sessionRequest(() => this.transport.readContractInfo(conid, signal));
  }

  public async getSnapshots(
    conids: readonly string[],
    fields: readonly string[],
    signal: AbortSignal,
  ): Promise<unknown> {
    this.assertEnabled();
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
    await this.ensureSession(signal);
    await this.governor.acquire(signal);
    await this.sessionRequest(() => this.transport.readSnapshots(conids, fields, signal));
    await this.sleep(500);
    await this.governor.acquire(signal);
    return this.sessionRequest(() => this.transport.readSnapshots(conids, fields, signal));
  }

  public async getHistory(request: IbkrHistoryRequest, signal: AbortSignal): Promise<unknown> {
    this.assertEnabled();
    if (!CONID_PATTERN.test(request.conid)) {
      throw new TypeError("The IBKR historical conid is invalid.");
    }
    const normalized = { ...request, period: normalizePeriod(request.period) };
    if (!BAR_VALUES.has(normalized.bar)) {
      throw new TypeError("The IBKR historical bar size is unsupported.");
    }
    await this.ensureSession(signal);
    const release = await this.acquireHistorySlot(signal);
    try {
      await this.governor.acquire(signal);
      return await this.sessionRequest(() => this.transport.readHistory(normalized, signal));
    } finally {
      release();
    }
  }
}
