import { z } from "zod";

import { decimalStringSchema } from "@/domain/shared/decimal";
import { currencyCodeSchema, instantSchema, portableIdSchema } from "@/domain/shared/schemas";

export const targetStatusSchema = z.enum(["ACTIVE", "MET", "CANCELLED"]);

export const personalTargetInputSchema = z
  .object({
    value: decimalStringSchema,
    currency: currencyCodeSchema,
    targetAt: instantSchema.nullable(),
    horizon: z.string().max(200).nullable(),
    status: targetStatusSchema,
    notesMarkdown: z.string().max(8_192).nullable(),
  })
  .strict();

export const personalTargetSchema = personalTargetInputSchema
  .extend({
    id: portableIdSchema,
    assetId: portableIdSchema,
    classification: z.literal("USER_ENTERED"),
    createdAt: instantSchema,
    updatedAt: instantSchema,
    version: z.number().int().min(1),
  })
  .superRefine((value, context) => {
    if (Date.parse(value.updatedAt) < Date.parse(value.createdAt)) {
      context.addIssue({
        code: "custom",
        path: ["updatedAt"],
        message: "updatedAt must not precede createdAt.",
      });
    }
  });

export type TargetStatus = z.infer<typeof targetStatusSchema>;
export type PersonalTargetInput = z.infer<typeof personalTargetInputSchema>;
export type PersonalTarget = z.infer<typeof personalTargetSchema>;

export interface TargetTransitionOptions {
  readonly allowReactivation?: boolean;
}

export function isTargetStatusTransitionAllowed(
  current: TargetStatus,
  next: TargetStatus,
  options: TargetTransitionOptions = {},
): boolean {
  if (current === next) return true;
  if (current === "ACTIVE") return next === "MET" || next === "CANCELLED";
  return next === "ACTIVE" && options.allowReactivation === true;
}

export function assertTargetStatusTransition(
  current: TargetStatus,
  next: TargetStatus,
  options: TargetTransitionOptions = {},
): void {
  if (!isTargetStatusTransitionAllowed(current, next, options)) {
    throw new Error(`Target status transition ${current} -> ${next} is not allowed.`);
  }
}
