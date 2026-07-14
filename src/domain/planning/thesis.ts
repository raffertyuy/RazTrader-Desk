import { z } from "zod";

import { instantSchema, portableIdSchema } from "@/domain/shared/schemas";

const markdownSchema = z.string().max(8_192).nullable();
const holdingPeriodSchema = z.string().max(200).nullable();

function isValidLocalDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match === null) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export const localDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(isValidLocalDate, {
    message: "Date must be a real calendar date.",
  });

export const thesisInputSchema = z
  .object({
    entryRationaleMarkdown: markdownSchema,
    fundamentalThesisMarkdown: markdownSchema,
    technicalSetupMarkdown: markdownSchema,
    risksMarkdown: markdownSchema,
    intendedHoldingPeriod: holdingPeriodSchema,
    exitConditionsMarkdown: markdownSchema,
    invalidationConditionsMarkdown: markdownSchema,
    reviewDate: localDateSchema.nullable(),
  })
  .strict();

export const positionThesisSchema = thesisInputSchema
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

export type ThesisInput = z.infer<typeof thesisInputSchema>;
export type PositionThesis = z.infer<typeof positionThesisSchema>;

const emptyThesisInput: ThesisInput = {
  entryRationaleMarkdown: null,
  fundamentalThesisMarkdown: null,
  technicalSetupMarkdown: null,
  risksMarkdown: null,
  intendedHoldingPeriod: null,
  exitConditionsMarkdown: null,
  invalidationConditionsMarkdown: null,
  reviewDate: null,
};

export function shouldInitializeThesisFromImportedNote(
  existingThesis: unknown | null,
  notesMarkdown: string,
): boolean {
  return existingThesis === null && notesMarkdown.trim().length > 0;
}

export function buildImportedThesisInput(notesMarkdown: string): ThesisInput | null {
  if (notesMarkdown.trim().length === 0 || notesMarkdown.length > 8_192) return null;
  return { ...emptyThesisInput, entryRationaleMarkdown: notesMarkdown };
}
