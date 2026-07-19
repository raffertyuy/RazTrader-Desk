function abortError(signal: AbortSignal): unknown {
  return signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
}

function abortableSleep(milliseconds: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(abortError(signal));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, milliseconds);
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError(signal));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export interface IbkrRequestGate {
  acquire(signal: AbortSignal): Promise<void>;
}

export class IbkrRequestGovernor implements IbkrRequestGate {
  private readonly starts: number[] = [];
  private tail: Promise<void> = Promise.resolve();

  public constructor(
    private readonly options: {
      readonly limit?: number;
      readonly windowMs?: number;
      readonly nowMs?: () => number;
      readonly sleep?: (milliseconds: number, signal: AbortSignal) => Promise<void>;
    } = {},
  ) {}

  public acquire(signal: AbortSignal): Promise<void> {
    const scheduled = this.tail.then(
      () => this.waitForWindow(signal),
      () => this.waitForWindow(signal),
    );
    this.tail = scheduled.then(
      () => undefined,
      () => undefined,
    );
    return scheduled;
  }

  private async waitForWindow(signal: AbortSignal): Promise<void> {
    const limit = this.options.limit ?? 10;
    const windowMs = this.options.windowMs ?? 1_000;
    const nowMs = this.options.nowMs ?? Date.now;
    const sleep = this.options.sleep ?? abortableSleep;
    if (!Number.isSafeInteger(limit) || limit < 1) {
      throw new RangeError("IBKR request limit must be a positive safe integer.");
    }
    if (!Number.isSafeInteger(windowMs) || windowMs < 1) {
      throw new RangeError("IBKR pacing window must be a positive safe integer.");
    }

    while (true) {
      if (signal.aborted) throw abortError(signal);
      const now = nowMs();
      while (this.starts.length > 0 && this.starts[0]! <= now - windowMs) {
        this.starts.shift();
      }
      if (this.starts.length < limit) {
        this.starts.push(now);
        return;
      }
      await sleep(Math.max(1, this.starts[0]! + windowMs - now), signal);
    }
  }
}
