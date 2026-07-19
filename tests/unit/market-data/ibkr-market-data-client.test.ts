import { EventEmitter } from "node:events";

import { beforeEach, describe, expect, it, vi } from "vitest";

const { httpsRequestMock } = vi.hoisted(() => ({
  httpsRequestMock: vi.fn(),
}));

vi.mock("node:https", () => ({
  request: httpsRequestMock,
}));

import {
  IbkrMarketDataClient,
  IbkrHttpError,
  type IbkrHistoryRequest,
  type IbkrMarketDataTransport,
} from "@/infrastructure/market-data/ibkr/ibkr-market-data-client";
import { loadConfig } from "@/lib/config/env";

function enqueueHttpsResponse(input: {
  readonly status?: number;
  readonly chunks?: readonly (Buffer | string)[];
  readonly headers?: Readonly<Record<string, string>>;
  readonly end?: boolean;
}): void {
  httpsRequestMock.mockImplementationOnce(
    (
      _url: URL,
      _options: Readonly<Record<string, unknown>>,
      callback: (
        response: EventEmitter & {
          statusCode: number;
          headers: Readonly<Record<string, string>>;
          destroy: () => void;
        },
      ) => void,
    ) => {
      const request = new EventEmitter() as EventEmitter & {
        end: () => void;
        destroy: (error?: Error) => void;
      };
      const response = new EventEmitter() as EventEmitter & {
        statusCode: number;
        headers: Readonly<Record<string, string>>;
        destroy: () => void;
      };
      response.statusCode = input.status ?? 200;
      response.headers = input.headers ?? {};
      response.destroy = vi.fn();
      request.destroy = (error?: Error) => {
        if (error !== undefined) queueMicrotask(() => request.emit("error", error));
      };
      request.end = () => {
        callback(response);
        queueMicrotask(() => {
          for (const chunk of input.chunks ?? []) response.emit("data", chunk);
          if (input.end !== false) response.emit("end");
        });
      };
      return request;
    },
  );
}

function createHarness() {
  const calls: string[] = [];
  let now = 1_000;
  const transport: IbkrMarketDataTransport = {
    async bootstrap() {
      calls.push("bootstrap");
    },
    async keepAlive() {
      calls.push("tickle");
    },
    async searchContracts(symbol, securityType) {
      calls.push(`search:${symbol}:${securityType}`);
      return [];
    },
    async readContractInfo(conid) {
      calls.push(`contract:${conid}`);
      return { conid };
    },
    async readSnapshots(conids, fields) {
      calls.push(`snapshot:${conids.join(",")}:${fields.join(",")}`);
      return [{ conid: conids[0] }];
    },
    async readHistory(request: IbkrHistoryRequest) {
      calls.push(`history:${request.conid}:${request.period}:${request.bar}`);
      return { data: [] };
    },
  };
  const client = new IbkrMarketDataClient(loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" }).ibkr, {
    transport,
    sleep: async (milliseconds) => {
      calls.push(`sleep:${milliseconds}`);
    },
    nowMs: () => now,
  });
  return {
    calls,
    client,
    advance(milliseconds: number) {
      now += milliseconds;
    },
  };
}

async function flushAsyncWork(): Promise<void> {
  for (let index = 0; index < 10; index += 1) {
    await Promise.resolve();
  }
}

describe("IBKR bounded market-data client", () => {
  beforeEach(() => {
    httpsRequestMock.mockReset();
  });

  it("drains identifier-bearing bootstrap and keepalive bodies without parsing them", async () => {
    let now = 1_000;
    enqueueHttpsResponse({ chunks: ["deliberately not JSON"] });
    enqueueHttpsResponse({ chunks: ['[{"conid":265598}]'] });
    enqueueHttpsResponse({ chunks: ['[{"conid":265598}]'] });
    const client = new IbkrMarketDataClient(loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" }).ibkr, {
      governor: { acquire: async () => undefined },
      sleep: async () => undefined,
      nowMs: () => now,
    });

    await expect(
      client.getSnapshots(["265598"], ["31"], new AbortController().signal),
    ).resolves.toEqual([{ conid: 265598 }]);
    expect(
      httpsRequestMock.mock.calls.map(([url, options]) => [String(url), options.method]),
    ).toEqual([
      ["https://127.0.0.1:5000/v1/api/iserver/accounts", "GET"],
      ["https://127.0.0.1:5000/v1/api/iserver/marketdata/snapshot?conids=265598&fields=31", "GET"],
      ["https://127.0.0.1:5000/v1/api/iserver/marketdata/snapshot?conids=265598&fields=31", "GET"],
    ]);

    now += 60_000;
    enqueueHttpsResponse({ chunks: ["also deliberately not JSON"] });
    enqueueHttpsResponse({ chunks: ['{"data":[]}'] });
    await expect(
      client.getHistory(
        { conid: "265598", period: "1m", bar: "1d", outsideRth: false },
        new AbortController().signal,
      ),
    ).resolves.toEqual({ data: [] });
    expect(
      httpsRequestMock.mock.calls.slice(-2).map(([url, options]) => [String(url), options.method]),
    ).toEqual([
      ["https://127.0.0.1:5000/v1/api/tickle", "POST"],
      [
        "https://127.0.0.1:5000/v1/api/iserver/marketdata/history?conid=265598&period=1m&bar=1d&outsideRth=false",
        "GET",
      ],
    ]);
  });

  it("rejects an oversized identifier-bearing response before any market-data read", async () => {
    enqueueHttpsResponse({ chunks: [Buffer.alloc(65_537)] });
    const client = new IbkrMarketDataClient(loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" }).ibkr, {
      governor: { acquire: async () => undefined },
      sleep: async () => undefined,
    });

    await expect(
      client.getSnapshots(["265598"], ["31"], new AbortController().signal),
    ).rejects.toThrow("IBKR_RESPONSE_TOO_LARGE");
    expect(httpsRequestMock).toHaveBeenCalledTimes(1);
  });

  it("bounds parsed market responses and rejects invalid JSON", async () => {
    enqueueHttpsResponse({ chunks: [] });
    enqueueHttpsResponse({ chunks: [Buffer.alloc(1_048_577)] });
    const oversizedClient = new IbkrMarketDataClient(
      loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" }).ibkr,
      {
        governor: { acquire: async () => undefined },
      },
    );
    await expect(
      oversizedClient.getContractInfo("265598", new AbortController().signal),
    ).rejects.toThrow("IBKR_RESPONSE_TOO_LARGE");

    httpsRequestMock.mockReset();
    enqueueHttpsResponse({ chunks: [] });
    enqueueHttpsResponse({ chunks: ["not JSON"] });
    const invalidClient = new IbkrMarketDataClient(
      loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" }).ibkr,
      {
        governor: { acquire: async () => undefined },
      },
    );
    await expect(
      invalidClient.getContractInfo("265598", new AbortController().signal),
    ).rejects.toThrow("IBKR_RESPONSE_INVALID");
  });

  it("surfaces Retry-After from a 429 without automatically retrying", async () => {
    enqueueHttpsResponse({ chunks: [] });
    enqueueHttpsResponse({ status: 429, headers: { "retry-after": "7" }, chunks: ["{}"] });
    const client = new IbkrMarketDataClient(loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" }).ibkr, {
      governor: { acquire: async () => undefined },
    });

    await expect(
      client.searchContracts("AAPL", "STK", new AbortController().signal),
    ).rejects.toMatchObject({
      status: 429,
      retryAfterSeconds: 7,
    });
    expect(httpsRequestMock).toHaveBeenCalledTimes(2);
  });

  it("enforces a hard ten-second timeout on a stalled gateway response", async () => {
    vi.useFakeTimers();
    try {
      enqueueHttpsResponse({ end: false });
      const client = new IbkrMarketDataClient(loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" }).ibkr, {
        governor: { acquire: async () => undefined },
        sleep: async () => undefined,
      });
      const pending = client.getSnapshots(["265598"], ["31"], new AbortController().signal);
      const expectedTimeout = expect(pending).rejects.toThrow("IBKR_REQUEST_TIMEOUT");
      await flushAsyncWork();
      await vi.advanceTimersByTimeAsync(10_000);
      await expectedTimeout;
    } finally {
      vi.useRealTimers();
    }
  });

  it("makes no broker transport calls when IBKR is disabled", async () => {
    const harness = createHarness();
    const disabled = new IbkrMarketDataClient(
      loadConfig({
        RAZ_MARKET_DATA_MODE: "hybrid",
        RAZ_LAN_MODE: "true",
      }).ibkr,
      {
        transport: {
          async bootstrap() {
            harness.calls.push("bootstrap");
          },
          async keepAlive() {
            harness.calls.push("tickle");
          },
          async searchContracts() {
            harness.calls.push("search");
            return [];
          },
          async readContractInfo() {
            harness.calls.push("contract");
            return {};
          },
          async readSnapshots() {
            harness.calls.push("snapshot");
            return [];
          },
          async readHistory() {
            harness.calls.push("history");
            return { data: [] };
          },
        },
        sleep: async () => undefined,
      },
    );
    const signal = new AbortController().signal;

    await expect(disabled.searchContracts("AAPL", "STK", signal)).rejects.toThrow(/disabled/i);
    await expect(disabled.getContractInfo("265598", signal)).rejects.toThrow(/disabled/i);
    await expect(disabled.getSnapshots(["265598"], ["31"], signal)).rejects.toThrow(/disabled/i);
    await expect(
      disabled.getHistory({ conid: "265598", period: "1m", bar: "1d", outsideRth: false }, signal),
    ).rejects.toThrow(/disabled/i);
    expect(harness.calls).toEqual([]);
  });

  it("bootstraps once, performs snapshot preflight, and waits before the populated read", async () => {
    const harness = createHarness();
    await expect(
      harness.client.getSnapshots(["265598"], ["31", "6509"], new AbortController().signal),
    ).resolves.toEqual([{ conid: "265598" }]);
    expect(harness.calls).toEqual([
      "bootstrap",
      "snapshot:265598:31,6509",
      "sleep:500",
      "snapshot:265598:31,6509",
    ]);

    harness.calls.length = 0;
    await harness.client.getHistory(
      { conid: "265598", period: "1m", bar: "1d", outsideRth: false },
      new AbortController().signal,
    );
    expect(harness.calls).toEqual(["history:265598:1m:1d"]);

    harness.advance(60_000);
    harness.calls.length = 0;
    await harness.client.getHistory(
      { conid: "265598", period: "1y", bar: "1d", outsideRth: false },
      new AbortController().signal,
    );
    expect(harness.calls).toEqual(["tickle", "history:265598:1y:1d"]);
  });

  it("coalesces concurrent bootstrap requests into a single transport call", async () => {
    let resolveBootstrap: (() => void) | undefined;
    const bootstrapGate = new Promise<void>((resolve) => {
      resolveBootstrap = resolve;
    });
    let bootstrapCalls = 0;
    const historyCalls: string[] = [];
    const transport: IbkrMarketDataTransport = {
      async bootstrap() {
        bootstrapCalls += 1;
        await bootstrapGate;
      },
      async keepAlive() {
        return undefined;
      },
      async searchContracts() {
        return [];
      },
      async readContractInfo() {
        return {};
      },
      async readSnapshots() {
        return [];
      },
      async readHistory(request) {
        historyCalls.push(request.conid);
        return { data: [] };
      },
    };
    const client = new IbkrMarketDataClient(loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" }).ibkr, {
      governor: { acquire: async () => undefined },
      transport,
    });
    const signal = new AbortController().signal;

    const first = client.getHistory(
      { conid: "1", period: "1m", bar: "1d", outsideRth: false },
      signal,
    );
    const second = client.getHistory(
      { conid: "2", period: "1m", bar: "1d", outsideRth: false },
      signal,
    );

    await flushAsyncWork();
    expect(bootstrapCalls).toBe(1);
    resolveBootstrap?.();
    await expect(Promise.all([first, second])).resolves.toHaveLength(2);
    expect(historyCalls).toEqual(["1", "2"]);
  });

  it("invalidates the one-time bootstrap after a 401 and bootstraps the next active request", async () => {
    let bootstrapCalls = 0;
    let historyCalls = 0;
    const transport: IbkrMarketDataTransport = {
      async bootstrap() {
        bootstrapCalls += 1;
      },
      async keepAlive() {
        return undefined;
      },
      async searchContracts() {
        return [];
      },
      async readContractInfo() {
        return {};
      },
      async readSnapshots() {
        return [];
      },
      async readHistory() {
        historyCalls += 1;
        if (historyCalls === 1) throw new IbkrHttpError(401, null);
        return { data: [] };
      },
    };
    const client = new IbkrMarketDataClient(loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" }).ibkr, {
      governor: { acquire: async () => undefined },
      transport,
    });
    const request = {
      conid: "265598",
      period: "1m",
      bar: "1d",
      outsideRth: false,
    } as const;

    await expect(client.getHistory(request, new AbortController().signal)).rejects.toMatchObject({
      status: 401,
    });
    await expect(client.getHistory(request, new AbortController().signal)).resolves.toEqual({
      data: [],
    });
    expect(bootstrapCalls).toBe(2);
  });

  it("limits history reads to five, releases queued work, and drops an aborted waiter", async () => {
    const started: string[] = [];
    const completions = new Map<string, () => void>();
    let active = 0;
    let maximumActive = 0;
    const transport: IbkrMarketDataTransport = {
      async bootstrap() {
        return undefined;
      },
      async keepAlive() {
        return undefined;
      },
      async searchContracts() {
        return [];
      },
      async readContractInfo() {
        return {};
      },
      async readSnapshots() {
        return [];
      },
      readHistory(request) {
        started.push(request.conid);
        active += 1;
        maximumActive = Math.max(maximumActive, active);
        return new Promise((resolve) => {
          completions.set(request.conid, () => {
            active -= 1;
            resolve({ data: [] });
          });
        });
      },
    };
    const client = new IbkrMarketDataClient(loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" }).ibkr, {
      governor: { acquire: async () => undefined },
      transport,
    });
    const controllers = Array.from({ length: 7 }, () => new AbortController());
    const requests = controllers.map((controller, index) =>
      client.getHistory(
        {
          conid: String(index + 1),
          period: "1m",
          bar: "1d",
          outsideRth: false,
        },
        controller.signal,
      ),
    );

    await flushAsyncWork();
    expect(started).toEqual(["1", "2", "3", "4", "5"]);
    expect(maximumActive).toBe(5);

    controllers[6]?.abort();
    await expect(requests[6]).rejects.toMatchObject({ name: "AbortError" });
    expect(started).not.toContain("7");

    completions.get("1")?.();
    await requests[0];
    await flushAsyncWork();
    expect(started).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(maximumActive).toBe(5);

    for (const conid of ["2", "3", "4", "5", "6"]) {
      completions.get(conid)?.();
    }
    await expect(Promise.all(requests.slice(1, 6))).resolves.toHaveLength(5);
  });

  it("validates symbols, conids, fields, periods, and bar sizes before transport", async () => {
    const harness = createHarness();
    await expect(
      harness.client.searchContracts("../../orders", "STK", new AbortController().signal),
    ).rejects.toThrow(/symbol/i);
    await expect(
      harness.client.getSnapshots(["abc"], ["31"], new AbortController().signal),
    ).rejects.toThrow(/conid/i);
    await expect(
      harness.client.getContractInfo("../account", new AbortController().signal),
    ).rejects.toThrow(/conid/i);
    await expect(
      harness.client.getSnapshots(["265598"], ["lastPrice"], new AbortController().signal),
    ).rejects.toThrow(/field/i);
    await expect(
      harness.client.getHistory(
        { conid: "265598", period: "all", bar: "1d", outsideRth: false },
        new AbortController().signal,
      ),
    ).rejects.toThrow(/period/i);
    await expect(
      harness.client.getHistory(
        { conid: "265598", period: "1y", bar: "tick", outsideRth: false },
        new AbortController().signal,
      ),
    ).rejects.toThrow(/bar size/i);
    expect(harness.calls).toEqual([]);
  });
});
