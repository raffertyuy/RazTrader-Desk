import { describe, expect, it } from "vitest";

import {
  calculateEma,
  calculateMacd,
  calculateRsi,
  calculateSma,
  type PricePoint,
} from "../../../src/domain/indicators/technical-indicators";

const prices = (...values: number[]): PricePoint[] =>
  values.map((value, index) => ({ time: `t${index + 1}`, value: String(value) }));

describe("technical indicators", () => {
  it("emits SMA and EMA only after sufficient history", () => {
    expect(calculateSma(prices(1, 2), 3)).toEqual([]);
    expect(calculateSma(prices(1, 2, 3, 4, 5), 3)).toEqual([
      { time: "t3", value: "2" },
      { time: "t4", value: "3" },
      { time: "t5", value: "4" },
    ]);
    expect(calculateEma(prices(1, 2, 3, 4, 5), 3)).toEqual([
      { time: "t3", value: "2" },
      { time: "t4", value: "3" },
      { time: "t5", value: "4" },
    ]);
  });

  it("calculates Wilder RSI without premature output", () => {
    expect(calculateRsi(prices(1, 2, 3), 3)).toEqual([]);
    expect(calculateRsi(prices(1, 2, 3, 4, 5), 3)[0]).toEqual({ time: "t4", value: "100" });
    expect(calculateRsi(prices(5, 5, 5, 5), 3)).toEqual([{ time: "t4", value: "50" }]);
  });

  it("aligns MACD, signal, and histogram after each required lookback", () => {
    const result = calculateMacd(prices(1, 2, 3, 4, 5, 6, 7, 8), {
      fastPeriod: 3,
      signalPeriod: 2,
      slowPeriod: 5,
    });

    expect(result.macd[0]?.time).toBe("t5");
    expect(result.signal[0]?.time).toBe("t6");
    expect(result.histogram[0]?.time).toBe("t6");
    expect(result.signal).toHaveLength(result.histogram.length);
  });

  it("rejects invalid periods and non-decimal observations", () => {
    expect(() => calculateSma(prices(1, 2, 3), 0)).toThrow();
    expect(() => calculateSma([{ time: "t1", value: "NaN" }], 1)).toThrow();
  });
});
