import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { Clock } from "@/application/ports/system";
import { ImportConfirmationService } from "@/application/services/import-confirmation-service";
import { ImportPreviewService } from "@/application/services/import-preview-service";
import type { ImportMode } from "@/domain/imports/import-preview";
import { ImportRepository } from "@/infrastructure/repositories/import-repository";

import { createTestDatabase, type TestDatabase } from "../db/test-database";

export const SAMPLE_IMPORT_PATH = resolve(
  process.cwd(),
  "tests/fixtures/imports/initial-positions.csv",
);
export const SAMPLE_IMPORT_BYTES = readFileSync(SAMPLE_IMPORT_PATH);
export const SAMPLE_IMPORT_CSV = SAMPLE_IMPORT_BYTES.toString("utf8");
export const SAMPLE_IMPORT_SHA256 =
  "03b85d4f46dcb41c9fe0da8b525a1c5d3db78f12ef48158beb0df870a14cad58";
export const IMPORT_INSTANT = "2026-07-14T01:00:00.000Z";

const TOKEN_SECRET = "sample-import-integration-secret-with-at-least-32-bytes";

export const EXPECTED_SAMPLE_ROWS = [
  {
    displaySymbol: "AAPL",
    providerSymbol: "AAPL",
    shares: "42",
    averageCost: "274.07",
    currency: "USD",
    notes: "Long-term core big tech, DCA on dips, no exit target",
  },
  {
    displaySymbol: "AVGO",
    providerSymbol: "AVGO",
    shares: "32",
    averageCost: "365.40",
    currency: "USD",
    notes: "4-week swing on AI networking momentum, target +10% (~402), cut if closes below 340",
  },
  {
    displaySymbol: "BRK.B",
    providerSymbol: "BRK-B",
    shares: "25",
    averageCost: "484.62",
    currency: "USD",
    notes: "Long-term compounder / defensive ballast, hold indefinitely",
  },
  {
    displaySymbol: "GOOG",
    providerSymbol: "GOOG",
    shares: "40",
    averageCost: "337.63",
    currency: "USD",
    notes: "Long-term big tech, DCA position, holding through AI buildout",
  },
  {
    displaySymbol: "IAUM",
    providerSymbol: "IAUM",
    shares: "270",
    averageCost: "45.39",
    currency: "USD",
    notes: "Gold hedge, long-term DCA, keep ~5-10% of portfolio",
  },
  {
    displaySymbol: "IBIT",
    providerSymbol: "IBIT",
    shares: "296",
    averageCost: "41.58",
    currency: "USD",
    notes: "Bitcoin allocation via ETF, long-term DCA, rebalance yearly",
  },
  {
    displaySymbol: "INTC",
    providerSymbol: "INTC",
    shares: "202",
    averageCost: "61.35",
    currency: "USD",
    notes: "4-week swing on foundry turnaround news, target +10% (~67.50), stop below 56",
  },
  {
    displaySymbol: "MSFT",
    providerSymbol: "MSFT",
    shares: "28",
    averageCost: "415.88",
    currency: "USD",
    notes: "Long-term core big tech, DCA, no exit target",
  },
  {
    displaySymbol: "NVDA",
    providerSymbol: "NVDA",
    shares: "70",
    averageCost: "192.35",
    currency: "USD",
    notes:
      "Long-term AI infrastructure holding, DCA on pullbacks, trim only if position exceeds 15% of portfolio",
  },
  {
    displaySymbol: "RGTI",
    providerSymbol: "RGTI",
    shares: "663",
    averageCost: "18.81",
    currency: "USD",
    notes:
      "4-week quantum computing swing, target +10% (~20.70), tight stop at 16.50 - high volatility",
  },
  {
    displaySymbol: "SPCX",
    providerSymbol: "SPCX",
    shares: "10",
    averageCost: "150.30",
    currency: "USD",
    notes: "4-week swing on SpaceX pre-IPO buzz, target +10% (~165), exit on time stop regardless",
  },
  {
    displaySymbol: "TSLA",
    providerSymbol: "TSLA",
    shares: "28",
    averageCost: "400.13",
    currency: "USD",
    notes: "4-week swing into delivery numbers, target +10% (~440), stop below 370",
  },
  {
    displaySymbol: "VOO",
    providerSymbol: "VOO",
    shares: "18",
    averageCost: "74.79",
    currency: "USD",
    notes: "Core S&P 500 ETF, long-term DCA every month, never sell",
  },
  {
    displaySymbol: "ES3",
    providerSymbol: "ES3.SI",
    shares: "100",
    averageCost: "5.432",
    currency: "SGD",
    notes: "STI ETF for SGD exposure, long-term DCA, hold for dividends",
  },
] as const;

export class MutableImportClock implements Clock {
  constructor(public timestampMs = Date.parse(IMPORT_INSTANT)) {}

  now(): Date {
    return new Date(this.timestampMs);
  }

  nowMs(): number {
    return this.timestampMs;
  }

  advance(milliseconds: number): void {
    this.timestampMs += milliseconds;
  }
}

export interface ImportTestHarness {
  readonly database: TestDatabase;
  readonly repository: ImportRepository;
  readonly preview: ImportPreviewService;
  readonly confirm: ImportConfirmationService;
  readonly clock: MutableImportClock;
}

export function createImportTestHarness(): ImportTestHarness {
  const database = createTestDatabase();
  const clock = new MutableImportClock();
  const repository = new ImportRepository(database.client, { now: () => clock.now() });
  return {
    database,
    repository,
    clock,
    preview: new ImportPreviewService({
      positionReader: repository,
      clock,
      tokenSecret: TOKEN_SECRET,
    }),
    confirm: new ImportConfirmationService({
      positionReader: repository,
      commitPort: repository,
      clock,
      tokenSecret: TOKEN_SECRET,
    }),
  };
}

export async function previewAndConfirm(
  harness: ImportTestHarness,
  options: {
    readonly csv?: string;
    readonly mode?: ImportMode;
    readonly resetConfirmed?: boolean;
    readonly fileName?: string;
  } = {},
) {
  const csv = options.csv ?? SAMPLE_IMPORT_CSV;
  const mode = options.mode ?? "ADD_NEW_ONLY";
  const fileName = options.fileName ?? "C:\\private\\initial-positions.csv";
  const preview = await harness.preview.preview({
    csv,
    mode,
    timezone: "Asia/Singapore",
    fileName,
  });
  const result = await harness.confirm.confirm({
    previewToken: preview.previewToken,
    contentSha256: preview.contentSha256,
    csvText: csv,
    mode,
    timezone: "Asia/Singapore",
    fileName,
    resetConfirmed: options.resetConfirmed ?? false,
  });
  return { preview, result };
}

export function sha256(value: Uint8Array): string {
  return createHash("sha256").update(value).digest("hex");
}

export function countRows(database: TestDatabase, table: string): number {
  const allowed = new Set([
    "assets",
    "watchlist_memberships",
    "ledger_events",
    "position_theses",
    "import_batches",
  ]);
  if (!allowed.has(table)) throw new TypeError("Unsupported integration-test table.");
  return (
    database.client.sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as {
      count: number;
    }
  ).count;
}

export function importDomainCounts(database: TestDatabase) {
  return {
    assets: countRows(database, "assets"),
    watchlist: countRows(database, "watchlist_memberships"),
    ledger: countRows(database, "ledger_events"),
    theses: countRows(database, "position_theses"),
    batches: countRows(database, "import_batches"),
  };
}
