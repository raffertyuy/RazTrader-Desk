import { describe, expect, it } from "vitest";

import {
  LedgerValidationError,
  trialProjection,
  validateLedgerEvent,
  type LedgerEvent,
} from "../../../src/domain/accounting/ledger-validation";

const validEvent: LedgerEvent = {
  assetId: "asset",
  currency: "USD",
  effectiveAt: "2026-01-01T00:00:00.000Z",
  eventOrder: 1,
  eventType: "BUY",
  fees: "0",
  id: "event",
  quantity: "1",
  source: "MANUAL",
  unitPrice: "10",
};

function expectCode(overrides: Record<string, unknown>, code: string): void {
  expect(() => validateLedgerEvent({ ...validEvent, ...overrides } as LedgerEvent)).toThrowError(
    expect.objectContaining({ code }),
  );
}

describe("ledger event validation", () => {
  it("normalizes canonical numeric values and bounded metadata", () => {
    expect(
      validateLedgerEvent({
        ...validEvent,
        assetId: " asset ",
        fees: "0.00",
        id: " event ",
        notesMarkdown: "Rationale",
        quantity: "1.00",
        source: "CSV_IMPORT",
        unitPrice: "10.00",
      }),
    ).toMatchObject({ assetId: "asset", fees: "0", id: "event", quantity: "1", unitPrice: "10" });
  });

  it("rejects malformed identity, type, order, time, and currency fields", () => {
    expectCode({ id: "" }, "INVALID_EVENT_ID");
    expectCode({ id: undefined }, "INVALID_EVENT_ID");
    expectCode({ assetId: "" }, "INVALID_ASSET_ID");
    expectCode({ assetId: undefined }, "INVALID_ASSET_ID");
    expectCode({ eventType: "DIVIDEND" }, "INVALID_EVENT_TYPE");
    expectCode({ eventOrder: 0 }, "INVALID_EVENT_ORDER");
    expectCode({ eventOrder: 1.5 }, "INVALID_EVENT_ORDER");
    expectCode({ effectiveAt: "2026-01-01" }, "INVALID_EFFECTIVE_AT");
    expectCode({ currency: "usd" }, "INVALID_CURRENCY");
  });

  it("enforces event-specific decimal, fee, and reset rules", () => {
    expectCode({ quantity: "0" }, "INVALID_QUANTITY");
    expectCode({ quantity: "-1" }, "INVALID_QUANTITY");
    expectCode({ unitPrice: "NaN" }, "INVALID_UNIT_PRICE");
    expectCode({ fees: "-1" }, "INVALID_FEES");
    expectCode({ eventType: "POSITION_SNAPSHOT", fees: "1" }, "INVALID_SNAPSHOT_FEES");
    expectCode(
      { eventType: "POSITION_SNAPSHOT", quantity: "0", unitPrice: "1" },
      "INVALID_ZERO_SNAPSHOT",
    );
    expect(
      validateLedgerEvent({
        ...validEvent,
        eventType: "POSITION_SNAPSHOT",
        quantity: "0",
        unitPrice: "0",
      }),
    ).toMatchObject({ quantity: "0", unitPrice: "0" });
  });

  it("enforces bounded notes and supported provenance", () => {
    expectCode({ notesMarkdown: "a".repeat(8193) }, "INVALID_NOTES");
    expectCode({ notesMarkdown: 1 }, "INVALID_NOTES");
    expectCode({ source: "BROKER" }, "INVALID_SOURCE");
    expect(
      validateLedgerEvent({ ...validEvent, notesMarkdown: null, source: undefined }),
    ).toBeDefined();
    expect(validateLedgerEvent({ ...validEvent, source: "BACKUP_RESTORE" })).toBeDefined();
  });

  it("returns safe trial outcomes and rethrows unknown failures", () => {
    expect(trialProjection(() => 42)).toEqual({ projection: 42, success: true });
    expect(
      trialProjection(() => {
        throw new LedgerValidationError("INVALID_FEES", "bad fee", "event");
      }),
    ).toEqual({
      error: { code: "INVALID_FEES", eventId: "event", message: "bad fee" },
      success: false,
    });

    expect(
      trialProjection(() => {
        throw Object.assign(new Error("oversold"), {
          code: "OVERSOLD_POSITION",
          eventId: "sell",
        });
      }),
    ).toEqual({
      error: { code: "OVERSOLD_POSITION", eventId: "sell", message: "oversold" },
      success: false,
    });
    expect(
      trialProjection(() => {
        throw Object.assign(new Error("conflict"), { code: "CONFLICT" });
      }),
    ).toEqual({
      error: { code: "CONFLICT", eventId: undefined, message: "conflict" },
      success: false,
    });

    const unknown = new Error("unknown");
    expect(() =>
      trialProjection(() => {
        throw unknown;
      }),
    ).toThrow(unknown);
  });
});
