import { randomUUID } from "node:crypto";

import type { PlanningRepositoryPort } from "../../application/ports/repositories";
import {
  assertTargetStatusTransition,
  personalTargetSchema,
  type PersonalTarget,
  type PersonalTargetInput,
} from "../../domain/planning/personal-target";
import {
  positionThesisSchema,
  type PositionThesis,
  type ThesisInput,
} from "../../domain/planning/thesis";
import { targetStatuses } from "../db/schema";
import type { DatabaseClient } from "../db/client";
import { DatabaseRepository } from "./database-repository";

export type TargetStatus = (typeof targetStatuses)[number];

interface ThesisDatabaseRow {
  readonly id: string;
  readonly asset_id: string;
  readonly entry_rationale_md: string | null;
  readonly fundamental_thesis_md: string | null;
  readonly technical_setup_md: string | null;
  readonly risks_md: string | null;
  readonly intended_holding_period: string | null;
  readonly exit_conditions_md: string | null;
  readonly invalidation_conditions_md: string | null;
  readonly review_at_ms: number | null;
  readonly created_at_ms: number;
  readonly updated_at_ms: number;
}

interface TargetDatabaseRow {
  readonly id: string;
  readonly asset_id: string;
  readonly price_text: string;
  readonly currency: string;
  readonly target_at_ms: number | null;
  readonly horizon: string | null;
  readonly status: TargetStatus;
  readonly notes_markdown: string | null;
  readonly created_at_ms: number;
  readonly updated_at_ms: number;
}

export interface ThesisRecord {
  readonly id: string;
  readonly assetId: string;
  readonly entryRationaleMarkdown: string | null;
  readonly fundamentalThesisMarkdown: string | null;
  readonly technicalSetupMarkdown: string | null;
  readonly risksMarkdown: string | null;
  readonly intendedHoldingPeriod: string | null;
  readonly exitConditionsMarkdown: string | null;
  readonly invalidationConditionsMarkdown: string | null;
  readonly reviewAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface SaveThesisInput extends ThesisRecord {
  readonly expectedUpdatedAt: string | null;
}

export interface PersonalTargetRecord {
  readonly id: string;
  readonly assetId: string;
  readonly value: string;
  readonly currency: string;
  readonly targetAt: string | null;
  readonly horizon: string | null;
  readonly status: TargetStatus;
  readonly notesMarkdown: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type CreatePersonalTargetInput = PersonalTargetRecord;

export interface UpdatePersonalTargetInput {
  readonly value: string;
  readonly currency: string;
  readonly targetAt: string | null;
  readonly horizon: string | null;
  readonly status: TargetStatus;
  readonly notesMarkdown: string | null;
  readonly expectedUpdatedAt: string;
  readonly updatedAt: string;
  readonly allowReactivation?: boolean;
}

export class PlanningConflictError extends Error {
  readonly code = "PLANNING_CONFLICT";

  constructor() {
    super("The planning record changed after it was loaded");
    this.name = "PlanningConflictError";
  }
}

export class PlanningNotFoundError extends Error {
  readonly code = "PLANNING_NOT_FOUND";

  constructor() {
    super("The planning record does not exist");
    this.name = "PlanningNotFoundError";
  }
}

function toMs(value: string, field: string): number {
  const milliseconds = Date.parse(value);
  if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) {
    throw new TypeError(`${field} must be a valid non-negative UTC instant`);
  }
  return milliseconds;
}

function nullableToMs(value: string | null, field: string): number | null {
  return value === null ? null : toMs(value, field);
}

function mapThesis(row: ThesisDatabaseRow): ThesisRecord {
  return {
    id: row.id,
    assetId: row.asset_id,
    entryRationaleMarkdown: row.entry_rationale_md,
    fundamentalThesisMarkdown: row.fundamental_thesis_md,
    technicalSetupMarkdown: row.technical_setup_md,
    risksMarkdown: row.risks_md,
    intendedHoldingPeriod: row.intended_holding_period,
    exitConditionsMarkdown: row.exit_conditions_md,
    invalidationConditionsMarkdown: row.invalidation_conditions_md,
    reviewAt: row.review_at_ms === null ? null : new Date(row.review_at_ms).toISOString(),
    createdAt: new Date(row.created_at_ms).toISOString(),
    updatedAt: new Date(row.updated_at_ms).toISOString(),
  };
}

function mapTarget(row: TargetDatabaseRow): PersonalTargetRecord {
  return {
    id: row.id,
    assetId: row.asset_id,
    value: row.price_text,
    currency: row.currency,
    targetAt: row.target_at_ms === null ? null : new Date(row.target_at_ms).toISOString(),
    horizon: row.horizon,
    status: row.status,
    notesMarkdown: row.notes_markdown,
    createdAt: new Date(row.created_at_ms).toISOString(),
    updatedAt: new Date(row.updated_at_ms).toISOString(),
  };
}

function domainThesis(record: ThesisRecord): PositionThesis {
  return positionThesisSchema.parse({
    id: record.id,
    assetId: record.assetId,
    entryRationaleMarkdown: record.entryRationaleMarkdown,
    fundamentalThesisMarkdown: record.fundamentalThesisMarkdown,
    technicalSetupMarkdown: record.technicalSetupMarkdown,
    risksMarkdown: record.risksMarkdown,
    intendedHoldingPeriod: record.intendedHoldingPeriod,
    exitConditionsMarkdown: record.exitConditionsMarkdown,
    invalidationConditionsMarkdown: record.invalidationConditionsMarkdown,
    reviewDate: record.reviewAt?.slice(0, 10) ?? null,
    classification: "USER_ENTERED",
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    version: Math.max(1, toMs(record.updatedAt, "updatedAt")),
  });
}

function domainTarget(record: PersonalTargetRecord): PersonalTarget {
  return personalTargetSchema.parse({
    ...record,
    classification: "USER_ENTERED",
    version: Math.max(1, toMs(record.updatedAt, "updatedAt")),
  });
}

const SELECT_THESIS = `
  SELECT id, asset_id, entry_rationale_md, fundamental_thesis_md, technical_setup_md,
         risks_md, intended_holding_period, exit_conditions_md, invalidation_conditions_md,
         review_at_ms, created_at_ms, updated_at_ms
  FROM position_theses`;
const SELECT_TARGET = `
  SELECT id, asset_id, price_text, currency, target_at_ms, horizon, status,
         notes_markdown, created_at_ms, updated_at_ms
  FROM personal_targets`;

export interface PlanningRepositoryOptions {
  readonly idGenerator?: () => string;
  readonly now?: () => Date;
}

export class PlanningRepository extends DatabaseRepository implements PlanningRepositoryPort {
  private readonly idGenerator: () => string;
  private readonly now: () => Date;

  constructor(client: DatabaseClient, options: PlanningRepositoryOptions = {}) {
    super(client);
    this.idGenerator = options.idGenerator ?? randomUUID;
    this.now = options.now ?? (() => new Date());
  }

  getThesis(assetId: string): PositionThesis | null {
    const record = this.getThesisRecord(assetId);
    return record === null ? null : domainThesis(record);
  }

  getThesisRecord(assetId: string): ThesisRecord | null {
    const row = this.client.sqlite.prepare(`${SELECT_THESIS} WHERE asset_id = ?`).get(assetId) as
      ThesisDatabaseRow | undefined;
    return row === undefined ? null : mapThesis(row);
  }

  saveThesis(assetId: string, input: ThesisInput, expectedUpdatedAt?: string): PositionThesis;
  saveThesis(input: SaveThesisInput): ThesisRecord;
  saveThesis(
    assetIdOrInput: string | SaveThesisInput,
    portInput?: ThesisInput,
    expectedUpdatedAt?: string,
  ): PositionThesis | ThesisRecord {
    if (typeof assetIdOrInput !== "string") return this.saveThesisRecord(assetIdOrInput);
    if (portInput === undefined) throw new TypeError("Thesis input is required");
    const current = this.getThesisRecord(assetIdOrInput);
    const expected = expectedUpdatedAt ?? current?.updatedAt ?? null;
    const nowMs = Math.max(
      this.now().getTime(),
      expected === null ? 0 : toMs(expected, "expectedUpdatedAt") + 1,
    );
    const timestamp = new Date(nowMs).toISOString();
    const record = this.saveThesisRecord({
      id: current?.id ?? this.idGenerator(),
      assetId: assetIdOrInput,
      entryRationaleMarkdown: portInput.entryRationaleMarkdown,
      fundamentalThesisMarkdown: portInput.fundamentalThesisMarkdown,
      technicalSetupMarkdown: portInput.technicalSetupMarkdown,
      risksMarkdown: portInput.risksMarkdown,
      intendedHoldingPeriod: portInput.intendedHoldingPeriod,
      exitConditionsMarkdown: portInput.exitConditionsMarkdown,
      invalidationConditionsMarkdown: portInput.invalidationConditionsMarkdown,
      reviewAt: portInput.reviewDate === null ? null : `${portInput.reviewDate}T00:00:00.000Z`,
      createdAt: current?.createdAt ?? timestamp,
      updatedAt: timestamp,
      expectedUpdatedAt: expected,
    });
    return domainThesis(record);
  }

  private saveThesisRecord(input: SaveThesisInput): ThesisRecord {
    const createdAtMs = toMs(input.createdAt, "createdAt");
    const updatedAtMs = toMs(input.updatedAt, "updatedAt");
    const expectedUpdatedAtMs =
      input.expectedUpdatedAt === null ? null : toMs(input.expectedUpdatedAt, "expectedUpdatedAt");
    const reviewAtMs = nullableToMs(input.reviewAt, "reviewAt");

    return this.immediate(() => {
      const current = this.getThesisRecord(input.assetId);
      if (current === null) {
        if (expectedUpdatedAtMs !== null) throw new PlanningConflictError();
        this.client.sqlite
          .prepare(
            `INSERT INTO position_theses (
              id, asset_id, entry_rationale_md, fundamental_thesis_md, technical_setup_md,
              risks_md, intended_holding_period, exit_conditions_md, invalidation_conditions_md,
              review_at_ms, created_at_ms, updated_at_ms
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            input.id,
            input.assetId,
            input.entryRationaleMarkdown,
            input.fundamentalThesisMarkdown,
            input.technicalSetupMarkdown,
            input.risksMarkdown,
            input.intendedHoldingPeriod,
            input.exitConditionsMarkdown,
            input.invalidationConditionsMarkdown,
            reviewAtMs,
            createdAtMs,
            updatedAtMs,
          );
        return this.getThesisRecord(input.assetId)!;
      }

      if (
        expectedUpdatedAtMs === null ||
        toMs(current.updatedAt, "stored updatedAt") !== expectedUpdatedAtMs ||
        updatedAtMs <= expectedUpdatedAtMs
      ) {
        throw new PlanningConflictError();
      }
      const updated = this.client.sqlite
        .prepare(
          `UPDATE position_theses SET
             entry_rationale_md = ?, fundamental_thesis_md = ?, technical_setup_md = ?,
             risks_md = ?, intended_holding_period = ?, exit_conditions_md = ?,
             invalidation_conditions_md = ?, review_at_ms = ?, updated_at_ms = ?
           WHERE asset_id = ? AND updated_at_ms = ?`,
        )
        .run(
          input.entryRationaleMarkdown,
          input.fundamentalThesisMarkdown,
          input.technicalSetupMarkdown,
          input.risksMarkdown,
          input.intendedHoldingPeriod,
          input.exitConditionsMarkdown,
          input.invalidationConditionsMarkdown,
          reviewAtMs,
          updatedAtMs,
          input.assetId,
          expectedUpdatedAtMs,
        );
      if (updated.changes !== 1) throw new PlanningConflictError();
      return this.getThesisRecord(input.assetId)!;
    });
  }

  deleteThesis(assetId: string, expectedUpdatedAt: string): boolean {
    const expected = toMs(expectedUpdatedAt, "expectedUpdatedAt");
    return this.immediate(() => {
      const result = this.client.sqlite
        .prepare("DELETE FROM position_theses WHERE asset_id = ? AND updated_at_ms = ?")
        .run(assetId, expected);
      if (result.changes === 0 && this.getThesisRecord(assetId) !== null) {
        throw new PlanningConflictError();
      }
      return result.changes === 1;
    });
  }

  getTarget(id: string): PersonalTargetRecord | null {
    const row = this.client.sqlite.prepare(`${SELECT_TARGET} WHERE id = ?`).get(id) as
      TargetDatabaseRow | undefined;
    return row === undefined ? null : mapTarget(row);
  }

  findTarget(id: string): PersonalTarget | null {
    const record = this.getTarget(id);
    return record === null ? null : domainTarget(record);
  }

  listTargets(assetId: string): readonly PersonalTarget[] {
    return (
      this.client.sqlite
        .prepare(`${SELECT_TARGET} WHERE asset_id = ? ORDER BY created_at_ms, id`)
        .all(assetId) as TargetDatabaseRow[]
    ).map((row) => domainTarget(mapTarget(row)));
  }

  createTarget(assetId: string, input: PersonalTargetInput): PersonalTarget;
  createTarget(input: CreatePersonalTargetInput): PersonalTargetRecord;
  createTarget(
    assetIdOrInput: string | CreatePersonalTargetInput,
    portInput?: PersonalTargetInput,
  ): PersonalTarget | PersonalTargetRecord {
    if (typeof assetIdOrInput !== "string") return this.createTargetRecord(assetIdOrInput);
    if (portInput === undefined) throw new TypeError("Personal target input is required");
    const timestamp = this.now().toISOString();
    return domainTarget(
      this.createTargetRecord({
        id: this.idGenerator(),
        assetId: assetIdOrInput,
        value: portInput.value,
        currency: portInput.currency,
        targetAt: portInput.targetAt,
        horizon: portInput.horizon,
        status: portInput.status,
        notesMarkdown: portInput.notesMarkdown,
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
    );
  }

  private createTargetRecord(input: CreatePersonalTargetInput): PersonalTargetRecord {
    return this.immediate(() => {
      this.client.sqlite
        .prepare(
          `INSERT INTO personal_targets (
            id, asset_id, price_text, currency, target_at_ms, horizon, status,
            notes_markdown, created_at_ms, updated_at_ms
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          input.id,
          input.assetId,
          input.value,
          input.currency,
          nullableToMs(input.targetAt, "targetAt"),
          input.horizon,
          input.status,
          input.notesMarkdown,
          toMs(input.createdAt, "createdAt"),
          toMs(input.updatedAt, "updatedAt"),
        );
      return this.getTarget(input.id)!;
    });
  }

  updateTarget(id: string, input: PersonalTargetInput, expectedUpdatedAt?: string): PersonalTarget;
  updateTarget(id: string, input: UpdatePersonalTargetInput): PersonalTargetRecord;
  updateTarget(
    id: string,
    input: PersonalTargetInput | UpdatePersonalTargetInput,
    expectedUpdatedAt?: string,
  ): PersonalTarget | PersonalTargetRecord {
    if ("updatedAt" in input) return this.updateTargetRecord(id, input);
    const current = this.getTarget(id);
    if (current === null) throw new PlanningNotFoundError();
    const expected = expectedUpdatedAt ?? current.updatedAt;
    const nowMs = Math.max(this.now().getTime(), toMs(expected, "expectedUpdatedAt") + 1);
    return domainTarget(
      this.updateTargetRecord(id, {
        ...input,
        expectedUpdatedAt: expected,
        updatedAt: new Date(nowMs).toISOString(),
        allowReactivation: true,
      }),
    );
  }

  private updateTargetRecord(id: string, input: UpdatePersonalTargetInput): PersonalTargetRecord {
    const expectedUpdatedAtMs = toMs(input.expectedUpdatedAt, "expectedUpdatedAt");
    const updatedAtMs = toMs(input.updatedAt, "updatedAt");
    return this.immediate(() => {
      const current = this.getTarget(id);
      if (current === null) throw new PlanningNotFoundError();
      if (
        toMs(current.updatedAt, "stored updatedAt") !== expectedUpdatedAtMs ||
        updatedAtMs <= expectedUpdatedAtMs
      ) {
        throw new PlanningConflictError();
      }
      assertTargetStatusTransition(current.status, input.status, {
        allowReactivation: input.allowReactivation,
      });

      const updated = this.client.sqlite
        .prepare(
          `UPDATE personal_targets SET
             price_text = ?, currency = ?, target_at_ms = ?, horizon = ?, status = ?,
             notes_markdown = ?, updated_at_ms = ?
           WHERE id = ? AND updated_at_ms = ?`,
        )
        .run(
          input.value,
          input.currency,
          nullableToMs(input.targetAt, "targetAt"),
          input.horizon,
          input.status,
          input.notesMarkdown,
          updatedAtMs,
          id,
          expectedUpdatedAtMs,
        );
      if (updated.changes !== 1) throw new PlanningConflictError();
      return this.getTarget(id)!;
    });
  }

  deleteTarget(id: string, expectedUpdatedAt?: string): boolean {
    const current = this.getTarget(id);
    if (current === null) return false;
    const expected = toMs(expectedUpdatedAt ?? current.updatedAt, "expectedUpdatedAt");
    return this.immediate(() => {
      const result = this.client.sqlite
        .prepare("DELETE FROM personal_targets WHERE id = ? AND updated_at_ms = ?")
        .run(id, expected);
      if (result.changes === 0 && this.getTarget(id) !== null) {
        throw new PlanningConflictError();
      }
      return result.changes === 1;
    });
  }
}
