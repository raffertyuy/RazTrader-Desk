import { randomUUID } from "node:crypto";

import type {
  LedgerMutationInput,
  LedgerRepositoryPort,
  StoredLedgerEvent,
} from "../../application/ports/repositories";
import {
  projectLedger,
  type LedgerEvent,
  type LedgerEventType,
  type LedgerProjection,
  type LedgerSource,
} from "../../domain/accounting/ledger-projector";
import type { DatabaseClient } from "../db/client";
import { DatabaseRepository } from "./database-repository";
import { WatchlistRepository } from "./watchlist-repository";

interface LedgerDatabaseRow {
  readonly id: string;
  readonly asset_id: string;
  readonly event_type: LedgerEventType;
  readonly event_order: number;
  readonly effective_at_ms: number;
  readonly quantity_text: string;
  readonly unit_price_text: string;
  readonly currency: string;
  readonly fees_text: string;
  readonly notes_markdown: string | null;
  readonly source: LedgerSource;
  readonly import_batch_id: string | null;
  readonly created_at_ms: number;
  readonly updated_at_ms: number;
}

export interface LedgerEventRecord extends LedgerEvent {
  readonly source: LedgerSource;
  readonly importBatchId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateLedgerEventInput {
  readonly id: string;
  readonly assetId: string;
  readonly eventType: LedgerEventType;
  readonly effectiveAt: string;
  readonly quantity: string;
  readonly unitPrice: string;
  readonly currency: string;
  readonly fees: string;
  readonly notesMarkdown: string | null;
  readonly source: LedgerSource;
  readonly importBatchId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly watchlistMembershipId?: string;
  readonly watchlistCreatedAt?: string;
}

export interface UpdateLedgerEventInput {
  readonly eventType: LedgerEventType;
  readonly effectiveAt: string;
  readonly quantity: string;
  readonly unitPrice: string;
  readonly currency: string;
  readonly fees: string;
  readonly notesMarkdown: string | null;
  readonly expectedUpdatedAt: string;
  readonly updatedAt: string;
}

export interface DeleteLedgerEventInput {
  readonly expectedUpdatedAt: string;
}

export interface LedgerMutationResult {
  readonly event: LedgerEventRecord;
  readonly projection: LedgerProjection;
}

export class LedgerNotFoundError extends Error {
  readonly code = "LEDGER_EVENT_NOT_FOUND";

  constructor() {
    super("The ledger event does not exist");
    this.name = "LedgerNotFoundError";
  }
}

export class LedgerConflictError extends Error {
  readonly code = "LEDGER_EVENT_CONFLICT";

  constructor() {
    super("The ledger event changed after it was loaded");
    this.name = "LedgerConflictError";
  }
}

function toMs(value: string, field: string): number {
  const milliseconds = Date.parse(value);
  if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) {
    throw new TypeError(`${field} must be a valid non-negative UTC instant`);
  }
  return milliseconds;
}

function mapLedgerRow(row: LedgerDatabaseRow): LedgerEventRecord {
  return {
    id: row.id,
    assetId: row.asset_id,
    eventType: row.event_type,
    eventOrder: row.event_order,
    effectiveAt: new Date(row.effective_at_ms).toISOString(),
    quantity: row.quantity_text,
    unitPrice: row.unit_price_text,
    currency: row.currency,
    fees: row.fees_text,
    notesMarkdown: row.notes_markdown,
    source: row.source,
    importBatchId: row.import_batch_id,
    createdAt: new Date(row.created_at_ms).toISOString(),
    updatedAt: new Date(row.updated_at_ms).toISOString(),
  };
}

const SELECT_LEDGER = `
  SELECT id, asset_id, event_type, event_order, effective_at_ms, quantity_text,
         unit_price_text, currency, fees_text, notes_markdown, source, import_batch_id,
         created_at_ms, updated_at_ms
  FROM ledger_events`;

export interface LedgerRepositoryOptions {
  readonly idGenerator?: () => string;
  readonly now?: () => Date;
}

export class LedgerRepository extends DatabaseRepository implements LedgerRepositoryPort {
  private readonly watchlist: WatchlistRepository;
  private readonly idGenerator: () => string;
  private readonly now: () => Date;

  constructor(client: DatabaseClient, options: LedgerRepositoryOptions | (() => string) = {}) {
    super(client);
    const normalized = typeof options === "function" ? { idGenerator: options } : options;
    this.idGenerator = normalized.idGenerator ?? randomUUID;
    this.now = normalized.now ?? (() => new Date());
    this.watchlist = new WatchlistRepository(client, {
      idGenerator: this.idGenerator,
      now: this.now,
    });
  }

  getById(id: string): LedgerEventRecord | null {
    const row = this.client.sqlite.prepare(`${SELECT_LEDGER} WHERE id = ?`).get(id) as
      LedgerDatabaseRow | undefined;
    return row === undefined ? null : mapLedgerRow(row);
  }

  listForAsset(assetId: string): readonly LedgerEventRecord[] {
    return (
      this.client.sqlite
        .prepare(
          `${SELECT_LEDGER}
           WHERE asset_id = ?
           ORDER BY effective_at_ms, event_order`,
        )
        .all(assetId) as LedgerDatabaseRow[]
    ).map(mapLedgerRow);
  }

  projectForAsset(assetId: string): LedgerProjection {
    return projectLedger(this.listForAsset(assetId));
  }

  listProjectedPositions(): readonly LedgerProjection[] {
    const rows = this.client.sqlite
      .prepare("SELECT DISTINCT asset_id FROM ledger_events ORDER BY asset_id")
      .all() as Array<{ asset_id: string }>;
    return rows.map((row) => this.projectForAsset(row.asset_id));
  }

  create(input: LedgerMutationInput): StoredLedgerEvent;
  create(input: CreateLedgerEventInput): LedgerMutationResult;
  create(
    input: LedgerMutationInput | CreateLedgerEventInput,
  ): StoredLedgerEvent | LedgerMutationResult {
    if ("id" in input) return this.createDetailed(input);
    const timestamp = this.now().toISOString();
    return this.createDetailed({
      ...input,
      notesMarkdown: input.notesMarkdown ?? null,
      id: this.idGenerator(),
      source: input.source ?? "MANUAL",
      importBatchId: null,
      createdAt: timestamp,
      updatedAt: timestamp,
      watchlistMembershipId: this.idGenerator(),
      watchlistCreatedAt: timestamp,
    }).event;
  }

  private createDetailed(input: CreateLedgerEventInput): LedgerMutationResult {
    const effectiveAtMs = toMs(input.effectiveAt, "effectiveAt");
    const createdAtMs = toMs(input.createdAt, "createdAt");
    const updatedAtMs = toMs(input.updatedAt, "updatedAt");

    return this.immediate(() => {
      this.assertAssetCurrency(input.assetId, input.currency);
      if (input.source === "CSV_IMPORT" && input.importBatchId === null) {
        throw new TypeError("CSV import ledger events require an import batch");
      }
      const next = this.client.sqlite
        .prepare(
          "SELECT COALESCE(MAX(event_order), 0) + 1 AS value FROM ledger_events WHERE asset_id = ?",
        )
        .get(input.assetId) as { value: number };
      const candidate: LedgerEventRecord = {
        id: input.id,
        assetId: input.assetId,
        eventType: input.eventType,
        eventOrder: next.value,
        effectiveAt: input.effectiveAt,
        quantity: input.quantity,
        unitPrice: input.unitPrice,
        currency: input.currency,
        fees: input.fees,
        notesMarkdown: input.notesMarkdown,
        source: input.source,
        importBatchId: input.importBatchId,
        createdAt: input.createdAt,
        updatedAt: input.updatedAt,
      };

      projectLedger([...this.listForAsset(input.assetId), candidate]);
      this.client.sqlite
        .prepare(
          `INSERT INTO ledger_events (
            id, asset_id, event_type, event_order, effective_at_ms, quantity_text,
            unit_price_text, currency, fees_text, notes_markdown, source, import_batch_id,
            created_at_ms, updated_at_ms
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          candidate.id,
          candidate.assetId,
          candidate.eventType,
          candidate.eventOrder,
          effectiveAtMs,
          candidate.quantity,
          candidate.unitPrice,
          candidate.currency,
          candidate.fees,
          candidate.notesMarkdown,
          candidate.source,
          candidate.importBatchId,
          createdAtMs,
          updatedAtMs,
        );

      this.watchlist.ensureMembership({
        id: input.watchlistMembershipId ?? this.idGenerator(),
        assetId: input.assetId,
        createdAt: input.watchlistCreatedAt ?? input.createdAt,
      });
      const event = this.getById(candidate.id)!;
      return { event, projection: this.projectForAsset(input.assetId) };
    });
  }

  update(id: string, input: LedgerMutationInput, expectedUpdatedAt?: string): StoredLedgerEvent;
  update(id: string, input: UpdateLedgerEventInput): LedgerMutationResult;
  update(
    id: string,
    input: LedgerMutationInput | UpdateLedgerEventInput,
    expectedUpdatedAt?: string,
  ): StoredLedgerEvent | LedgerMutationResult {
    if ("updatedAt" in input) return this.updateDetailed(id, input);
    const current = this.getById(id);
    if (current === null) throw new LedgerNotFoundError();
    if (input.assetId !== current.assetId) {
      throw new TypeError("A ledger event cannot be moved to a different asset");
    }
    const expected = expectedUpdatedAt ?? current.updatedAt;
    const nextMs = Math.max(this.now().getTime(), toMs(expected, "expectedUpdatedAt") + 1);
    return this.updateDetailed(id, {
      eventType: input.eventType,
      effectiveAt: input.effectiveAt,
      quantity: input.quantity,
      unitPrice: input.unitPrice,
      currency: input.currency,
      fees: input.fees,
      notesMarkdown: input.notesMarkdown ?? null,
      expectedUpdatedAt: expected,
      updatedAt: new Date(nextMs).toISOString(),
    }).event;
  }

  private updateDetailed(id: string, input: UpdateLedgerEventInput): LedgerMutationResult {
    const effectiveAtMs = toMs(input.effectiveAt, "effectiveAt");
    const expectedUpdatedAtMs = toMs(input.expectedUpdatedAt, "expectedUpdatedAt");
    const updatedAtMs = toMs(input.updatedAt, "updatedAt");
    if (updatedAtMs <= expectedUpdatedAtMs) {
      throw new TypeError("updatedAt must advance the ledger event version");
    }

    return this.immediate(() => {
      const current = this.getById(id);
      if (current === null) throw new LedgerNotFoundError();
      if (toMs(current.updatedAt, "stored updatedAt") !== expectedUpdatedAtMs) {
        throw new LedgerConflictError();
      }
      this.assertAssetCurrency(current.assetId, input.currency);

      const replacement: LedgerEventRecord = {
        ...current,
        eventType: input.eventType,
        effectiveAt: input.effectiveAt,
        quantity: input.quantity,
        unitPrice: input.unitPrice,
        currency: input.currency,
        fees: input.fees,
        notesMarkdown: input.notesMarkdown,
        updatedAt: input.updatedAt,
      };
      const trial = this.listForAsset(current.assetId).map((event) =>
        event.id === id ? replacement : event,
      );
      projectLedger(trial);

      const update = this.client.sqlite
        .prepare(
          `UPDATE ledger_events SET
             event_type = ?, effective_at_ms = ?, quantity_text = ?, unit_price_text = ?,
             currency = ?, fees_text = ?, notes_markdown = ?, updated_at_ms = ?
           WHERE id = ? AND updated_at_ms = ?`,
        )
        .run(
          input.eventType,
          effectiveAtMs,
          input.quantity,
          input.unitPrice,
          input.currency,
          input.fees,
          input.notesMarkdown,
          updatedAtMs,
          id,
          expectedUpdatedAtMs,
        );
      if (update.changes !== 1) throw new LedgerConflictError();
      const event = this.getById(id)!;
      return { event, projection: this.projectForAsset(current.assetId) };
    });
  }

  delete(id: string, expectedUpdatedAt?: string): boolean;
  delete(id: string, input: DeleteLedgerEventInput): LedgerProjection;
  delete(id: string, input?: string | DeleteLedgerEventInput): boolean | LedgerProjection {
    if (typeof input === "object") return this.deleteDetailed(id, input);
    const current = this.getById(id);
    if (current === null) return false;
    this.deleteDetailed(id, { expectedUpdatedAt: input ?? current.updatedAt });
    return true;
  }

  private deleteDetailed(id: string, input: DeleteLedgerEventInput): LedgerProjection {
    const expectedUpdatedAtMs = toMs(input.expectedUpdatedAt, "expectedUpdatedAt");
    return this.immediate(() => {
      const current = this.getById(id);
      if (current === null) throw new LedgerNotFoundError();
      if (toMs(current.updatedAt, "stored updatedAt") !== expectedUpdatedAtMs) {
        throw new LedgerConflictError();
      }

      projectLedger(this.listForAsset(current.assetId).filter((event) => event.id !== id));
      const deleted = this.client.sqlite
        .prepare("DELETE FROM ledger_events WHERE id = ? AND updated_at_ms = ?")
        .run(id, expectedUpdatedAtMs);
      if (deleted.changes !== 1) throw new LedgerConflictError();
      return this.projectForAsset(current.assetId);
    });
  }

  private assertAssetCurrency(assetId: string, currency: string): void {
    const asset = this.client.sqlite
      .prepare("SELECT native_currency FROM assets WHERE id = ?")
      .get(assetId) as { native_currency: string } | undefined;
    if (asset === undefined) throw new TypeError("Ledger asset does not exist");
    if (asset.native_currency !== currency) {
      throw new TypeError("Ledger currency must match the asset native currency");
    }
  }
}
