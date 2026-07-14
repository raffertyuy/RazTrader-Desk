import { describe, expect, it } from "vitest";

import { isIanaTimezone, localDateAtMidnightUtc, parseUtcInstant, toUtcInstant } from "@/lib/time";

describe("time primitives", () => {
  it("distinguishes representative valid and invalid IANA timezones", () => {
    expect(isIanaTimezone("Asia/Singapore")).toBe(true);
    expect(isIanaTimezone("Not/A_Zone")).toBe(false);
  });

  it("converts Date, epoch, and offset strings to the same UTC instant", () => {
    const expected = "2026-07-14T01:02:03.456Z";
    const milliseconds = Date.parse(expected);

    expect(toUtcInstant(new Date(milliseconds))).toBe(expected);
    expect(toUtcInstant(milliseconds)).toBe(expected);
    expect(toUtcInstant("2026-07-14T09:02:03.456+08:00")).toBe(expected);
    expect(() => toUtcInstant("not-a-timestamp")).toThrowError(
      new RangeError("Invalid timestamp."),
    );
  });

  it("parses only canonical UTC instants", () => {
    expect(parseUtcInstant("2026-07-14T01:02:03.456Z")).toBe(Date.UTC(2026, 6, 14, 1, 2, 3, 456));
    expect(() => parseUtcInstant("2026-07-14T01:02:03+08:00")).toThrowError(
      new RangeError("Timestamp must be a canonical RFC 3339 UTC instant."),
    );
    expect(() => parseUtcInstant("2026-13-01T00:00:00Z")).toThrowError(
      new RangeError("Invalid timestamp."),
    );
  });

  it("resolves local midnight across UTC and a positive-offset timezone", () => {
    expect(new Date(localDateAtMidnightUtc("2026-01-02", "UTC")).toISOString()).toBe(
      "2026-01-02T00:00:00.000Z",
    );
    expect(new Date(localDateAtMidnightUtc("2026-01-02", "Asia/Singapore")).toISOString()).toBe(
      "2026-01-01T16:00:00.000Z",
    );
  });

  it("rejects ambiguous local dates and invalid timezones", () => {
    for (const [date, timezone] of [
      ["01/02/2026", "UTC"],
      ["2026-01-02", "Not/A_Zone"],
    ]) {
      expect(() => localDateAtMidnightUtc(date!, timezone!)).toThrowError(
        new RangeError("A valid ISO date and IANA timezone are required."),
      );
    }
  });
});
