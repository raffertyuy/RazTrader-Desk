import { describe, expect, it } from "vitest";

import {
  IbkrMarketDataClient,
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

describe("IBKR bounded market-data client", () => {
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
