import { describe, expect, it } from "vitest";

import { IbkrRequestGovernor } from "@/infrastructure/market-data/ibkr/ibkr-request-governor";

async function flushAsyncWork(): Promise<void> {
  for (let index = 0; index < 10; index += 1) await Promise.resolve();
}

describe("IBKR global request governor", () => {
  it("allows ten starts per rolling second and queues the next request", async () => {
    let now = 1_000;
    let requestedDelay: number | null = null;
    let releaseSleep: (() => void) | undefined;
    const governor = new IbkrRequestGovernor({
      nowMs: () => now,
      sleep: async (milliseconds) => {
        requestedDelay = milliseconds;
        await new Promise<void>((resolve) => {
          releaseSleep = resolve;
        });
      },
    });
    const signal = new AbortController().signal;

    await Promise.all(Array.from({ length: 10 }, () => governor.acquire(signal)));
    const queued = governor.acquire(signal);
    await flushAsyncWork();
    expect(requestedDelay).toBe(1_000);

    now += 1_000;
    releaseSleep?.();
    await expect(queued).resolves.toBeUndefined();
  });

  it("removes an aborted queued request without blocking later work", async () => {
    let now = 1_000;
    const controller = new AbortController();
    const governor = new IbkrRequestGovernor({
      limit: 1,
      nowMs: () => now,
      sleep: async (_milliseconds, signal) =>
        new Promise<void>((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        }),
    });
    await governor.acquire(new AbortController().signal);

    const queued = governor.acquire(controller.signal);
    await flushAsyncWork();
    controller.abort();
    await expect(queued).rejects.toMatchObject({ name: "AbortError" });

    now += 1_000;
    await expect(governor.acquire(new AbortController().signal)).resolves.toBeUndefined();
  });
});
