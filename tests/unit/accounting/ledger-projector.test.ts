import { describe, expect, it } from "vitest";

import {
  calculateUnrealizedResult,
  LedgerProjectionError,
  projectLedger,
  type LedgerEvent,
} from "../../../src/domain/accounting/ledger-projector";

const base: Pick<LedgerEvent, "assetId" | "currency"> = {
  assetId: "018f47a2-9b31-7e4a-8f74-a7d208cb9876",
  currency: "USD",
};

function ledgerEvent(
  overrides: Partial<LedgerEvent> & Pick<LedgerEvent, "id" | "eventType">,
): LedgerEvent {
  return {
    ...base,
    effectiveAt: "2026-01-01T00:00:00.000Z",
    eventOrder: 1,
    fees: "0",
    quantity: "10",
    unitPrice: "10",
    ...overrides,
  };
}

describe("ledger projector", () => {
  it("represents an empty ledger without inventing position truth", () => {
    const result = projectLedger([]);

    expect(result).toMatchObject({
      assetId: null,
      averageCost: "0",
      currency: null,
      lastEffectiveAt: null,
      quantity: "0",
      realizedProfitLoss: "0",
      totalCostBasis: "0",
    });
    expect(calculateUnrealizedResult(result, "1")).toEqual({
      currentPrice: "1",
      marketValue: "0",
      percentage: null,
      unrealizedProfitLoss: "0",
    });
  });

  it("includes buy fees in basis and sell fees in net realized proceeds", () => {
    const result = projectLedger([
      ledgerEvent({ id: "s", eventOrder: 1, eventType: "POSITION_SNAPSHOT" }),
      ledgerEvent({ id: "b", eventOrder: 2, eventType: "BUY", unitPrice: "20", fees: "2" }),
      ledgerEvent({
        id: "x",
        eventOrder: 3,
        eventType: "SELL",
        quantity: "5",
        unitPrice: "18",
        fees: "1",
      }),
    ]);

    expect(result).toMatchObject({
      averageCost: "15.1",
      quantity: "15",
      realizedProfitLoss: "13.5",
      totalCostBasis: "226.5",
    });
  });

  it("sorts identical timestamps by stable event order", () => {
    const result = projectLedger([
      ledgerEvent({ id: "buy", eventOrder: 2, eventType: "BUY", quantity: "5", unitPrice: "20" }),
      ledgerEvent({ id: "snapshot", eventOrder: 1, eventType: "POSITION_SNAPSHOT" }),
    ]);

    expect(result.orderedEvents.map(({ id }) => id)).toEqual(["snapshot", "buy"]);
    expect(result.quantity).toBe("15");
    expect(result.totalCostBasis).toBe("200");
  });

  it("rejects oversells and invalid downstream backdated sequences", () => {
    expect(() =>
      projectLedger([
        ledgerEvent({
          id: "snapshot",
          eventOrder: 1,
          eventType: "POSITION_SNAPSHOT",
          quantity: "5",
        }),
        ledgerEvent({
          id: "sell",
          eventOrder: 2,
          eventType: "SELL",
          quantity: "6",
          effectiveAt: "2026-01-02T00:00:00.000Z",
        }),
      ]),
    ).toThrowError(expect.objectContaining({ code: "OVERSOLD_POSITION" }));
  });

  it("allows a zero reset and retains realized results from earlier sales", () => {
    const result = projectLedger([
      ledgerEvent({ id: "snapshot", eventOrder: 1, eventType: "POSITION_SNAPSHOT" }),
      ledgerEvent({ id: "sell", eventOrder: 2, eventType: "SELL", quantity: "5", unitPrice: "12" }),
      ledgerEvent({
        id: "reset",
        eventOrder: 3,
        eventType: "POSITION_SNAPSHOT",
        quantity: "0",
        unitPrice: "0",
      }),
    ]);

    expect(result).toMatchObject({
      averageCost: "0",
      quantity: "0",
      realizedProfitLoss: "10",
      totalCostBasis: "0",
    });
  });

  it("normalizes basis after a complete sale and records its audit calculation", () => {
    const result = projectLedger([
      ledgerEvent({ id: "snapshot", eventOrder: 1, eventType: "POSITION_SNAPSHOT" }),
      ledgerEvent({ id: "sell", eventOrder: 2, eventType: "SELL", unitPrice: "12" }),
    ]);

    expect(result).toMatchObject({ averageCost: "0", quantity: "0", totalCostBasis: "0" });
    expect(result.audit[1]).toMatchObject({
      netProceeds: "120",
      realizedChange: "20",
      soldCostBasis: "100",
    });
  });

  it("uses stable safe errors for duplicate order and currency violations", () => {
    const duplicateOrder = [
      ledgerEvent({ id: "a", eventOrder: 1, eventType: "POSITION_SNAPSHOT" }),
      ledgerEvent({ id: "b", eventOrder: 1, eventType: "BUY" }),
    ];
    expect(() => projectLedger(duplicateOrder)).toThrow(LedgerProjectionError);
    expect(() =>
      projectLedger([
        ledgerEvent({ id: "a", eventOrder: 1, eventType: "POSITION_SNAPSHOT" }),
        ledgerEvent({ id: "b", eventOrder: 2, eventType: "BUY", currency: "SGD" }),
      ]),
    ).toThrowError(expect.objectContaining({ code: "CURRENCY_MISMATCH" }));
  });

  it("rejects duplicate IDs, mixed assets, and malformed intrinsic values", () => {
    expect(() =>
      projectLedger([
        ledgerEvent({ id: "same", eventOrder: 1, eventType: "POSITION_SNAPSHOT" }),
        ledgerEvent({ id: "same", eventOrder: 2, eventType: "BUY" }),
      ]),
    ).toThrowError(expect.objectContaining({ code: "DUPLICATE_EVENT_ID" }));
    expect(() =>
      projectLedger([
        ledgerEvent({ id: "a", eventOrder: 1, eventType: "POSITION_SNAPSHOT" }),
        ledgerEvent({ assetId: "other", id: "b", eventOrder: 2, eventType: "BUY" }),
      ]),
    ).toThrowError(expect.objectContaining({ code: "ASSET_MISMATCH" }));
    expect(() =>
      projectLedger([ledgerEvent({ id: "bad", eventType: "BUY", quantity: "0" })]),
    ).toThrowError(expect.objectContaining({ code: "INVALID_QUANTITY" }));
  });
});
