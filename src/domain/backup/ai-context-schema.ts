import { z } from "zod";

import { signedDecimalStringSchema } from "@/domain/shared/decimal";
import { currencyCodeSchema, instantSchema, portableIdSchema } from "@/domain/shared/schemas";

export const contentClassSchema = z.enum([
  "USER_ENTERED",
  "PROVIDER_SOURCED",
  "CALCULATED",
  "AI_GENERATED",
]);

const nullableInstantSchema = instantSchema.nullable();
const nullableSignedDecimalSchema = signedDecimalStringSchema.nullable();

export const aiFreshnessSchema = z
  .object({
    status: z.enum(["FRESH", "DELAYED", "CACHED", "STALE", "UNAVAILABLE"]),
    provider: z.enum(["YAHOO", "IBKR", "FIXTURE"]),
    sourceAt: nullableInstantSchema.optional(),
    fetchedAt: nullableInstantSchema,
    lastSuccessAt: nullableInstantSchema,
    errorCode: z.string().max(64).nullable().optional(),
  })
  .strict();

export const aiWatchlistItemSchema = z
  .object({
    assetId: portableIdSchema,
    displaySymbol: z.string().min(1).max(32),
    providerSymbol: z.string().min(1).max(32),
    name: z.string().max(256).nullable().optional(),
    assetType: z.string().max(32),
    nativeCurrency: currencyCodeSchema,
    sortOrder: z.number().int().min(0),
  })
  .strict();

export const aiPositionSchema = z
  .object({
    assetId: portableIdSchema,
    displaySymbol: z.string().min(1).max(32),
    quantity: signedDecimalStringSchema,
    averageCost: signedDecimalStringSchema,
    costBasis: signedDecimalStringSchema,
    currency: currencyCodeSchema,
    realizedProfitLoss: signedDecimalStringSchema,
    unrealizedProfitLoss: nullableSignedDecimalSchema.optional(),
    marketValue: nullableSignedDecimalSchema.optional(),
    contentClass: z.literal("CALCULATED"),
    calculatedAt: instantSchema,
  })
  .strict();

export const aiLedgerEventSchema = z
  .object({
    id: portableIdSchema,
    assetId: portableIdSchema,
    eventType: z.enum(["BUY", "SELL", "POSITION_SNAPSHOT"]),
    effectiveAt: instantSchema,
    quantity: signedDecimalStringSchema,
    pricePerUnit: signedDecimalStringSchema,
    currency: currencyCodeSchema,
    fees: signedDecimalStringSchema,
    notesMarkdown: z.string().max(8_192).nullable().optional(),
    contentClass: z.literal("USER_ENTERED"),
  })
  .strict();

export const aiThesisSchema = z
  .object({
    assetId: portableIdSchema,
    entryRationale: z.string().max(8_192).nullable().optional(),
    fundamentalThesis: z.string().max(8_192).nullable().optional(),
    technicalSetup: z.string().max(8_192).nullable().optional(),
    risks: z.string().max(8_192).nullable().optional(),
    intendedHoldingPeriod: z.string().max(256).nullable().optional(),
    exitConditions: z.string().max(8_192).nullable().optional(),
    invalidationConditions: z.string().max(8_192).nullable().optional(),
    reviewAt: nullableInstantSchema.optional(),
    contentClass: z.literal("USER_ENTERED"),
    updatedAt: instantSchema,
  })
  .strict();

export const aiPersonalTargetSchema = z
  .object({
    id: portableIdSchema,
    assetId: portableIdSchema,
    value: signedDecimalStringSchema,
    currency: currencyCodeSchema,
    targetAt: nullableInstantSchema.optional(),
    horizon: z.string().max(256).nullable().optional(),
    status: z.enum(["ACTIVE", "MET", "CANCELLED"]),
    notesMarkdown: z.string().max(8_192).nullable().optional(),
    contentClass: z.literal("USER_ENTERED"),
    updatedAt: instantSchema,
  })
  .strict();

export const aiCachedQuoteSchema = z
  .object({
    assetId: portableIdSchema,
    providerSymbol: z.string().min(1).max(32),
    price: nullableSignedDecimalSchema.optional(),
    previousClose: nullableSignedDecimalSchema.optional(),
    currency: currencyCodeSchema,
    session: z.enum(["PRE", "REGULAR", "POST", "FOREX", "CLOSED", "UNKNOWN"]),
    contentClass: z.literal("PROVIDER_SOURCED"),
    freshness: aiFreshnessSchema,
  })
  .strict();

export const aiCachedNewsSchema = z
  .object({
    id: z.string().min(1).max(128),
    assetIds: z
      .array(portableIdSchema)
      .min(1)
      .max(64)
      .refine((ids) => new Set(ids).size === ids.length, "assetIds must be unique"),
    headline: z.string().min(1).max(512),
    publisher: z.string().min(1).max(256),
    publishedAt: instantSchema,
    summary: z.string().max(1_024).nullable().optional(),
    articleUrl: z.url().max(2_048).nullable().optional(),
    contentClass: z.literal("PROVIDER_SOURCED"),
    freshness: aiFreshnessSchema,
  })
  .strict();

const completenessSchema = z
  .object({
    marketDataComplete: z.boolean(),
    missingAssetIds: z
      .array(portableIdSchema)
      .max(10_000)
      .refine((ids) => new Set(ids).size === ids.length, "missingAssetIds must be unique"),
    warnings: z.array(z.string().max(500)).max(1_000),
  })
  .strict();

export const aiContextDocumentSchema = z
  .object({
    schema: z.literal("raz-trader-watchlist-ai-context"),
    schemaVersion: z.literal("1.0"),
    generatedAt: instantSchema,
    readOnly: z.literal(true),
    disclaimer: z.string().min(1).max(512),
    watchlist: z.array(aiWatchlistItemSchema).max(10_000),
    positions: z.array(aiPositionSchema).max(10_000),
    ledgerEvents: z.array(aiLedgerEventSchema).max(200_000),
    theses: z.array(aiThesisSchema).max(10_000),
    personalTargets: z.array(aiPersonalTargetSchema).max(50_000),
    cachedQuotes: z.array(aiCachedQuoteSchema).max(10_000),
    cachedNews: z.array(aiCachedNewsSchema).max(1_000),
    completeness: completenessSchema,
  })
  .strict();

export type ContentClass = z.infer<typeof contentClassSchema>;
export type AiContextDocument = z.infer<typeof aiContextDocumentSchema>;
