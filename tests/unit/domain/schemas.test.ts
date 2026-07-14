import { describe, expect, it } from "vitest";

import {
  currencyCodeSchema,
  ianaTimezoneSchema,
  instantSchema,
  portableIdSchema,
} from "../../../src/domain/shared/schemas";

describe("shared schemas", () => {
  it("accepts only lowercase canonical portable UUIDs", () => {
    expect(portableIdSchema.safeParse("018f47a2-9b31-7e4a-8f74-a7d208cb9876").success).toBe(true);
    expect(portableIdSchema.safeParse("018F47A2-9B31-7E4A-8F74-A7D208CB9876").success).toBe(false);
    expect(portableIdSchema.safeParse("not-a-uuid").success).toBe(false);
  });

  it("accepts uppercase three-letter currencies", () => {
    expect(currencyCodeSchema.safeParse("SGD").success).toBe(true);
    expect(currencyCodeSchema.safeParse("usd").success).toBe(false);
    expect(currencyCodeSchema.safeParse("USDT").success).toBe(false);
  });

  it("accepts valid UTC instants and IANA timezones", () => {
    expect(instantSchema.safeParse("2026-07-14T03:04:05.123Z").success).toBe(true);
    expect(instantSchema.safeParse("2026-07-14T11:04:05+08:00").success).toBe(false);
    expect(instantSchema.safeParse("2026-02-30T00:00:00Z").success).toBe(false);
    expect(ianaTimezoneSchema.safeParse("Asia/Singapore").success).toBe(true);
    expect(ianaTimezoneSchema.safeParse("Not/AZone").success).toBe(false);
  });
});
