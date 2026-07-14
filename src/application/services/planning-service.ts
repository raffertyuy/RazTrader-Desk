import type { Clock, IdGenerator } from "@/application/ports/system";
import { systemClock } from "@/application/ports/system";
import type { AssetRecordLike } from "@/application/services/user-domain-dtos";
import {
  personalTargetInputSchema,
  type PersonalTarget,
  type PersonalTargetInput,
} from "@/domain/planning/personal-target";
import { thesisInputSchema, type PositionThesis, type ThesisInput } from "@/domain/planning/thesis";
import { AppError, issuesFromZod } from "@/lib/api/errors";

import type { IdempotencyPort } from "./ledger-service";

export interface PlanningRepositoryPort {
  getThesis(assetId: string): PositionThesis | null;
  saveThesis(assetId: string, input: ThesisInput, expectedUpdatedAt?: string): PositionThesis;
  deleteThesis(assetId: string, expectedUpdatedAt: string): boolean;
  listTargets(assetId: string): readonly PersonalTarget[];
  findTarget(targetId: string): PersonalTarget | null;
  createTarget(assetId: string, input: PersonalTargetInput): PersonalTarget;
  updateTarget(id: string, input: PersonalTargetInput, expectedUpdatedAt?: string): PersonalTarget;
  deleteTarget(id: string, expectedUpdatedAt?: string): boolean;
}

export interface PositionPlanDto {
  readonly thesis: PositionThesis | null;
  readonly targets: readonly PersonalTarget[];
}

function mapError(error: unknown): never {
  const code =
    typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
  if (code === "PLANNING_CONFLICT") {
    throw new AppError({
      code: "VERSION_CONFLICT",
      status: 412,
      message: "The planning record changed after it was loaded.",
      cause: error,
    });
  }
  if (code === "PLANNING_NOT_FOUND") {
    throw new AppError({
      code: "NOT_FOUND",
      status: 404,
      message: "Planning record not found.",
      cause: error,
    });
  }
  if (code === "IDEMPOTENCY_KEY_REUSED" || code === "IDEMPOTENCY_REQUEST_IN_PROGRESS") {
    throw new AppError({
      code: "IDEMPOTENCY_CONFLICT",
      status: 409,
      message: "The idempotency key conflicts with an existing target request.",
      cause: error,
    });
  }
  if (error instanceof Error && /transition/i.test(error.message)) {
    throw new AppError({
      code: "INVALID_REQUEST",
      status: 400,
      message: "The target status transition is invalid.",
      cause: error,
    });
  }
  throw error;
}

export class PlanningService {
  private readonly clock: Clock;

  constructor(
    private readonly dependencies: {
      readonly assets: { findById(id: string): AssetRecordLike | null };
      readonly repository: PlanningRepositoryPort;
      readonly clock?: Clock;
      readonly ids?: IdGenerator;
      readonly idempotency?: IdempotencyPort;
    },
  ) {
    this.clock = dependencies.clock ?? systemClock;
  }

  get(assetId: string): PositionPlanDto {
    this.requireAsset(assetId);
    return {
      thesis: this.dependencies.repository.getThesis(assetId),
      targets: this.dependencies.repository.listTargets(assetId),
    };
  }

  getThesis(assetId: string): PositionThesis | null {
    this.requireAsset(assetId);
    return this.dependencies.repository.getThesis(assetId);
  }

  saveThesis(
    assetId: string,
    input: unknown,
  ): { readonly thesis: PositionThesis; readonly created: boolean } {
    this.requireAsset(assetId);
    const parsed = this.parseThesis(input);
    const current = this.dependencies.repository.getThesis(assetId);
    try {
      return {
        thesis: this.dependencies.repository.saveThesis(assetId, parsed, current?.updatedAt),
        created: current === null,
      };
    } catch (error) {
      mapError(error);
    }
  }

  deleteThesis(assetId: string): boolean {
    this.requireAsset(assetId);
    const current = this.dependencies.repository.getThesis(assetId);
    if (current === null) return false;
    try {
      return this.dependencies.repository.deleteThesis(assetId, current.updatedAt);
    } catch (error) {
      mapError(error);
    }
  }

  listTargets(assetId: string): readonly PersonalTarget[] {
    this.requireAsset(assetId);
    return this.dependencies.repository.listTargets(assetId);
  }

  getTarget(id: string): PersonalTarget {
    const target = this.dependencies.repository.findTarget(id);
    if (target === null) {
      throw new AppError({ code: "NOT_FOUND", status: 404, message: "Personal target not found." });
    }
    return target;
  }

  createTarget(assetId: string, input: unknown, idempotencyKey?: string): PersonalTarget {
    this.requireAsset(assetId);
    const parsed = this.parseTarget(input);
    try {
      if (this.dependencies.idempotency !== undefined && idempotencyKey !== undefined) {
        return this.dependencies.idempotency.execute(
          {
            scope: "target:create",
            key: idempotencyKey,
            canonicalRequest: JSON.stringify({ assetId, input: parsed }),
            nowMs: this.clock.nowMs(),
          },
          () => ({
            statusCode: 201,
            response: this.dependencies.repository.createTarget(assetId, parsed),
          }),
        ).response;
      }
      return this.dependencies.repository.createTarget(assetId, parsed);
    } catch (error) {
      mapError(error);
    }
  }

  updateTarget(id: string, input: unknown): PersonalTarget {
    const parsed = this.parseTarget(input);
    const current = this.dependencies.repository.findTarget(id);
    if (current === null) {
      throw new AppError({ code: "NOT_FOUND", status: 404, message: "Personal target not found." });
    }
    try {
      return this.dependencies.repository.updateTarget(id, parsed, current.updatedAt);
    } catch (error) {
      mapError(error);
    }
  }

  deleteTarget(id: string): boolean {
    const current = this.dependencies.repository.findTarget(id);
    if (current === null) {
      throw new AppError({ code: "NOT_FOUND", status: 404, message: "Personal target not found." });
    }
    try {
      return this.dependencies.repository.deleteTarget(id, current.updatedAt);
    } catch (error) {
      mapError(error);
    }
  }

  private requireAsset(assetId: string): void {
    if (this.dependencies.assets.findById(assetId) === null) {
      throw new AppError({ code: "NOT_FOUND", status: 404, message: "Asset not found." });
    }
  }

  private parseThesis(input: unknown): ThesisInput {
    const result = thesisInputSchema.safeParse(input);
    if (!result.success) {
      throw new AppError({
        code: "INVALID_REQUEST",
        status: 400,
        message: "The position thesis failed validation.",
        issues: issuesFromZod(result.error),
      });
    }
    return result.data;
  }

  private parseTarget(input: unknown): PersonalTargetInput {
    const result = personalTargetInputSchema.safeParse(input);
    if (!result.success) {
      throw new AppError({
        code: "INVALID_REQUEST",
        status: 400,
        message: "The personal target failed validation.",
        issues: issuesFromZod(result.error),
      });
    }
    return result.data;
  }
}

let defaultPlanningService: PlanningService | null = null;

export function setDefaultPlanningService(service: PlanningService): void {
  defaultPlanningService = service;
}

export function getDefaultPlanningService(): PlanningService {
  if (defaultPlanningService === null) {
    throw new AppError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      message: "Planning service is unavailable.",
    });
  }
  return defaultPlanningService;
}
