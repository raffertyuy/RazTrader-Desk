import type { Clock, IdGenerator } from "@/application/ports/system";
import { systemClock, uuidGenerator } from "@/application/ports/system";
import type { CurrentPositionDto } from "@/application/services/portfolio-service";
import type { AssetRecordLike } from "@/application/services/user-domain-dtos";
import {
  nextWriteInstant,
  versionFromInstant,
  versionFromState,
} from "@/application/services/user-domain-dtos";
import { LedgerProjectionError, type LedgerProjection } from "@/domain/accounting/ledger-projector";
import { decimalStringSchema, positiveDecimalStringSchema } from "@/domain/shared/decimal";
import { currencyCodeSchema, instantSchema } from "@/domain/shared/schemas";
import { AppError, issuesFromZod } from "@/lib/api/errors";
import { z } from "zod";

const noteSchema = z.string().max(8_192).nullable();
const tradeInputSchema = z
  .object({
    eventType: z.enum(["BUY", "SELL"]),
    quantity: positiveDecimalStringSchema,
    unitPrice: decimalStringSchema,
    currency: currencyCodeSchema,
    fees: decimalStringSchema,
    effectiveAt: instantSchema,
    noteMarkdown: noteSchema,
  })
  .strict();
const snapshotInputSchema = z
  .object({
    eventType: z.literal("POSITION_SNAPSHOT"),
    quantity: decimalStringSchema,
    averageUnitCost: decimalStringSchema,
    currency: currencyCodeSchema,
    effectiveAt: instantSchema,
    noteMarkdown: noteSchema,
    resetConfirmed: z.boolean(),
  })
  .strict();
export const ledgerMutationInputSchema = z.discriminatedUnion("eventType", [
  tradeInputSchema,
  snapshotInputSchema,
]);
export type LedgerMutationRequest = z.infer<typeof ledgerMutationInputSchema>;

export interface LedgerEventRecord {
  readonly id: string;
  readonly assetId: string;
  readonly eventType: "BUY" | "SELL" | "POSITION_SNAPSHOT";
  readonly eventOrder: number;
  readonly effectiveAt: string;
  readonly quantity: string;
  readonly unitPrice: string;
  readonly currency: string;
  readonly fees: string;
  readonly notesMarkdown?: string | null;
  readonly importBatchId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface LedgerMutationResultRecord {
  readonly event: LedgerEventRecord;
  readonly projection: LedgerProjection;
}

export interface LedgerRepositoryPort {
  getById(id: string): LedgerEventRecord | null;
  listForAsset(assetId: string): readonly LedgerEventRecord[];
  projectForAsset(assetId: string): LedgerProjection;
  create(input: {
    readonly id: string;
    readonly assetId: string;
    readonly eventType: LedgerEventRecord["eventType"];
    readonly effectiveAt: string;
    readonly quantity: string;
    readonly unitPrice: string;
    readonly currency: string;
    readonly fees: string;
    readonly notesMarkdown: string | null;
    readonly source: "MANUAL";
    readonly importBatchId: null;
    readonly createdAt: string;
    readonly updatedAt: string;
    readonly watchlistMembershipId?: string;
    readonly watchlistCreatedAt?: string;
  }): LedgerMutationResultRecord;
  update(
    id: string,
    input: {
      readonly eventType: LedgerEventRecord["eventType"];
      readonly effectiveAt: string;
      readonly quantity: string;
      readonly unitPrice: string;
      readonly currency: string;
      readonly fees: string;
      readonly notesMarkdown: string | null;
      readonly expectedUpdatedAt: string;
      readonly updatedAt: string;
    },
  ): LedgerMutationResultRecord;
  delete(id: string, input: { readonly expectedUpdatedAt: string }): LedgerProjection;
}

export interface LedgerEventDto {
  readonly id: string;
  readonly assetId: string;
  readonly eventType: LedgerEventRecord["eventType"];
  readonly quantity: string;
  readonly unitPrice: string | null;
  readonly averageUnitCost: string | null;
  readonly currency: string;
  readonly fees: string;
  readonly effectiveAt: string;
  readonly stableOrder: number;
  readonly noteMarkdown: string | null;
  readonly classification: "USER_ENTERED";
  readonly importBatchId: string | null;
  readonly realizedResult: string | null;
  readonly audit: LedgerEventAuditDto;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export interface LedgerEventAuditDto {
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

export interface LedgerEventsDto {
  readonly assetId: string;
  readonly events: readonly LedgerEventDto[];
  readonly version: number;
}

export interface LedgerMutationDto {
  readonly event: LedgerEventDto;
  readonly position: CurrentPositionDto;
  readonly watchlistMembershipAdded: boolean;
}

export interface LedgerDeleteDto {
  readonly deletedEventId: string;
  readonly position: CurrentPositionDto | null;
}

export interface IdempotencyPort {
  execute<T>(
    request: {
      readonly scope: string;
      readonly key: string;
      readonly canonicalRequest: string;
      readonly nowMs: number;
      readonly ttlMs?: number;
    },
    operation: () => { readonly statusCode: number; readonly response: T },
  ): { readonly statusCode: number; readonly response: T; readonly replayed: boolean };
}

export interface LedgerServiceDependencies {
  readonly assets: { findById(id: string): AssetRecordLike | null };
  readonly ledger: LedgerRepositoryPort;
  readonly watchlist: { findByAssetId(assetId: string): unknown | null };
  readonly portfolio: {
    getPosition(assetId: string): CurrentPositionDto;
    getPositionOrNull(assetId: string): CurrentPositionDto | null;
  };
  readonly idempotency: IdempotencyPort;
  readonly clock?: Clock;
  readonly ids?: IdGenerator;
}

function mapError(error: unknown): never {
  if (error instanceof AppError) throw error;
  if (error instanceof LedgerProjectionError) {
    throw new AppError({
      code: error.code === "OVERSOLD_POSITION" ? "OVERSOLD_POSITION" : "INVALID_LEDGER_SEQUENCE",
      status: 422,
      message:
        error.code === "OVERSOLD_POSITION"
          ? "The ledger change would sell more units than are available."
          : "The ledger change would create an invalid event sequence.",
      cause: error,
    });
  }
  const code =
    typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
  if (code === "LEDGER_EVENT_NOT_FOUND") {
    throw new AppError({
      code: "NOT_FOUND",
      status: 404,
      message: "Ledger event not found.",
      cause: error,
    });
  }
  if (code === "LEDGER_EVENT_CONFLICT") {
    throw new AppError({
      code: "VERSION_CONFLICT",
      status: 412,
      message: "The ledger event changed after it was loaded.",
      cause: error,
    });
  }
  if (code === "IDEMPOTENCY_KEY_REUSED" || code === "IDEMPOTENCY_REQUEST_IN_PROGRESS") {
    throw new AppError({
      code: "IDEMPOTENCY_CONFLICT",
      status: 409,
      message: "The idempotency key conflicts with an existing request.",
      cause: error,
    });
  }
  if (error instanceof TypeError) {
    throw new AppError({
      code: "INVALID_REQUEST",
      status: 400,
      message: "The ledger request is invalid.",
      cause: error,
    });
  }
  throw error;
}

export class LedgerService {
  private readonly clock: Clock;
  private readonly ids: IdGenerator;

  constructor(private readonly dependencies: LedgerServiceDependencies) {
    this.clock = dependencies.clock ?? systemClock;
    this.ids = dependencies.ids ?? uuidGenerator;
  }

  list(assetId: string): LedgerEventsDto {
    this.requireAsset(assetId);
    const records = this.dependencies.ledger.listForAsset(assetId);
    const projection = this.dependencies.ledger.projectForAsset(assetId);
    return {
      assetId,
      events: records.map((record) => this.toEvent(record, projection)),
      version: versionFromState(records.map((record) => [record.id, record.updatedAt])),
    };
  }

  readEvent(eventId: string): {
    readonly event: LedgerEventDto;
    readonly updatedAt: string;
    readonly list: LedgerEventsDto;
  } {
    const record = this.dependencies.ledger.getById(eventId);
    if (record === null) {
      throw new AppError({ code: "NOT_FOUND", status: 404, message: "Ledger event not found." });
    }
    const list = this.list(record.assetId);
    return {
      event: list.events.find((event) => event.id === eventId)!,
      updatedAt: record.updatedAt,
      list,
    };
  }

  create(
    assetId: string,
    input: unknown,
    idempotencyKey: string,
  ): {
    readonly statusCode: number;
    readonly response: LedgerMutationDto;
    readonly replayed: boolean;
  } {
    const parsed = this.parse(input);
    try {
      return this.dependencies.idempotency.execute(
        {
          scope: "ledger:create",
          key: idempotencyKey,
          canonicalRequest: JSON.stringify({ assetId, input: parsed }),
          nowMs: this.clock.nowMs(),
        },
        () => {
          this.requireAsset(assetId);
          const history = this.dependencies.ledger.listForAsset(assetId);
          this.assertReset(parsed, history.length);
          const membershipAdded = this.dependencies.watchlist.findByAssetId(assetId) === null;
          const now = this.clock.now().toISOString();
          const result = this.dependencies.ledger.create({
            id: this.ids.next(),
            assetId,
            eventType: parsed.eventType,
            effectiveAt: parsed.effectiveAt,
            quantity: parsed.quantity,
            unitPrice:
              parsed.eventType === "POSITION_SNAPSHOT" ? parsed.averageUnitCost : parsed.unitPrice,
            currency: parsed.currency,
            fees: parsed.eventType === "POSITION_SNAPSHOT" ? "0" : parsed.fees,
            notesMarkdown: parsed.noteMarkdown,
            source: "MANUAL",
            importBatchId: null,
            createdAt: now,
            updatedAt: now,
            watchlistMembershipId: this.ids.next(),
            watchlistCreatedAt: now,
          });
          return {
            statusCode: 201,
            response: {
              event: this.toEvent(result.event, result.projection),
              position: this.dependencies.portfolio.getPosition(assetId),
              watchlistMembershipAdded: membershipAdded,
            },
          };
        },
      );
    } catch (error) {
      mapError(error);
    }
  }

  update(eventId: string, input: unknown): LedgerMutationDto {
    const parsed = this.parse(input);
    const current = this.dependencies.ledger.getById(eventId);
    if (current === null) {
      throw new AppError({ code: "NOT_FOUND", status: 404, message: "Ledger event not found." });
    }
    this.assertReset(parsed, this.dependencies.ledger.listForAsset(current.assetId).length - 1);
    try {
      const result = this.dependencies.ledger.update(eventId, {
        eventType: parsed.eventType,
        effectiveAt: parsed.effectiveAt,
        quantity: parsed.quantity,
        unitPrice:
          parsed.eventType === "POSITION_SNAPSHOT" ? parsed.averageUnitCost : parsed.unitPrice,
        currency: parsed.currency,
        fees: parsed.eventType === "POSITION_SNAPSHOT" ? "0" : parsed.fees,
        notesMarkdown: parsed.noteMarkdown,
        expectedUpdatedAt: current.updatedAt,
        updatedAt: nextWriteInstant(this.clock.now(), current.updatedAt),
      });
      return {
        event: this.toEvent(result.event, result.projection),
        position: this.dependencies.portfolio.getPosition(current.assetId),
        watchlistMembershipAdded: false,
      };
    } catch (error) {
      mapError(error);
    }
  }

  delete(eventId: string): LedgerDeleteDto {
    const current = this.dependencies.ledger.getById(eventId);
    if (current === null) {
      throw new AppError({ code: "NOT_FOUND", status: 404, message: "Ledger event not found." });
    }
    try {
      this.dependencies.ledger.delete(eventId, { expectedUpdatedAt: current.updatedAt });
      return {
        deletedEventId: eventId,
        position: this.dependencies.portfolio.getPositionOrNull(current.assetId),
      };
    } catch (error) {
      mapError(error);
    }
  }

  private parse(input: unknown): LedgerMutationRequest {
    const result = ledgerMutationInputSchema.safeParse(input);
    if (!result.success) {
      throw new AppError({
        code: "INVALID_REQUEST",
        status: 400,
        message: "The ledger request failed validation.",
        issues: issuesFromZod(result.error),
      });
    }
    return result.data;
  }

  private requireAsset(assetId: string): void {
    if (this.dependencies.assets.findById(assetId) === null) {
      throw new AppError({ code: "NOT_FOUND", status: 404, message: "Asset not found." });
    }
  }

  private assertReset(input: LedgerMutationRequest, otherHistoryCount: number): void {
    if (input.eventType === "POSITION_SNAPSHOT" && otherHistoryCount > 0 && !input.resetConfirmed) {
      throw new AppError({
        code: "RESET_CONFIRMATION_REQUIRED",
        status: 409,
        message: "A new snapshot over existing history requires explicit reset confirmation.",
      });
    }
  }

  private toEvent(record: LedgerEventRecord, projection: LedgerProjection): LedgerEventDto {
    const audit = projection.audit.find((entry) => entry.eventId === record.id);
    if (audit === undefined) {
      throw new Error("Ledger projection did not contain an audit entry for a persisted event.");
    }
    return {
      id: record.id,
      assetId: record.assetId,
      eventType: record.eventType,
      quantity: record.quantity,
      unitPrice: record.eventType === "POSITION_SNAPSHOT" ? null : record.unitPrice,
      averageUnitCost: record.eventType === "POSITION_SNAPSHOT" ? record.unitPrice : null,
      currency: record.currency,
      fees: record.fees,
      effectiveAt: record.effectiveAt,
      stableOrder: record.eventOrder,
      noteMarkdown: record.notesMarkdown ?? null,
      classification: "USER_ENTERED",
      importBatchId: record.importBatchId,
      realizedResult: record.eventType === "SELL" ? audit.realizedChange : null,
      audit: {
        quantityBefore: audit.quantityBefore,
        quantityChange: audit.quantityChange,
        quantityAfter: audit.quantityAfter,
        costBasisBefore: audit.costBasisBefore,
        costBasisChange: audit.costBasisChange,
        costBasisAfter: audit.costBasisAfter,
        averageCostBefore: audit.averageCostBefore,
        averageCostAfter: audit.averageCostAfter,
        netProceeds: audit.netProceeds,
        soldCostBasis: audit.soldCostBasis,
        realizedChange: audit.realizedChange,
        realizedAfter: audit.realizedAfter,
      },
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      version: versionFromInstant(record.updatedAt),
    };
  }
}

let defaultLedgerService: LedgerService | null = null;

export function setDefaultLedgerService(service: LedgerService): void {
  defaultLedgerService = service;
}

export function getDefaultLedgerService(): LedgerService {
  if (defaultLedgerService === null) {
    throw new AppError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      message: "Ledger service is unavailable.",
    });
  }
  return defaultLedgerService;
}
