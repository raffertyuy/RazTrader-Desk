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
    buyCount: z.literal(0),
    sellCount: z.literal(0),
    watchlistMembershipCount: z.number().int().min(0).max(1_000),
    createdAt: instantSchema,
    summary: importSummarySchema.nullable().optional(),
  })
  .strict()
  .superRefine((batch, context) => {
    if (Date.parse(batch.completedAt) < Date.parse(batch.startedAt)) {
      context.addIssue({
        code: "custom",
        path: ["completedAt"],
        message: "completedAt must not precede startedAt.",
      });
    }
    if (
      batch.acceptedRows > batch.totalRows ||
      batch.skippedRows > batch.totalRows ||
      batch.resetRows > batch.totalRows ||
      batch.errorRows > batch.totalRows ||
      batch.snapshotCount > batch.totalRows
    ) {
      context.addIssue({
        code: "custom",
        path: ["totalRows"],
        message: "Import counts cannot exceed totalRows.",
      });
    }
  });

const backupDocumentShape = z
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
  .strict();

function addCustomIssue(context: z.RefinementCtx, path: PropertyKey[], message: string): void {
  context.addIssue({ code: "custom", path, message });
}

export const backupDocumentSchema = backupDocumentShape.superRefine((document, context) => {
  const globallySeenIds = new Map<string, string>();
  const collections = [
    ["assets", document.assets],
    ["watchlist", document.watchlist],
    ["ledgerEvents", document.ledgerEvents],
    ["theses", document.theses],
    ["personalTargets", document.personalTargets],
    ["importBatches", document.importBatches],
  ] as const;
  for (const [collectionName, records] of collections) {
    records.forEach((record, index) => {
      const prior = globallySeenIds.get(record.id);
      if (prior !== undefined) {
        addCustomIssue(context, [collectionName, index, "id"], `Portable ID duplicates ${prior}.`);
      } else {
        globallySeenIds.set(record.id, `${collectionName}[${index}]`);
      }
    });
  }

  const assetIds = new Set(document.assets.map((asset) => asset.id));
  const importBatchIds = new Set(document.importBatches.map((batch) => batch.id));
  const assetIdentity = new Set<string>();
  document.assets.forEach((asset, index) => {
    const key = `${asset.provider}:${asset.providerSymbol}`;
    if (assetIdentity.has(key)) {
      addCustomIssue(context, ["assets", index, "providerSymbol"], "Asset identity is duplicated.");
    }
    assetIdentity.add(key);
    if (Date.parse(asset.updatedAt) < Date.parse(asset.createdAt)) {
      addCustomIssue(context, ["assets", index, "updatedAt"], "updatedAt precedes createdAt.");
    }
  });

  const watchlistAssets = new Set<string>();
  const watchlistOrders = new Set<number>();
  document.watchlist.forEach((membership, index) => {
    if (!assetIds.has(membership.assetId)) {
      addCustomIssue(context, ["watchlist", index, "assetId"], "Referenced asset does not exist.");
    }
    if (watchlistAssets.has(membership.assetId)) {
      addCustomIssue(context, ["watchlist", index, "assetId"], "Watchlist asset is duplicated.");
    }
    if (watchlistOrders.has(membership.sortOrder)) {
      addCustomIssue(context, ["watchlist", index, "sortOrder"], "Watchlist order is duplicated.");
    }
    watchlistAssets.add(membership.assetId);
    watchlistOrders.add(membership.sortOrder);
  });
  if (
    document.watchlist.length > 0 &&
    [...watchlistOrders].some((order) => order >= document.watchlist.length)
  ) {
    addCustomIssue(context, ["watchlist"], "Watchlist order must be contiguous from zero.");
  }

  const assetCurrency = new Map(document.assets.map((asset) => [asset.id, asset.nativeCurrency]));
  const eventOrders = new Set<string>();
  document.ledgerEvents.forEach((event, index) => {
    if (!assetIds.has(event.assetId)) {
      addCustomIssue(
        context,
        ["ledgerEvents", index, "assetId"],
        "Referenced asset does not exist.",
      );
    }
    if (event.importBatchId != null && !importBatchIds.has(event.importBatchId)) {
      addCustomIssue(
        context,
        ["ledgerEvents", index, "importBatchId"],
        "Referenced import batch does not exist.",
      );
    }
    if (event.source === "CSV_IMPORT" && event.importBatchId == null) {
      addCustomIssue(
        context,
        ["ledgerEvents", index, "importBatchId"],
        "CSV import events require import provenance.",
      );
    }
    if (assetCurrency.get(event.assetId) !== event.currency) {
      addCustomIssue(
        context,
        ["ledgerEvents", index, "currency"],
        "Event currency must match the asset native currency.",
      );
    }
    const orderKey = `${event.assetId}:${event.eventOrder}`;
    if (eventOrders.has(orderKey)) {
      addCustomIssue(context, ["ledgerEvents", index, "eventOrder"], "Event order is duplicated.");
    }
    eventOrders.add(orderKey);
  });

  const thesisAssets = new Set<string>();
  document.theses.forEach((thesis, index) => {
    if (!assetIds.has(thesis.assetId)) {
      addCustomIssue(context, ["theses", index, "assetId"], "Referenced asset does not exist.");
    }
    if (thesisAssets.has(thesis.assetId)) {
      addCustomIssue(context, ["theses", index, "assetId"], "Only one thesis may exist per asset.");
    }
    thesisAssets.add(thesis.assetId);
    if (Date.parse(thesis.updatedAt) < Date.parse(thesis.createdAt)) {
      addCustomIssue(context, ["theses", index, "updatedAt"], "updatedAt precedes createdAt.");
    }
  });

  document.personalTargets.forEach((target, index) => {
    if (!assetIds.has(target.assetId)) {
      addCustomIssue(
        context,
        ["personalTargets", index, "assetId"],
        "Referenced asset does not exist.",
      );
    }
    if (Date.parse(target.updatedAt) < Date.parse(target.createdAt)) {
      addCustomIssue(
        context,
        ["personalTargets", index, "updatedAt"],
        "updatedAt precedes createdAt.",
      );
    }
  });
});

export type BackupDocument = z.infer<typeof backupDocumentSchema>;
export type BackupDocumentInput = z.input<typeof backupDocumentSchema>;

export type BackupDocumentErrorCode =
  "BACKUP_TOO_LARGE" | "INVALID_UTF8" | "MALFORMED_JSON" | "INVALID_BACKUP" | "CHECKSUM_MISMATCH";

export class BackupDocumentError extends Error {
  readonly code: BackupDocumentErrorCode;
  readonly issues: readonly z.core.$ZodIssue[];

  constructor(
    code: BackupDocumentErrorCode,
    message: string,
    options: { readonly cause?: unknown; readonly issues?: readonly z.core.$ZodIssue[] } = {},
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = "BackupDocumentError";
    this.code = code;
    this.issues = options.issues ?? [];
  }
}

function decodeBoundedBackup(input: string | Uint8Array): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  if (bytes.byteLength > BACKUP_LIMITS.maxBytes) {
    throw new BackupDocumentError(
      "BACKUP_TOO_LARGE",
      `Backup input must not exceed ${BACKUP_LIMITS.maxBytes} bytes.`,
    );
  }
  if (typeof input === "string") return input;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(input);
  } catch (error) {
    throw new BackupDocumentError("INVALID_UTF8", "Backup input must be valid UTF-8.", {
      cause: error,
    });
  }
}

export function parseBackupDocument(value: unknown, verifyChecksum = true): BackupDocument {
  const parsed = backupDocumentSchema.safeParse(value);
  if (!parsed.success) {
    throw new BackupDocumentError("INVALID_BACKUP", "Backup document failed validation.", {
      cause: parsed.error,
      issues: parsed.error.issues,
    });
  }
  if (verifyChecksum && !verifyBackupChecksum(parsed.data)) {
    throw new BackupDocumentError(
      "CHECKSUM_MISMATCH",
      "Backup checksum does not match its content.",
    );
  }
  return parsed.data;
}

export function parseBackupJson(input: string | Uint8Array, verifyChecksum = true): BackupDocument {
  const text = decodeBoundedBackup(input);
  let value: unknown;
  try {
    value = JSON.parse(text) as unknown;
  } catch (error) {
    throw new BackupDocumentError("MALFORMED_JSON", "Backup input is not valid JSON.", {
      cause: error,
    });
  }
  return parseBackupDocument(value, verifyChecksum);
}
