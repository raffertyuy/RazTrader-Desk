import { describe, expect, it } from "vitest";

import {
  IbkrMarketDataClient,
  IbkrMarketDataPrivacyError,
  type IbkrHistoryRequest,
  type IbkrMarketDataTransport,
} from "@/infrastructure/market-data/ibkr/ibkr-market-data-client";
import { loadConfig } from "@/lib/config/env";

function createHarness() {
  const calls: string[] = [];
  let now = 1_000;
  const transport: IbkrMarketDataTransport = {
    async bootstrap() {
      calls.push("bootstrap");
      return {};
    },
    async searchContracts(symbol, securityType) {
      calls.push(`search:${symbol}:${securityType}`);
      return [];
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
  it("fails closed before market-data transport when vendor bootstrap violates privacy policy", async () => {
    const client = new IbkrMarketDataClient(loadConfig({ RAZ_MARKET_DATA_MODE: "hybrid" }).ibkr, {
      governor: { acquire: async () => undefined },
      sleep: async () => undefined,
    });

    await expect(
      client.getSnapshots(["265598"], ["31"], new AbortController().signal),
    ).rejects.toBeInstanceOf(IbkrMarketDataPrivacyError);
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
            return {};
          },
          async searchContracts() {
            harness.calls.push("search");
            return [];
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

    harness.advance(60_001);
    harness.calls.length = 0;
    await harness.client.getHistory(
      { conid: "265598", period: "1y", bar: "1d", outsideRth: false },
      new AbortController().signal,
    );
    expect(harness.calls).toEqual(["bootstrap", "history:265598:1y:1d"]);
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
        return {};
      },
      async searchContracts() {
        return [];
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

  it("limits history reads to five, releases queued work, and drops an aborted waiter", async () => {
    const started: string[] = [];
    const completions = new Map<string, () => void>();
    let active = 0;
    let maximumActive = 0;
    const transport: IbkrMarketDataTransport = {
      async bootstrap() {
        return {};
      },
      async searchContracts() {
        return [];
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
