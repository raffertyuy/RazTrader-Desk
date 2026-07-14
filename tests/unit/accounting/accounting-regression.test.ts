import { describe, expect, it } from "vitest";

import {
  calculateUnrealizedResult,
  projectLedger,
  type LedgerEvent,
} from "../../../src/domain/accounting/ledger-projector";
import { decimal } from "../../../src/domain/shared/decimal";

const at = (day: number) => `2026-01-${String(day).padStart(2, "0")}T00:00:00.000Z`;

function event(
  id: string,
  eventOrder: number,
  effectiveDay: number,
  eventType: LedgerEvent["eventType"],
  quantity: string,
  unitPrice: string,
): LedgerEvent {
  return {
    assetId: "018f47a2-9b31-7e4a-8f74-a7d208cb9876",
    currency: "USD",
    effectiveAt: at(effectiveDay),
    eventOrder,
    eventType,
    fees: "0",
    id,
    quantity,
    unitPrice,
  };
}

describe("required accounting regression", () => {
  it("preserves weighted-average basis and realized result across a reset", () => {
    const beforeReset = projectLedger([
      event("snapshot", 1, 1, "POSITION_SNAPSHOT", "100", "10.00"),
      event("buy-1", 2, 2, "BUY", "50", "14.00"),
      event("sell-1", 3, 3, "SELL", "30", "15.00"),
    ]);

    expect(beforeReset.quantity).toBe("120");
    expect(beforeReset.totalCostBasis).toBe("1360");
    expect(decimal(beforeReset.averageCost).equals(decimal("1360").dividedBy("120"))).toBe(true);
    expect(beforeReset.realizedProfitLoss).toBe("110");

    const final = projectLedger([
      ...beforeReset.orderedEvents,
      event("snapshot-reset", 4, 4, "POSITION_SNAPSHOT", "80", "12.50"),
      event("buy-2", 5, 5, "BUY", "20", "10.00"),
    ]);

    expect(final.quantity).toBe("100");
    expect(final.totalCostBasis).toBe("1200");
    expect(final.averageCost).toBe("12");
    expect(final.realizedProfitLoss).toBe("110");
    expect(calculateUnrealizedResult(final, "13.00")).toEqual({
      currentPrice: "13",
      marketValue: "1300",
      percentage: "8.3333333333333333333333333333333333333333333333333",
      unrealizedProfitLoss: "100",
    });
  });
});
