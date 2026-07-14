import { decimal, toDecimalString, type DecimalValue } from "../shared/decimal";
import {
  LedgerValidationError,
  validateLedgerEvent,
  type LedgerEvent,
  type LedgerValidationErrorCode,
} from "./ledger-validation";

export type { LedgerEvent, LedgerEventType, LedgerSource } from "./ledger-validation";

export type LedgerProjectionErrorCode =
  | LedgerValidationErrorCode
  | "DUPLICATE_EVENT_ID"
  | "DUPLICATE_EVENT_ORDER"
  | "ASSET_MISMATCH"
  | "CURRENCY_MISMATCH"
  | "OVERSOLD_POSITION";

export class LedgerProjectionError extends Error {
  public constructor(
    public readonly code: LedgerProjectionErrorCode,
    message: string,
    public readonly eventId?: string,
  ) {
    super(message);
    this.name = "LedgerProjectionError";
  }
}

export interface LedgerProjectionState {
  readonly quantity: string;
  readonly totalCostBasis: string;
  readonly averageCost: string;
  readonly realizedProfitLoss: string;
}

export interface LedgerAuditEntry {
  readonly eventId: string;
  readonly eventType: LedgerEvent["eventType"];
  readonly effectiveAt: string;
  readonly eventOrder: number;
  readonly quantityBefore: string;
  readonly quantityChange: string;
  readonly quantityAfter: string;
  readonly costBasisBefore: string;
  readonly costBasisChange: string;
  readonly costBasisAfter: string;
  readonly averageCostBefore: string;
  readonly averageCostAfter: string;
  readonly netProceeds: string | null;
  readonly soldCostBasis: string | null;
  readonly realizedChange: string;
  readonly realizedAfter: string;
}

export interface LedgerProjection extends LedgerProjectionState {
  readonly assetId: string | null;
  readonly currency: string | null;
  readonly lastEffectiveAt: string | null;
  readonly lastSnapshotEventId: string | null;
  readonly orderedEvents: readonly LedgerEvent[];
  readonly audit: readonly LedgerAuditEntry[];
}

function averageCost(quantity: DecimalValue, basis: DecimalValue): DecimalValue {
  return quantity.isZero() ? decimal(0) : basis.dividedBy(quantity);
}

function signed(value: DecimalValue): string {
  return toDecimalString(value);
}

function normalizeEvents(events: readonly LedgerEvent[]): LedgerEvent[] {
  try {
    return events.map(validateLedgerEvent);
  } catch (error) {
    if (error instanceof LedgerValidationError) {
      throw new LedgerProjectionError(error.code, error.message, error.eventId);
    }
    throw error;
  }
}

export function projectLedger(events: readonly LedgerEvent[]): LedgerProjection {
  const normalizedEvents = normalizeEvents(events);
  const ids = new Set<string>();
  const orders = new Set<number>();
  const first = normalizedEvents[0];

  for (const event of normalizedEvents) {
    if (ids.has(event.id)) {
      throw new LedgerProjectionError(
        "DUPLICATE_EVENT_ID",
        "Ledger event IDs must be unique",
        event.id,
      );
    }
    ids.add(event.id);

    if (orders.has(event.eventOrder)) {
      throw new LedgerProjectionError(
        "DUPLICATE_EVENT_ORDER",
        "Ledger event order must be unique per asset",
        event.id,
      );
    }
    orders.add(event.eventOrder);

    if (first && event.assetId !== first.assetId) {
      throw new LedgerProjectionError(
        "ASSET_MISMATCH",
        "A projection can contain only one asset",
        event.id,
      );
    }
    if (first && event.currency !== first.currency) {
      throw new LedgerProjectionError(
        "CURRENCY_MISMATCH",
        "All ledger events must use the asset's native currency",
        event.id,
      );
    }
  }

  const orderedEvents = [...normalizedEvents].sort((left, right) => {
    const effectiveDifference = Date.parse(left.effectiveAt) - Date.parse(right.effectiveAt);
    return effectiveDifference !== 0 ? effectiveDifference : left.eventOrder - right.eventOrder;
  });

  let quantity = decimal(0);
  let totalCostBasis = decimal(0);
  let realizedProfitLoss = decimal(0);
  let lastSnapshotEventId: string | null = null;
  const audit: LedgerAuditEntry[] = [];

  for (const event of orderedEvents) {
    const quantityBefore = quantity;
    const basisBefore = totalCostBasis;
    const averageBefore = averageCost(quantityBefore, basisBefore);
    const eventQuantity = decimal(event.quantity);
    const eventPrice = decimal(event.unitPrice);
    const eventFees = decimal(event.fees);
    let quantityChange = decimal(0);
    let basisChange = decimal(0);
    let realizedChange = decimal(0);
    let netProceeds: DecimalValue | null = null;
    let soldCostBasis: DecimalValue | null = null;

    switch (event.eventType) {
      case "POSITION_SNAPSHOT": {
        quantity = eventQuantity;
        totalCostBasis = quantity.times(eventPrice);
        quantityChange = quantity.minus(quantityBefore);
        basisChange = totalCostBasis.minus(basisBefore);
        lastSnapshotEventId = event.id;
        break;
      }
      case "BUY": {
        const acquiredBasis = eventQuantity.times(eventPrice).plus(eventFees);
        quantity = quantity.plus(eventQuantity);
        totalCostBasis = totalCostBasis.plus(acquiredBasis);
        quantityChange = eventQuantity;
        basisChange = acquiredBasis;
        break;
      }
      case "SELL": {
        if (eventQuantity.greaterThan(quantity)) {
          throw new LedgerProjectionError(
            "OVERSOLD_POSITION",
            "A sell cannot exceed the available position",
            event.id,
          );
        }

        soldCostBasis = eventQuantity.equals(quantity)
          ? totalCostBasis
          : totalCostBasis.times(eventQuantity).dividedBy(quantity);
        netProceeds = eventQuantity.times(eventPrice).minus(eventFees);
        realizedChange = netProceeds.minus(soldCostBasis);
        quantity = quantity.minus(eventQuantity);
        totalCostBasis = quantity.isZero() ? decimal(0) : totalCostBasis.minus(soldCostBasis);
        realizedProfitLoss = realizedProfitLoss.plus(realizedChange);
        quantityChange = eventQuantity.negated();
        basisChange = soldCostBasis.negated();
        break;
      }
    }

    audit.push({
      averageCostAfter: signed(averageCost(quantity, totalCostBasis)),
      averageCostBefore: signed(averageBefore),
      costBasisAfter: signed(totalCostBasis),
      costBasisBefore: signed(basisBefore),
      costBasisChange: signed(basisChange),
      effectiveAt: event.effectiveAt,
      eventId: event.id,
      eventOrder: event.eventOrder,
      eventType: event.eventType,
      netProceeds: netProceeds === null ? null : signed(netProceeds),
      quantityAfter: signed(quantity),
      quantityBefore: signed(quantityBefore),
      quantityChange: signed(quantityChange),
      realizedAfter: signed(realizedProfitLoss),
      realizedChange: signed(realizedChange),
      soldCostBasis: soldCostBasis === null ? null : signed(soldCostBasis),
    });
  }

  return {
    assetId: first?.assetId ?? null,
    audit,
    averageCost: signed(averageCost(quantity, totalCostBasis)),
    currency: first?.currency ?? null,
    lastEffectiveAt: orderedEvents.at(-1)?.effectiveAt ?? null,
    lastSnapshotEventId,
    orderedEvents,
    quantity: signed(quantity),
    realizedProfitLoss: signed(realizedProfitLoss),
    totalCostBasis: signed(totalCostBasis),
  };
}

export interface UnrealizedResult {
  readonly currentPrice: string;
  readonly marketValue: string;
  readonly percentage: string | null;
  readonly unrealizedProfitLoss: string;
}

export function calculateUnrealizedResult(
  projection: LedgerProjectionState,
  currentPrice: string,
): UnrealizedResult {
  const normalizedPrice = validateLedgerEvent({
    assetId: "price-validation",
    currency: "USD",
    effectiveAt: "1970-01-01T00:00:00.000Z",
    eventOrder: 1,
    eventType: "POSITION_SNAPSHOT",
    fees: "0",
    id: "price-validation",
    quantity: "1",
    unitPrice: currentPrice,
  }).unitPrice;
  const quantity = decimal(projection.quantity);
  const basis = decimal(projection.totalCostBasis);
  const price = decimal(normalizedPrice);
  const marketValue = quantity.times(price);
  const unrealizedProfitLoss = marketValue.minus(basis);
  const percentage = basis.isZero()
    ? null
    : signed(unrealizedProfitLoss.dividedBy(basis).times(100));

  return {
    currentPrice: signed(price),
    marketValue: signed(marketValue),
    percentage,
    unrealizedProfitLoss: signed(unrealizedProfitLoss),
  };
}
