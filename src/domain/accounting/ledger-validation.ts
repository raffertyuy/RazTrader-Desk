import {
  decimalStringSchema,
  positiveDecimalStringSchema,
  toDecimalString,
} from "../shared/decimal";
import { currencyCodeSchema, instantSchema } from "../shared/schemas";

export type LedgerEventType = "BUY" | "SELL" | "POSITION_SNAPSHOT";
export type LedgerSource = "MANUAL" | "CSV_IMPORT" | "BACKUP_RESTORE";

export interface LedgerEvent {
  readonly id: string;
  readonly assetId: string;
  readonly eventType: LedgerEventType;
  readonly eventOrder: number;
  readonly effectiveAt: string;
  readonly quantity: string;
  readonly unitPrice: string;
  readonly currency: string;
  readonly fees: string;
  readonly notesMarkdown?: string | null;
  readonly source?: LedgerSource;
  readonly importBatchId?: string | null;
}

export type LedgerValidationErrorCode =
  | "INVALID_EVENT_ID"
  | "INVALID_ASSET_ID"
  | "INVALID_EVENT_TYPE"
  | "INVALID_EVENT_ORDER"
  | "INVALID_EFFECTIVE_AT"
  | "INVALID_QUANTITY"
  | "INVALID_UNIT_PRICE"
  | "INVALID_CURRENCY"
  | "INVALID_FEES"
  | "INVALID_SNAPSHOT_FEES"
  | "INVALID_ZERO_SNAPSHOT"
  | "INVALID_NOTES"
  | "INVALID_SOURCE";

export class LedgerValidationError extends Error {
  public constructor(
    public readonly code: LedgerValidationErrorCode,
    message: string,
    public readonly eventId?: string,
  ) {
    super(message);
    this.name = "LedgerValidationError";
  }
}

const EVENT_TYPES = new Set<LedgerEventType>(["BUY", "SELL", "POSITION_SNAPSHOT"]);
const EVENT_SOURCES = new Set<LedgerSource>(["MANUAL", "CSV_IMPORT", "BACKUP_RESTORE"]);

function requireDecimal(
  value: string,
  field: "quantity" | "unitPrice" | "fees",
  eventId: string,
  positive = false,
): string {
  const schema = positive ? positiveDecimalStringSchema : decimalStringSchema;
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const code =
      field === "quantity"
        ? "INVALID_QUANTITY"
        : field === "unitPrice"
          ? "INVALID_UNIT_PRICE"
          : "INVALID_FEES";
    throw new LedgerValidationError(code, `Invalid ledger ${field}`, eventId);
  }
  return toDecimalString(parsed.data);
}

/** Validate one event's intrinsic invariants without consulting ledger history. */
export function validateLedgerEvent(event: LedgerEvent): LedgerEvent {
  if (typeof event.id !== "string" || event.id.trim().length === 0) {
    throw new LedgerValidationError("INVALID_EVENT_ID", "A ledger event ID is required");
  }
  if (typeof event.assetId !== "string" || event.assetId.trim().length === 0) {
    throw new LedgerValidationError("INVALID_ASSET_ID", "A ledger asset ID is required", event.id);
  }
  if (!EVENT_TYPES.has(event.eventType)) {
    throw new LedgerValidationError(
      "INVALID_EVENT_TYPE",
      "Unsupported ledger event type",
      event.id,
    );
  }
  if (!Number.isSafeInteger(event.eventOrder) || event.eventOrder <= 0) {
    throw new LedgerValidationError(
      "INVALID_EVENT_ORDER",
      "Ledger event order must be a positive safe integer",
      event.id,
    );
  }
  if (!instantSchema.safeParse(event.effectiveAt).success) {
    throw new LedgerValidationError(
      "INVALID_EFFECTIVE_AT",
      "Ledger effective time must be a valid UTC instant",
      event.id,
    );
  }
  if (!currencyCodeSchema.safeParse(event.currency).success) {
    throw new LedgerValidationError(
      "INVALID_CURRENCY",
      "Ledger currency must be an uppercase three-letter code",
      event.id,
    );
  }

  const quantity = requireDecimal(
    event.quantity,
    "quantity",
    event.id,
    event.eventType !== "POSITION_SNAPSHOT",
  );
  const unitPrice = requireDecimal(event.unitPrice, "unitPrice", event.id);
  const fees = requireDecimal(event.fees, "fees", event.id);

  if (event.eventType === "POSITION_SNAPSHOT" && fees !== "0") {
    throw new LedgerValidationError(
      "INVALID_SNAPSHOT_FEES",
      "Position snapshots cannot include fees",
      event.id,
    );
  }
  if (event.eventType === "POSITION_SNAPSHOT" && quantity === "0" && unitPrice !== "0") {
    throw new LedgerValidationError(
      "INVALID_ZERO_SNAPSHOT",
      "A zero-quantity snapshot must use a zero average cost",
      event.id,
    );
  }
  if (event.notesMarkdown !== undefined && event.notesMarkdown !== null) {
    if (
      typeof event.notesMarkdown !== "string" ||
      new TextEncoder().encode(event.notesMarkdown).byteLength > 8192
    ) {
      throw new LedgerValidationError(
        "INVALID_NOTES",
        "Ledger notes exceed the 8 KiB limit",
        event.id,
      );
    }
  }
  if (event.source !== undefined && !EVENT_SOURCES.has(event.source)) {
    throw new LedgerValidationError("INVALID_SOURCE", "Unsupported ledger source", event.id);
  }

  return {
    ...event,
    assetId: event.assetId.trim(),
    fees,
    id: event.id.trim(),
    quantity,
    unitPrice,
  };
}

export type TrialProjectionResult<T> =
  | { readonly success: true; readonly projection: T }
  | {
      readonly success: false;
      readonly error: {
        readonly code: string;
        readonly eventId?: string;
        readonly message: string;
      };
    };

/**
 * Small boundary helper for mutation services: perform a full trial projection
 * and return a safe outcome without exposing a stack trace.
 */
export function trialProjection<T>(project: () => T): TrialProjectionResult<T> {
  try {
    return { projection: project(), success: true };
  } catch (error) {
    if (error instanceof LedgerValidationError) {
      return {
        error: { code: error.code, eventId: error.eventId, message: error.message },
        success: false,
      };
    }
    if (
      error instanceof Error &&
      "code" in error &&
      typeof (error as { code?: unknown }).code === "string"
    ) {
      const eventId =
        "eventId" in error && typeof (error as { eventId?: unknown }).eventId === "string"
          ? (error as { eventId: string }).eventId
          : undefined;
      return {
        error: { code: (error as { code: string }).code, eventId, message: error.message },
        success: false,
      };
    }
    throw error;
  }
}
