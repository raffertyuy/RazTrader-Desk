import type { DecimalString } from "./market-data";

export interface ThesisInputDto {
  readonly entryRationaleMarkdown: string | null;
  readonly fundamentalThesisMarkdown: string | null;
  readonly technicalSetupMarkdown: string | null;
  readonly risksMarkdown: string | null;
  readonly intendedHoldingPeriod: string | null;
  readonly exitConditionsMarkdown: string | null;
  readonly invalidationConditionsMarkdown: string | null;
  readonly reviewDate: string | null;
}

export interface ThesisDto extends ThesisInputDto {
  readonly id: string;
  readonly assetId: string;
  readonly classification: "USER_ENTERED";
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export type PositionThesisDto = ThesisDto;

export type TargetStatus = "ACTIVE" | "MET" | "CANCELLED";

export interface TargetInputDto {
  readonly value: DecimalString;
  readonly currency: string;
  readonly targetAt: string | null;
  readonly horizon: string | null;
  readonly status: TargetStatus;
  readonly notesMarkdown: string | null;
}

export interface TargetDto extends TargetInputDto {
  readonly id: string;
  readonly assetId: string;
  readonly classification: "USER_ENTERED";
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export type PersonalTargetDto = TargetDto;

export interface PositionPlanDto {
  readonly thesis: ThesisDto | null;
  readonly targets: readonly TargetDto[];
}
