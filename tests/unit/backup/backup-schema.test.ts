import { describe, expect, it } from "vitest";

import { aiContextDocumentSchema } from "@/domain/backup/ai-context-schema";
import {
  BACKUP_LIMITS,
  backupDocumentSchema,
  backupImportBatchSchema,
  backupLedgerEventSchema,
  parseBackupDocument,
  parseBackupJson,
} from "@/domain/backup/backup-schema";
import {
  canonicalizeJson,
  computeBackupChecksum,
  verifyBackupChecksum,
  withBackupChecksum,
} from "@/domain/backup/checksum";

const ASSET_ID = "11111111-1111-4111-8111-111111111111";
const WATCHLIST_ID = "22222222-2222-4222-8222-222222222222";
const EVENT_ID = "33333333-3333-4333-8333-333333333333";
const THESIS_ID = "44444444-4444-4444-8444-444444444444";
const TARGET_ID = "55555555-5555-4555-8555-555555555555";
const BATCH_ID = "66666666-6666-4666-8666-666666666666";
const OTHER_ID = "77777777-7777-4777-8777-777777777777";
const MISSING_ASSET_ID = "99999999-9999-4999-8999-999999999999";
const MISSING_BATCH_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const INSTANT = "2026-07-14T00:00:00.000Z";
const LATER_INSTANT = "2026-07-15T00:00:00.000Z";

function backupWithoutChecksum() {
  return {
    schema: "raz-trader-watchlist-backup" as const,
    schemaVersion: "1.0" as const,
    exportedAt: INSTANT,
    appVersion: "0.1.0",
    assets: [
      {
        id: ASSET_ID,
        displaySymbol: "AAPL",
        providerSymbol: "AAPL",
        name: null,
        assetType: "US_STOCK" as const,
        exchange: null,
        exchangeTimezone: "America/New_York",
        nativeCurrency: "USD",
        provider: "YAHOO" as const,
        providerId: null,
        metadataSource: "INFERRED" as const,
        enrichmentStatus: "PENDING" as const,
        createdAt: INSTANT,
        updatedAt: INSTANT,
      },
    ],
    watchlist: [{ id: WATCHLIST_ID, assetId: ASSET_ID, sortOrder: 0, createdAt: INSTANT }],
    ledgerEvents: [
      {
        id: EVENT_ID,
        assetId: ASSET_ID,
        eventType: "POSITION_SNAPSHOT" as const,
        eventOrder: 1,
        effectiveAt: INSTANT,
        quantity: "1.25",
        pricePerUnit: "100.00",
        currency: "USD",
        fees: "0",
        notesMarkdown: null,
        source: "CSV_IMPORT" as const,
        importBatchId: BATCH_ID,
        createdAt: INSTANT,
        updatedAt: INSTANT,
      },
    ],
    theses: [
      {
        id: THESIS_ID,
        assetId: ASSET_ID,
        entryRationale: "Core",
        fundamentalThesis: null,
        technicalSetup: null,
        risks: null,
        intendedHoldingPeriod: null,
        exitConditions: null,
        invalidationConditions: null,
        reviewAt: null,
        createdAt: INSTANT,
        updatedAt: INSTANT,
      },
    ],
    personalTargets: [
      {
        id: TARGET_ID,
        assetId: ASSET_ID,
        value: "125.00",
        currency: "USD",
        targetAt: null,
        horizon: null,
        status: "ACTIVE" as const,
        notesMarkdown: null,
        createdAt: INSTANT,
        updatedAt: INSTANT,
      },
    ],
    preferences: {
      baseCurrency: "SGD",
      theme: "SYSTEM" as const,
      timezone: "Asia/Singapore",
      selectedRefreshSeconds: 60,
      watchlistRefreshSeconds: 300,
      updatedAt: INSTANT,
    },
    importBatches: [
      {
        id: BATCH_ID,
        originalFilename: "positions.csv",
        contentSha256: "a".repeat(64),
        mode: "ADD_NEW_ONLY" as const,
        status: "SUCCEEDED" as const,
        timezone: "Asia/Singapore",
        startedAt: INSTANT,
        completedAt: INSTANT,
        sharedBlankDateEffectiveAt: INSTANT,
        totalRows: 1,
        acceptedRows: 1,
        skippedRows: 0,
        resetRows: 0,
        errorRows: 0,
        snapshotCount: 1,
        buyCount: 0,
        sellCount: 0,
        watchlistMembershipCount: 1,
        createdAt: INSTANT,
        summary: { warnings: 0, nativeCostBasis: { USD: "125.00" } },
      },
    ],
  };
}

function validationMessages(document: object): string[] {
  const result = backupDocumentSchema.safeParse(withBackupChecksum(document));
  return result.success ? [] : result.error.issues.map(({ message }) => message);
}

describe("backupDocumentSchema", () => {
  it("accepts the strict v1 contract and preserves decimal strings and checksum", () => {
    const parsed = backupDocumentSchema.parse(withBackupChecksum(backupWithoutChecksum()));

    expect(parsed.ledgerEvents[0]?.quantity).toBe("1.25");
    expect(parsed.personalTargets[0]?.value).toBe("125.00");
    expect(verifyBackupChecksum(parsed)).toBe(true);
  });

  it("rejects unknown versions, duplicate IDs, and broken relationships", () => {
    const base = withBackupChecksum(backupWithoutChecksum());
    expect(backupDocumentSchema.safeParse({ ...base, unexpected: true }).success).toBe(false);
    expect(backupDocumentSchema.safeParse({ ...base, schemaVersion: "2.0" }).success).toBe(false);

    const duplicate = backupWithoutChecksum();
    duplicate.watchlist[0]!.id = ASSET_ID;
    expect(backupDocumentSchema.safeParse(withBackupChecksum(duplicate)).success).toBe(false);

    const broken = backupWithoutChecksum();
    broken.personalTargets[0]!.assetId = MISSING_ASSET_ID;
    expect(backupDocumentSchema.safeParse(withBackupChecksum(broken)).success).toBe(false);
  });

  it("enforces ordered watchlist and ledger provenance relationships", () => {
    const base = backupWithoutChecksum();
    const watchlistMessages = validationMessages({
      ...base,
      watchlist: [
        { ...base.watchlist[0]!, assetId: MISSING_ASSET_ID, sortOrder: 3 },
        { ...base.watchlist[0]!, id: OTHER_ID, assetId: MISSING_ASSET_ID, sortOrder: 3 },
      ],
    });
    expect(watchlistMessages).toEqual(
      expect.arrayContaining([
        "Referenced asset does not exist.",
        "Watchlist asset is duplicated.",
        "Watchlist order is duplicated.",
        "Watchlist order must be contiguous from zero.",
      ]),
    );

    const ledgerMessages = validationMessages({
      ...base,
      ledgerEvents: [
        {
          ...base.ledgerEvents[0]!,
          assetId: MISSING_ASSET_ID,
          importBatchId: MISSING_BATCH_ID,
        },
        {
          ...base.ledgerEvents[0]!,
          id: OTHER_ID,
          assetId: MISSING_ASSET_ID,
          importBatchId: null,
        },
      ],
    });
    expect(ledgerMessages).toEqual(
      expect.arrayContaining([
        "Referenced asset does not exist.",
        "Referenced import batch does not exist.",
        "CSV import events require import provenance.",
        "Event currency must match the asset native currency.",
        "Event order is duplicated.",
      ]),
    );
  });

  it("enforces representative event and import-batch semantics", () => {
    const event = backupWithoutChecksum().ledgerEvents[0]!;
    expect(
      backupLedgerEventSchema
        .safeParse({
          ...event,
          eventType: "BUY",
          quantity: "0",
          createdAt: LATER_INSTANT,
          updatedAt: INSTANT,
        })
        .error?.issues.map(({ message }) => message),
    ).toEqual(
      expect.arrayContaining([
        "Buy and sell quantities must be greater than zero.",
        "updatedAt must not precede createdAt.",
      ]),
    );
    expect(backupLedgerEventSchema.safeParse({ ...event, fees: "0.01" }).success).toBe(false);

    const batch = backupWithoutChecksum().importBatches[0]!;
    expect(
      backupImportBatchSchema.safeParse({ ...batch, totalRows: 0, acceptedRows: 1 }).error
        ?.issues[0]?.message,
    ).toBe("Import counts cannot exceed totalRows.");
    expect(
      backupImportBatchSchema.safeParse({
        ...batch,
        startedAt: LATER_INSTANT,
        completedAt: INSTANT,
      }).success,
    ).toBe(false);
  });

  it("enforces published collection, byte, UTF-8, JSON, and shape boundaries", () => {
    expect(BACKUP_LIMITS).toEqual({
      maxBytes: 10_485_760,
      assets: 10_000,
      watchlist: 10_000,
      ledgerEvents: 200_000,
      theses: 10_000,
      personalTargets: 50_000,
      importBatches: 10_000,
    });
    expect(() => parseBackupJson(" ".repeat(BACKUP_LIMITS.maxBytes + 1))).toThrowError(
      expect.objectContaining({ code: "BACKUP_TOO_LARGE" }),
    );
    expect(() => parseBackupJson(Uint8Array.of(0xc3, 0x28))).toThrowError(
      expect.objectContaining({ code: "INVALID_UTF8" }),
    );
    expect(() => parseBackupJson("not json")).toThrowError(
      expect.objectContaining({ code: "MALFORMED_JSON" }),
    );
    expect(() => parseBackupDocument({})).toThrowError(
      expect.objectContaining({ code: "INVALID_BACKUP", issues: expect.any(Array) }),
    );
  });

  it("detects tampering while permitting an explicit trusted checksum bypass", () => {
    const document = withBackupChecksum(backupWithoutChecksum());
    const tampered = {
      ...document,
      preferences: { ...document.preferences, theme: "DARK" as const },
    };

    expect(() => parseBackupJson(JSON.stringify(tampered))).toThrowError(
      expect.objectContaining({ code: "CHECKSUM_MISMATCH" }),
    );
    expect(parseBackupDocument(tampered, false).preferences.theme).toBe("DARK");
  });
});

describe("canonical backup checksum and AI context", () => {
  it("canonicalizes JSON deterministically and rejects non-JSON values", () => {
    expect(canonicalizeJson({ z: 1, nested: { b: true, a: null }, a: [2, 1] })).toBe(
      '{"a":[2,1],"nested":{"a":null,"b":true},"z":1}',
    );
    expect(() => canonicalizeJson({ unsafe: undefined })).toThrow(TypeError);
    const cyclic: { self?: unknown } = {};
    cyclic.self = cyclic;
    expect(() => canonicalizeJson(cyclic)).toThrow(TypeError);

    const document = withBackupChecksum(backupWithoutChecksum());
    expect(document.checksumSha256).toBe(computeBackupChecksum(document));
    document.preferences.baseCurrency = "USD";
    expect(verifyBackupChecksum(document)).toBe(false);
  });

  it("accepts classified read-only AI context and rejects mutable or unknown shapes", () => {
    const context = {
      schema: "raz-trader-watchlist-ai-context",
      schemaVersion: "1.0",
      generatedAt: INSTANT,
      readOnly: true,
      disclaimer: "Informational only.",
      watchlist: [],
      positions: [],
      ledgerEvents: [],
      theses: [],
      personalTargets: [],
      cachedQuotes: [],
      cachedNews: [],
      completeness: { marketDataComplete: true, missingAssetIds: [], warnings: [] },
    };

    expect(aiContextDocumentSchema.safeParse(context).success).toBe(true);
    expect(aiContextDocumentSchema.safeParse({ ...context, readOnly: false }).success).toBe(false);
    expect(aiContextDocumentSchema.safeParse({ ...context, mutationOperations: [] }).success).toBe(
      false,
    );
  });
});
