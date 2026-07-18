import { z } from "zod";

import { verifyBackupChecksum } from "@/domain/backup/checksum";
import { decimalStringSchema, positiveDecimalStringSchema } from "@/domain/shared/decimal";
import {
  currencyCodeSchema,
  ianaTimezoneSchema,
  instantSchema,
  portableIdSchema,
} from "@/domain/shared/schemas";

export const BACKUP_LIMITS = {
  maxBytes: 10_485_760,
  assets: 10_000,
  watchlist: 10_000,
  ledgerEvents: 200_000,
  theses: 10_000,
  personalTargets: 50_000,
  importBatches: 10_000,
} as const;

const nullableShortTextSchema = z.string().max(256).nullable();
const nullableMarkdownSchema = z.string().max(8_192).nullable();
const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);

export const backupAssetSchema = z
  .object({
    id: portableIdSchema,
    displaySymbol: z.string().min(1).max(32),
    providerSymbol: z.string().min(1).max(32),
    name: nullableShortTextSchema.optional(),
    assetType: z.enum(["US_STOCK", "US_ETF", "SG_STOCK", "SG_ETF", "FOREX", "UNKNOWN"]),
    exchange: nullableShortTextSchema.optional(),
    exchangeTimezone: nullableShortTextSchema.optional(),
    nativeCurrency: currencyCodeSchema,
    provider: z.enum(["YAHOO", "IBKR", "FIXTURE"]),
    providerId: nullableShortTextSchema.optional(),
    metadataSource: z.enum(["USER", "INFERRED", "PROVIDER"]),
    enrichmentStatus: z.enum(["PENDING", "RESOLVED", "FAILED"]),
    createdAt: instantSchema,
    updatedAt: instantSchema,
  })
  .strict();

export const backupWatchlistMembershipSchema = z
  .object({
    id: portableIdSchema,
    assetId: portableIdSchema,
    sortOrder: z.number().int().min(0),
    createdAt: instantSchema,
  })
  .strict();

export const backupLedgerEventSchema = z
  .object({
    id: portableIdSchema,
    assetId: portableIdSchema,
    eventType: z.enum(["BUY", "SELL", "POSITION_SNAPSHOT"]),
    eventOrder: z.number().int().min(1),
    effectiveAt: instantSchema,
    quantity: decimalStringSchema,
    pricePerUnit: decimalStringSchema,
    currency: currencyCodeSchema,
    fees: decimalStringSchema,
    notesMarkdown: nullableMarkdownSchema.optional(),
    source: z.enum(["MANUAL", "CSV_IMPORT", "BACKUP_RESTORE"]),
    importBatchId: portableIdSchema.nullable().optional(),
    createdAt: instantSchema,
    updatedAt: instantSchema,
  })
  .strict()
  .superRefine((event, context) => {
    if (
      event.eventType !== "POSITION_SNAPSHOT" &&
      !positiveDecimalStringSchema.safeParse(event.quantity).success
    ) {
      context.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "Buy and sell quantities must be greater than zero.",
      });
    }
    if (event.eventType === "POSITION_SNAPSHOT" && !/^0(?:\.0+)?$/.test(event.fees)) {
      context.addIssue({
        code: "custom",
        path: ["fees"],
        message: "Position snapshots must have zero fees.",
      });
    }
    if (Date.parse(event.updatedAt) < Date.parse(event.createdAt)) {
      context.addIssue({
        code: "custom",
        path: ["updatedAt"],
        message: "updatedAt must not precede createdAt.",
      });
    }
  });

export const backupThesisSchema = z
  .object({
    id: portableIdSchema,
    assetId: portableIdSchema,
    entryRationale: nullableMarkdownSchema.optional(),
    fundamentalThesis: nullableMarkdownSchema.optional(),
    technicalSetup: nullableMarkdownSchema.optional(),
    risks: nullableMarkdownSchema.optional(),
    intendedHoldingPeriod: nullableShortTextSchema.optional(),
    exitConditions: nullableMarkdownSchema.optional(),
    invalidationConditions: nullableMarkdownSchema.optional(),
    reviewAt: instantSchema.nullable().optional(),
    createdAt: instantSchema,
    updatedAt: instantSchema,
  })
  .strict();

export const backupPersonalTargetSchema = z
  .object({
    id: portableIdSchema,
    assetId: portableIdSchema,
    value: decimalStringSchema,
    currency: currencyCodeSchema,
    targetAt: instantSchema.nullable().optional(),
    horizon: nullableShortTextSchema.optional(),
    status: z.enum(["ACTIVE", "MET", "CANCELLED"]),
    notesMarkdown: nullableMarkdownSchema.optional(),
    createdAt: instantSchema,
    updatedAt: instantSchema,
  })
  .strict();

export const backupPreferencesSchema = z
  .object({
    baseCurrency: currencyCodeSchema,
    theme: z.enum(["LIGHT", "DARK", "SYSTEM"]),
    timezone: ianaTimezoneSchema,
    selectedRefreshSeconds: z.number().int().min(60).max(3_600),
    watchlistRefreshSeconds: z.number().int().min(300).max(21_600),
    updatedAt: instantSchema,
  })
  .strict();

const importSummarySchema = z
  .object({
    warnings: z.number().int().min(0).max(1_000).optional(),
    nativeCostBasis: z.record(currencyCodeSchema, decimalStringSchema).optional(),
  })
  .strict();

export const backupImportBatchSchema = z
  .object({
    id: portableIdSchema,
    originalFilename: z.string().max(255).nullable().optional(),
    contentSha256: sha256Schema,
    mode: z.enum(["ADD_NEW_ONLY", "RESET_MATCHING"]),
    status: z.enum(["SUCCEEDED", "FAILED"]),
    timezone: ianaTimezoneSchema,
    startedAt: instantSchema,
    completedAt: instantSchema,
    sharedBlankDateEffectiveAt: instantSchema.nullable(),
    totalRows: z.number().int().min(0).max(1_000),
    acceptedRows: z.number().int().min(0).max(1_000),
    skippedRows: z.number().int().min(0).max(1_000),
    resetRows: z.number().int().min(0).max(1_000),
    errorRows: z.number().int().min(0).max(1_000),
    snapshotCount: z.number().int().min(0).max(1_000),
    buyCount: z.number().int().min(0).max(1_000),
    sellCount: z.number().int().min(0).max(1_000),
    watchlistMembershipCount: z.number().int().min(0).max(1_000),
    warningCount: z.number().int().min(0).max(1_000),
    summary: importSummarySchema.optional(),
    createdAt: instantSchema,
  })
  .strict();

export const portableBackupSchema = z
  .object({
    schema: z.literal("raz-trader-watchlist-backup"),
    schemaVersion: z.literal("1.0"),
    exportedAt: instantSchema,
    appVersion: z.string().min(1).max(64),
    checksumSha256: sha256Schema,
    assets: z.array(backupAssetSchema).max(BACKUP_LIMITS.assets),
    watchlist: z.array(backupWatchlistMembershipSchema).max(BACKUP_LIMITS.watchlist),
    ledgerEvents: z.array(backupLedgerEventSchema).max(BACKUP_LIMITS.ledgerEvents),
    theses: z.array(backupThesisSchema).max(BACKUP_LIMITS.theses),
    personalTargets: z.array(backupPersonalTargetSchema).max(BACKUP_LIMITS.personalTargets),
    preferences: backupPreferencesSchema,
    importBatches: z.array(backupImportBatchSchema).max(BACKUP_LIMITS.importBatches),
  })
  .strict()
  .superRefine((backup, context) => {
    if (!verifyBackupChecksum(backup)) {
      context.addIssue({
        code: "custom",
        path: ["checksumSha256"],
        message: "The backup checksum does not match its content.",
      });
    }
  });

export type PortableBackup = z.infer<typeof portableBackupSchema>;
export type PortableBackupAsset = z.infer<typeof backupAssetSchema>;
export type PortableBackupLedgerEvent = z.infer<typeof backupLedgerEventSchema>;
