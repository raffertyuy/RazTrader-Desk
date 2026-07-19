import { createHash } from "node:crypto";

import type { Page, Route } from "@playwright/test";

import {
  LedgerProjectionError,
  projectLedger,
} from "../../../src/domain/accounting/ledger-projector";

import { fixtureAssetId, installDeterministicAppRoutes } from "./local-app-fixture";

const now = "2026-07-13T08:00:00.000Z";
const changedAt = "2026-07-13T08:01:00.000Z";
const secondAssetId = "33333333-3333-4333-8333-333333333333";

const sampleImportRows = [
  [
    "AAPL",
    "AAPL",
    "42",
    "274.07",
    "USD",
    "us_stock",
    "Long-term core big tech, DCA on dips, no exit target",
  ],
  [
    "AVGO",
    "AVGO",
    "32",
    "365.40",
    "USD",
    "us_stock",
    "4-week swing on AI networking momentum, target +10% (~402), cut if closes below 340",
  ],
  [
    "BRK.B",
    "BRK-B",
    "25",
    "484.62",
    "USD",
    "us_stock",
    "Long-term compounder / defensive ballast, hold indefinitely",
  ],
  [
    "GOOG",
    "GOOG",
    "40",
    "337.63",
    "USD",
    "us_stock",
    "Long-term big tech, DCA position, holding through AI buildout",
  ],
  [
    "IAUM",
    "IAUM",
    "270",
    "45.39",
    "USD",
    "us_stock",
    "Gold hedge, long-term DCA, keep ~5-10% of portfolio",
  ],
  [
    "IBIT",
    "IBIT",
    "296",
    "41.58",
    "USD",
    "us_stock",
    "Bitcoin allocation via ETF, long-term DCA, rebalance yearly",
  ],
  [
    "INTC",
    "INTC",
    "202",
    "61.35",
    "USD",
    "us_stock",
    "4-week swing on foundry turnaround news, target +10% (~67.50), stop below 56",
  ],
  [
    "MSFT",
    "MSFT",
    "28",
    "415.88",
    "USD",
    "us_stock",
    "Long-term core big tech, DCA, no exit target",
  ],
  [
    "NVDA",
    "NVDA",
    "70",
    "192.35",
    "USD",
    "us_stock",
    "Long-term AI infrastructure holding, DCA on pullbacks, trim only if position exceeds 15% of portfolio",
  ],
  [
    "RGTI",
    "RGTI",
    "663",
    "18.81",
    "USD",
    "us_stock",
    "4-week quantum computing swing, target +10% (~20.70), tight stop at 16.50 - high volatility",
  ],
  [
    "SPCX",
    "SPCX",
    "10",
    "150.30",
    "USD",
    "us_stock",
    "4-week swing on SpaceX pre-IPO buzz, target +10% (~165), exit on time stop regardless",
  ],
  [
    "TSLA",
    "TSLA",
    "28",
    "400.13",
    "USD",
    "us_stock",
    "4-week swing into delivery numbers, target +10% (~440), stop below 370",
  ],
  [
    "VOO",
    "VOO",
    "18",
    "74.79",
    "USD",
    "us_stock",
    "Core S&P 500 ETF, long-term DCA every month, never sell",
  ],
  [
    "ES3",
    "ES3.SI",
    "100",
    "5.432",
    "SGD",
    "sg_stock",
    "STI ETF for SGD exposure, long-term DCA, hold for dividends",
  ],
] as const;

interface FixtureAsset {
  readonly id: string;
  readonly provider: "FIXTURE";
  readonly providerSymbol: string;
  readonly displaySymbol: string;
  readonly name: string;
  readonly assetType: "US_STOCK" | "US_ETF" | "SG_STOCK" | "SG_ETF" | "FOREX";
  readonly exchangeCode: string;
  readonly exchangeName: string;
  readonly exchangeTimezone: string;
  readonly nativeCurrency: string;
  readonly enrichmentStatus: "RESOLVED";
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

interface FixtureLedgerEvent {
  readonly id: string;
  readonly assetId: string;
  eventType: "BUY" | "SELL" | "POSITION_SNAPSHOT";
  quantity: string;
  unitPrice: string | null;
  averageUnitCost: string | null;
  currency: string;
  fees: string;
  effectiveAt: string;
  readonly stableOrder: number;
  noteMarkdown: string | null;
  readonly classification: "USER_ENTERED";
  readonly importBatchId: null;
  realizedResult: string | null;
  audit: FixtureLedgerAudit;
  readonly createdAt: string;
  updatedAt: string;
  version: number;
}

interface FixtureLedgerAudit {
  readonly quantityBefore: string;
  readonly quantityChange: string;
  readonly quantityAfter: string;
  readonly costBasisBefore: string;
  readonly costBasisChange: string;
  readonly costBasisAfter: string;
  readonly averageCostBefore: string;
  readonly averageCostAfter: string;
  readonly netProceeds: string | null;
  readonly soldCostBasis: string | null;
  readonly realizedChange: string;
  readonly realizedAfter: string;
}

interface FixtureTarget {
  readonly id: string;
  readonly assetId: string;
  value: string;
  currency: string;
  targetAt: string | null;
  horizon: string | null;
  status: "ACTIVE" | "MET" | "CANCELLED";
  notesMarkdown: string | null;
  readonly classification: "USER_ENTERED";
  readonly createdAt: string;
  updatedAt: string;
  version: number;
}

interface FixtureThesis {
  readonly id: string;
  readonly assetId: string;
  entryRationaleMarkdown: string | null;
  fundamentalThesisMarkdown: string | null;
  technicalSetupMarkdown: string | null;
  risksMarkdown: string | null;
  intendedHoldingPeriod: string | null;
  exitConditionsMarkdown: string | null;
  invalidationConditionsMarkdown: string | null;
  reviewDate: string | null;
  readonly classification: "USER_ENTERED";
  readonly createdAt: string;
  updatedAt: string;
  version: number;
}

interface FixturePreferences {
  baseCurrency: string;
  theme: "LIGHT" | "DARK" | "SYSTEM";
  timezone: string;
  selectedRefreshSeconds: number;
  watchlistRefreshSeconds: number;
  updatedAt: string;
  version: number;
}

interface PendingImportPreview {
  readonly contentSha256: string;
  readonly safeFileName: string | null;
  readonly mode: "ADD_NEW_ONLY" | "RESET_MATCHING";
  readonly dataRowCount: number;
  readonly createCount: number;
  readonly skipCount: number;
  readonly resetCount: number;
  readonly invalidCount: number;
  readonly canConfirm: boolean;
  readonly rows: readonly Readonly<Record<string, unknown>>[];
  readonly issues: readonly Readonly<Record<string, unknown>>[];
}

export interface RecordedFixtureRequest {
  readonly method: string;
  readonly pathname: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

export interface FunctionalAppFixture {
  readonly requests: readonly RecordedFixtureRequest[];
  readonly ledgerEvents: () => readonly FixtureLedgerEvent[];
  readonly personalTargets: () => readonly FixtureTarget[];
  readonly preferences: () => Readonly<FixturePreferences>;
  readonly watchlistSymbols: () => readonly string[];
}

const microsoft: FixtureAsset = {
  id: fixtureAssetId,
  provider: "FIXTURE",
  providerSymbol: "MSFT",
  displaySymbol: "MSFT",
  name: "Microsoft Corporation",
  assetType: "US_STOCK",
  exchangeCode: "NMS",
  exchangeName: "Nasdaq Global Select Market",
  exchangeTimezone: "America/New_York",
  nativeCurrency: "USD",
  enrichmentStatus: "RESOLVED",
  createdAt: now,
  updatedAt: now,
  version: 1,
};

const apple: FixtureAsset = {
  id: secondAssetId,
  provider: "FIXTURE",
  providerSymbol: "AAPL",
  displaySymbol: "AAPL",
  name: "Apple Inc.",
  assetType: "US_STOCK",
  exchangeCode: "NMS",
  exchangeName: "Nasdaq Global Select Market",
  exchangeTimezone: "America/New_York",
  nativeCurrency: "USD",
  enrichmentStatus: "RESOLVED",
  createdAt: now,
  updatedAt: now,
  version: 1,
};

function fixtureAsset(
  sequence: number,
  input: Readonly<
    Pick<
      FixtureAsset,
      | "providerSymbol"
      | "displaySymbol"
      | "name"
      | "assetType"
      | "exchangeCode"
      | "exchangeName"
      | "exchangeTimezone"
      | "nativeCurrency"
    >
  >,
): FixtureAsset {
  return {
    id: `10000000-0000-4000-8000-${String(sequence).padStart(12, "0")}`,
    provider: "FIXTURE",
    ...input,
    enrichmentStatus: "RESOLVED",
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
}

const denseWatchlistAssets: readonly FixtureAsset[] = [
  microsoft,
  fixtureAsset(1, {
    providerSymbol: "NVDA",
    displaySymbol: "NVDA",
    name: "NVIDIA Corporation",
    assetType: "US_STOCK",
    exchangeCode: "NMS",
    exchangeName: "Nasdaq Global Select Market",
    exchangeTimezone: "America/New_York",
    nativeCurrency: "USD",
  }),
  fixtureAsset(2, {
    providerSymbol: "BRK-B",
    displaySymbol: "BRK.B",
    name: "Berkshire Hathaway Inc. Class B",
    assetType: "US_STOCK",
    exchangeCode: "NYQ",
    exchangeName: "New York Stock Exchange",
    exchangeTimezone: "America/New_York",
    nativeCurrency: "USD",
  }),
  fixtureAsset(3, {
    providerSymbol: "TSLA",
    displaySymbol: "TSLA",
    name: "Tesla, Inc.",
    assetType: "US_STOCK",
    exchangeCode: "NMS",
    exchangeName: "Nasdaq Global Select Market",
    exchangeTimezone: "America/New_York",
    nativeCurrency: "USD",
  }),
  fixtureAsset(4, {
    providerSymbol: "VOO",
    displaySymbol: "VOO",
    name: "Vanguard S&P 500 ETF",
    assetType: "US_ETF",
    exchangeCode: "PCX",
    exchangeName: "NYSE Arca",
    exchangeTimezone: "America/New_York",
    nativeCurrency: "USD",
  }),
  fixtureAsset(5, {
    providerSymbol: "IAUM",
    displaySymbol: "IAUM",
    name: "iShares Gold Trust Micro ETF",
    assetType: "US_ETF",
    exchangeCode: "PCX",
    exchangeName: "NYSE Arca",
    exchangeTimezone: "America/New_York",
    nativeCurrency: "USD",
  }),
  fixtureAsset(6, {
    providerSymbol: "RGTI",
    displaySymbol: "RGTI",
    name: "Rigetti Computing, Inc.",
    assetType: "US_STOCK",
    exchangeCode: "NCM",
    exchangeName: "Nasdaq Capital Market",
    exchangeTimezone: "America/New_York",
    nativeCurrency: "USD",
  }),
  fixtureAsset(7, {
    providerSymbol: "ES3.SI",
    displaySymbol: "ES3",
    name: "SPDR Straits Times Index ETF",
    assetType: "SG_ETF",
    exchangeCode: "SES",
    exchangeName: "Singapore Exchange",
    exchangeTimezone: "Asia/Singapore",
    nativeCurrency: "SGD",
  }),
  fixtureAsset(8, {
    providerSymbol: "D05.SI",
    displaySymbol: "D05",
    name: "DBS Group Holdings Ltd",
    assetType: "SG_STOCK",
    exchangeCode: "SES",
    exchangeName: "Singapore Exchange",
    exchangeTimezone: "Asia/Singapore",
    nativeCurrency: "SGD",
  }),
  fixtureAsset(9, {
    providerSymbol: "CFA.SI",
    displaySymbol: "CFA",
    name: "Nikko AM Singapore STI ETF",
    assetType: "SG_ETF",
    exchangeCode: "SES",
    exchangeName: "Singapore Exchange",
    exchangeTimezone: "Asia/Singapore",
    nativeCurrency: "SGD",
  }),
  fixtureAsset(10, {
    providerSymbol: "S68.SI",
    displaySymbol: "S68",
    name: "Singapore Exchange Limited",
    assetType: "SG_STOCK",
    exchangeCode: "SES",
    exchangeName: "Singapore Exchange",
    exchangeTimezone: "Asia/Singapore",
    nativeCurrency: "SGD",
  }),
  fixtureAsset(11, {
    providerSymbol: "USDSGD=X",
    displaySymbol: "USD/SGD",
    name: "US Dollar / Singapore Dollar",
    assetType: "FOREX",
    exchangeCode: "CCY",
    exchangeName: "Currencies",
    exchangeTimezone: "UTC",
    nativeCurrency: "SGD",
  }),
  fixtureAsset(12, {
    providerSymbol: "EURUSD=X",
    displaySymbol: "EUR/USD",
    name: "Euro / US Dollar",
    assetType: "FOREX",
    exchangeCode: "CCY",
    exchangeName: "Currencies",
    exchangeTimezone: "UTC",
    nativeCurrency: "USD",
  }),
  fixtureAsset(13, {
    providerSymbol: "SPY",
    displaySymbol: "SPY",
    name: "SPDR S&P 500 ETF Trust — unavailable quote example",
    assetType: "US_ETF",
    exchangeCode: "PCX",
    exchangeName: "NYSE Arca",
    exchangeTimezone: "America/New_York",
    nativeCurrency: "USD",
  }),
] as const;

function responseEnvelope(data: unknown) {
  return {
    data,
    meta: {
      requestId: "22222222-2222-4222-8222-222222222222",
      generatedAt: now,
    },
  };
}

type FixtureFreshness = "FRESH" | "CACHED" | "STALE" | "UNAVAILABLE";
type FixtureSession =
  "PRE_MARKET" | "REGULAR" | "POST_MARKET" | "CLOSED" | "FOREX_WEEKDAY" | "UNKNOWN";

function cacheMetadata(state: FixtureFreshness = "FRESH", session: FixtureSession = "REGULAR") {
  const unavailable = state === "UNAVAILABLE";
  const stale = state === "STALE";
  return {
    provider: "FIXTURE",
    sourceLabel: stale
      ? "Recorded fixture · persisted local cache"
      : unavailable
        ? "Recorded fixture · no successful quote"
        : "Recorded fixture",
    sourceTimestamp: unavailable ? null : now,
    retrievedAt: now,
    lastSuccessfulAt: unavailable ? null : now,
    freshUntil: stale || unavailable ? null : "2026-07-13T08:05:00.000Z",
    staleSince: stale ? "2026-07-13T08:05:00.000Z" : null,
    state,
    session,
    ageSeconds: unavailable ? null : stale ? 7_200 : state === "CACHED" ? 600 : 0,
    revalidating: false,
    lastError:
      stale || unavailable
        ? {
            code: "NETWORK",
            message: "Provider unavailable; retained only eligible local evidence.",
            retryable: true,
            occurredAt: now,
          }
        : null,
  } as const;
}

function quoteFor(asset: FixtureAsset) {
  const appleQuote = asset.id === secondAssetId;
  const unavailable = asset.displaySymbol === "SPY";
  const stale = asset.displaySymbol === "CFA";
  const cached = asset.displaySymbol === "RGTI";
  const session: FixtureSession =
    asset.assetType === "FOREX"
      ? "FOREX_WEEKDAY"
      : asset.assetType.startsWith("SG_")
        ? "CLOSED"
        : asset.displaySymbol === "TSLA"
          ? "POST_MARKET"
          : asset.displaySymbol === "NVDA"
            ? "PRE_MARKET"
            : "REGULAR";
  const freshness: FixtureFreshness = unavailable
    ? "UNAVAILABLE"
    : stale
      ? "STALE"
      : cached
        ? "CACHED"
        : "FRESH";
  const ordinal = Math.max(
    1,
    denseWatchlistAssets.findIndex((candidate) => candidate.id === asset.id) + 1,
  );
  const price =
    asset.nativeCurrency === "SGD" ? (1.25 + ordinal * 0.37).toFixed(3) : `${80 + ordinal * 23}.37`;
  const negative = ordinal % 3 === 0;
  const change = negative ? `-${(ordinal * 0.17).toFixed(2)}` : (ordinal * 0.21).toFixed(2);
  const changePercent = negative ? `-${(ordinal * 0.13).toFixed(2)}` : (ordinal * 0.16).toFixed(2);
  const extended =
    asset.displaySymbol === "TSLA" || asset.displaySymbol === "NVDA"
      ? {
          session:
            asset.displaySymbol === "TSLA" ? ("POST_MARKET" as const) : ("PRE_MARKET" as const),
          price: asset.displaySymbol === "TSLA" ? "331.22" : "184.51",
          change: asset.displaySymbol === "TSLA" ? "-2.15" : "1.84",
          changePercent: asset.displaySymbol === "TSLA" ? "-0.65" : "1.01",
          comparedWith:
            asset.displaySymbol === "TSLA"
              ? ("REGULAR_CLOSE" as const)
              : ("REGULAR_PREVIOUS_CLOSE" as const),
          timestamp: now,
        }
      : null;

  return {
    data: unavailable
      ? null
      : {
          currency: asset.nativeCurrency,
          regularMarketPrice: appleQuote
            ? "212.49"
            : asset.id === fixtureAssetId
              ? "448.37"
              : price,
          regularMarketPreviousClose: appleQuote
            ? "210.10"
            : asset.id === fixtureAssetId
              ? "445.11"
              : price,
          regularMarketOpen: appleQuote ? "210.50" : asset.id === fixtureAssetId ? "446.2" : price,
          regularMarketDayLow: appleQuote
            ? "209.70"
            : asset.id === fixtureAssetId
              ? "443.9"
              : price,
          regularMarketDayHigh: appleQuote
            ? "213.20"
            : asset.id === fixtureAssetId
              ? "449.2"
              : price,
          regularMarketVolume:
            asset.assetType === "FOREX"
              ? null
              : asset.displaySymbol === "BRK.B"
                ? "123456789012345678901234567890"
                : `${2_000_000 + ordinal * 125_000}`,
          regularMarketChange: appleQuote ? "2.39" : asset.id === fixtureAssetId ? "3.26" : change,
          regularMarketChangePercent: appleQuote
            ? "1.14"
            : asset.id === fixtureAssetId
              ? "0.73"
              : changePercent,
          regularMarketTime: now,
          extended,
        },
    cache: cacheMetadata(freshness, unavailable ? "UNKNOWN" : session),
  };
}

function stringValue(body: Readonly<Record<string, unknown>>, key: string, fallback = ""): string {
  const value = body[key];
  return typeof value === "string" ? value : fallback;
}

function nullableString(body: Readonly<Record<string, unknown>>, key: string): string | null {
  const value = body[key];
  return typeof value === "string" ? value : null;
}

function recordBody(request: ReturnType<Route["request"]>): unknown {
  if (!request.headers()["content-type"]?.includes("application/json")) return null;
  try {
    return request.postDataJSON() as unknown;
  } catch {
    return null;
  }
}

async function fulfill(route: Route, data: unknown, etag?: string): Promise<void> {
  await route.fulfill({
    status: 200,
    contentType: "application/json; charset=utf-8",
    headers: {
      "cache-control": "no-store",
      "x-raz-e2e-fixture": "functional",
      ...(etag === undefined ? {} : { etag }),
    },
    body: JSON.stringify(responseEnvelope(data)),
  });
}

async function fulfillError(
  route: Route,
  status: number,
  code: string,
  message: string,
): Promise<void> {
  await route.fulfill({
    status,
    contentType: "application/json; charset=utf-8",
    headers: {
      "cache-control": "no-store",
      "x-raz-e2e-fixture": "functional",
    },
    body: JSON.stringify({
      error: {
        code,
        message,
        status,
        requestId: "22222222-2222-4222-8222-222222222222",
        retryable: false,
        retryAfterSeconds: null,
        issues: [],
      },
    }),
  });
}

function importPreview(
  csvText: string,
  safeFileName: string | null,
  mode: "ADD_NEW_ONLY" | "RESET_MATCHING",
  sampleAlreadyImported: boolean,
): PendingImportPreview {
  const contentSha256 = createHash("sha256").update(csvText).digest("hex");
  const invalid = csvText.includes("-1,not-a-price") || !csvText.startsWith("symbol,shares,");
  if (invalid) {
    const issue = {
      code: "INVALID_DECIMAL",
      message: "Shares and average cost must be non-negative decimal text.",
      row: 2,
      field: "shares",
      severity: "ERROR",
    } as const;
    return {
      contentSha256,
      safeFileName,
      mode,
      dataRowCount: 1,
      createCount: 0,
      skipCount: 0,
      resetCount: 0,
      invalidCount: 1,
      canConfirm: false,
      rows: [
        {
          rowNumber: 2,
          originalSymbol: "BROKEN",
          canonicalSymbol: null,
          shares: null,
          averageCost: null,
          effectiveAt: null,
          effectiveAtOrigin: "CONFIRMATION_TIME",
          currency: null,
          currencyOrigin: "PENDING",
          assetType: null,
          notesPreview: "Invalid row must never be confirmed",
          decision: "INVALID",
          issues: [issue],
        },
      ],
      issues: [issue],
    };
  }

  const reset = mode === "RESET_MATCHING";
  const skip = !reset && sampleAlreadyImported;
  const decision = reset ? "RESET" : skip ? "SKIP_EXISTING" : "CREATE";
  return {
    contentSha256,
    safeFileName,
    mode,
    dataRowCount: sampleImportRows.length,
    createCount: reset || skip ? 0 : sampleImportRows.length,
    skipCount: skip ? sampleImportRows.length : 0,
    resetCount: reset ? sampleImportRows.length : 0,
    invalidCount: 0,
    canConfirm: true,
    rows: sampleImportRows.map(
      (
        [originalSymbol, canonicalSymbol, shares, averageCost, currency, assetType, notes],
        index,
      ) => ({
        rowNumber: index + 2,
        originalSymbol,
        canonicalSymbol,
        shares,
        averageCost,
        effectiveAt: null,
        effectiveAtOrigin: "CONFIRMATION_TIME",
        currency,
        currencyOrigin: "INFERRED",
        assetType,
        notesPreview: notes,
        decision,
        issues: [],
      }),
    ),
    issues: [],
  };
}

export interface FunctionalFixtureOptions {
  readonly incompleteFx?: boolean;
  readonly unavailablePosition?: boolean;
  readonly emptyWatchlist?: boolean;
  readonly emptyPortfolio?: boolean;
  readonly responseDelayMs?: number;
  readonly responseDelayByAssetId?: Readonly<Record<string, number>>;
}

const maxFixtureDelayMs = 5_000;

function boundedDelay(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 0;
  return Math.min(maxFixtureDelayMs, Math.max(0, Math.trunc(value)));
}

function assetIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/api\/v1\/(?:assets|positions)\/([^/]+)/);
  return match?.[1] === undefined ? null : decodeURIComponent(match[1]);
}

async function waitForFixtureResponse(
  pathname: string,
  options: FunctionalFixtureOptions,
): Promise<void> {
  const assetId = assetIdFromPath(pathname);
  const delay = boundedDelay(
    (assetId === null ? undefined : options.responseDelayByAssetId?.[assetId]) ??
      options.responseDelayMs,
  );
  if (delay === 0) return;
  await new Promise<void>((resolve) => {
    setTimeout(resolve, delay);
  });
}

const densePositionValues = [
  {
    assetIndex: 0,
    quantity: "10",
    averageUnitCost: "400",
    costBasis: "4000",
    realizedResult: "125",
    marketValue: "4483.7",
    unrealizedResult: "483.7",
    unrealizedResultPercent: "12.0925",
    dailyMovement: "32.6",
  },
  {
    assetIndex: 1,
    quantity: "24",
    averageUnitCost: "155.25",
    costBasis: "3726",
    realizedResult: "48.1",
    marketValue: "4032.88",
    unrealizedResult: "306.88",
    unrealizedResultPercent: "8.2362",
    dailyMovement: "-18.72",
  },
  {
    assetIndex: 2,
    quantity: "7",
    averageUnitCost: "468.4",
    costBasis: "3278.8",
    realizedResult: "0",
    marketValue: "3311.59",
    unrealizedResult: "32.79",
    unrealizedResultPercent: "1.0001",
    dailyMovement: "7.14",
  },
  {
    assetIndex: 3,
    quantity: "12",
    averageUnitCost: "346.1",
    costBasis: "4153.2",
    realizedResult: "-62.5",
    marketValue: "4144.44",
    unrealizedResult: "-8.76",
    unrealizedResultPercent: "-0.2109",
    dailyMovement: "-25.8",
  },
  {
    assetIndex: 4,
    quantity: "9",
    averageUnitCost: "572.8",
    costBasis: "5155.2",
    realizedResult: "14.2",
    marketValue: "5196.33",
    unrealizedResult: "41.13",
    unrealizedResultPercent: "0.7978",
    dailyMovement: "11.34",
  },
  {
    assetIndex: 8,
    quantity: "300",
    averageUnitCost: "3.28",
    costBasis: "984",
    realizedResult: "38.4",
    marketValue: "1263",
    unrealizedResult: "279",
    unrealizedResultPercent: "28.3537",
    dailyMovement: "3",
  },
  {
    assetIndex: 9,
    quantity: "80",
    averageUnitCost: "41.2",
    costBasis: "3296",
    realizedResult: "112",
    marketValue: "3664.8",
    unrealizedResult: "368.8",
    unrealizedResultPercent: "11.1893",
    dailyMovement: "8.8",
  },
  {
    assetIndex: 10,
    quantity: "120",
    averageUnitCost: "12.1",
    costBasis: "1452",
    realizedResult: "9.6",
    marketValue: "1549.2",
    unrealizedResult: "97.2",
    unrealizedResultPercent: "6.6942",
    dailyMovement: "-2.4",
  },
] as const;

function densePortfolio(options: FunctionalFixtureOptions, baseCurrency = "SGD") {
  if (options.emptyPortfolio === true) {
    return {
      positions: [],
      nativeSubtotals: [],
      baseAggregate: {
        baseCurrency,
        marketValue: "0",
        costBasis: "0",
        unrealizedResult: "0",
        realizedResult: "0",
        dailyMovement: "0",
        complete: true,
        missingCurrencies: [],
        conversions: [],
      },
      version: 1,
      calculatedAt: now,
    };
  }
  const positions = densePositionValues.map((values) => {
    const asset =
      options.unavailablePosition === true && values.assetIndex === 4
        ? denseWatchlistAssets[13]!
        : denseWatchlistAssets[values.assetIndex]!;
    const quote = quoteFor(asset);
    const unavailable = quote.data === null;
    return {
      asset,
      quantity: values.quantity,
      averageUnitCost: values.averageUnitCost,
      costBasis: values.costBasis,
      realizedResult: values.realizedResult,
      currentPrice: quote.data?.regularMarketPrice ?? null,
      marketValue: unavailable ? null : values.marketValue,
      unrealizedResult: unavailable ? null : values.unrealizedResult,
      unrealizedResultPercent: unavailable ? null : values.unrealizedResultPercent,
      dailyMovement: unavailable ? null : values.dailyMovement,
      currency: asset.nativeCurrency,
      quote,
      ledgerVersion: 1,
    };
  });

  const usdConversion = {
    fromCurrency: "SGD",
    toCurrency: "USD",
    providerSymbol: "USDSGD=X",
    rate: "0.74074074074074074074074074074074074074074074074074",
    direction: "INVERTED" as const,
    sourceTimestamp: now,
    cache: cacheMetadata("FRESH", "FOREX_WEEKDAY"),
  };
  const usdBaseAggregate = options.incompleteFx
    ? {
        baseCurrency: "USD",
        marketValue: null,
        costBasis: null,
        unrealizedResult: null,
        realizedResult: null,
        dailyMovement: null,
        complete: false,
        missingCurrencies: ["SGD"],
        conversions: [],
      }
    : options.unavailablePosition === true
      ? {
          baseCurrency: "USD",
          marketValue: null,
          costBasis: "24559.125925925925925925925925925925925925925925926",
          unrealizedResult: null,
          realizedResult: "243.31851851851851851851851851851851851851851851852",
          dailyMovement: null,
          complete: false,
          missingCurrencies: [],
          conversions: [usdConversion],
        }
      : {
          baseCurrency: "USD",
          marketValue: "25966.717777777777777777777777777777777777777777778",
          costBasis: "24559.125925925925925925925925925925925925925925926",
          unrealizedResult: "1407.5918518518518518518518518518518518518518518518",
          realizedResult: "243.31851851851851851851851851851851851851851851852",
          dailyMovement: "13.522962962962962962962962962962962962962962962963",
          complete: true,
          missingCurrencies: [],
          conversions: [usdConversion],
        };

  return {
    positions,
    nativeSubtotals: [
      {
        currency: "USD",
        marketValue: options.unavailablePosition === true ? null : "21168.94",
        costBasis: "20313.2",
        unrealizedResult: options.unavailablePosition === true ? null : "855.74",
        realizedResult: "124.8",
        dailyMovement: options.unavailablePosition === true ? null : "6.56",
        complete: options.unavailablePosition !== true,
      },
      {
        currency: "SGD",
        marketValue: "6477",
        costBasis: "5732",
        unrealizedResult: "745",
        realizedResult: "160",
        dailyMovement: "9.4",
        complete: true,
      },
    ],
    baseAggregate:
      baseCurrency === "USD"
        ? usdBaseAggregate
        : options.incompleteFx
          ? {
              baseCurrency: "SGD",
              marketValue: null,
              costBasis: null,
              unrealizedResult: null,
              realizedResult: null,
              dailyMovement: null,
              complete: false,
              missingCurrencies: ["USD"],
              conversions: [],
            }
          : options.unavailablePosition === true
            ? {
                baseCurrency: "SGD",
                marketValue: null,
                costBasis: "33154.82",
                unrealizedResult: null,
                realizedResult: "328.48",
                dailyMovement: null,
                complete: false,
                missingCurrencies: [],
                conversions: [
                  {
                    fromCurrency: "USD",
                    toCurrency: "SGD",
                    providerSymbol: "USDSGD=X",
                    rate: "1.35",
                    direction: "DIRECT",
                    sourceTimestamp: now,
                    cache: cacheMetadata("FRESH", "FOREX_WEEKDAY"),
                  },
                ],
              }
            : {
                baseCurrency: "SGD",
                marketValue: "35054.069",
                costBasis: "33154.82",
                unrealizedResult: "1899.249",
                realizedResult: "328.48",
                dailyMovement: "18.256",
                complete: true,
                missingCurrencies: [],
                conversions: [
                  {
                    fromCurrency: "USD",
                    toCurrency: "SGD",
                    providerSymbol: "USDSGD=X",
                    rate: "1.35",
                    direction: "DIRECT",
                    sourceTimestamp: now,
                    cache: cacheMetadata("FRESH", "FOREX_WEEKDAY"),
                  },
                ],
              },
    version: 1,
    calculatedAt: now,
  };
}

function researchDetail(asset: FixtureAsset) {
  const quote = quoteFor(asset);
  const quoteData = quote.data;
  const unavailable = quoteData === null;
  const primary = asset.id === fixtureAssetId;
  const longValue = asset.displaySymbol === "BRK.B";
  return {
    asset,
    quote,
    fundamentals: {
      data:
        quoteData === null
          ? null
          : {
              currency: asset.nativeCurrency,
              open: quoteData.regularMarketOpen,
              previousClose: quoteData.regularMarketPreviousClose,
              dayLow: quoteData.regularMarketDayLow,
              dayHigh: quoteData.regularMarketDayHigh,
              fiftyTwoWeekLow: primary ? "344.77" : "95.123",
              fiftyTwoWeekHigh: primary ? "468.35" : "650.987",
              volume: quoteData.regularMarketVolume,
              averageVolume: longValue ? "98765432109876543210987654321" : "22600000",
              marketCapitalization: longValue
                ? "123456789012345678901234567890.1234"
                : "3330000000000",
              trailingPe: "36.7",
              forwardPe: "31.2",
              trailingEps: "12.22",
              forwardEps: "14.31",
              dividendRate: asset.assetType === "FOREX" ? null : "3.32",
              dividendYield: asset.assetType === "FOREX" ? null : "0.74",
              exDividendDate: asset.assetType === "FOREX" ? null : "2026-08-20T00:00:00.000Z",
            },
      cache: quote.cache,
    },
    analystTarget: {
      data:
        unavailable || asset.assetType === "FOREX"
          ? null
          : {
              currency: asset.nativeCurrency,
              low: primary ? "390" : "90",
              mean: primary ? "505" : "125",
              median: primary ? "500" : "121",
              high: primary ? "600" : "175",
              analystCount: primary ? 42 : 27,
              source: "Recorded fixture",
              asOf: now,
              horizon: "12 months",
            },
      cache: quote.cache,
    },
    earnings: {
      events:
        unavailable || asset.assetType === "FOREX"
          ? []
          : [{ date: "2026-07-28T20:00:00.000Z", isEstimate: true }],
      cache: quote.cache,
    },
    dividends: {
      events:
        unavailable || asset.assetType === "FOREX"
          ? []
          : [
              {
                id: `${asset.id}-dividend-2026-q2`,
                exDate: "2026-05-21T00:00:00.000Z",
                paymentDate: "2026-06-11T00:00:00.000Z",
                amount: "0.83",
                currency: asset.nativeCurrency,
              },
            ],
      annualTotals:
        unavailable || asset.assetType === "FOREX"
          ? []
          : [
              {
                year: 2026,
                amount: "1.66",
                currency: asset.nativeCurrency,
                classification: "CALCULATED" as const,
              },
            ],
      recordedYearCount: unavailable || asset.assetType === "FOREX" ? 0 : 1,
      consecutivePaymentYears: unavailable || asset.assetType === "FOREX" ? 0 : 1,
      cache: quote.cache,
    },
  };
}

function researchChart(asset: FixtureAsset) {
  const quote = quoteFor(asset);
  const ordinal = Math.max(
    1,
    denseWatchlistAssets.findIndex((candidate) => candidate.id === asset.id) + 1,
  );
  const bars =
    quote.data === null
      ? []
      : Array.from({ length: 60 }, (_, index) => {
          const open = asset.id === fixtureAssetId ? 390 + index : 70 + ordinal * 20 + index;
          return {
            time: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
            open: open.toString(),
            high: (open + 4).toString(),
            low: (open - 3).toString(),
            close: (open + 2).toString(),
            adjustedClose: (open + 2).toString(),
            volume: (2_000_000 + ordinal * 125_000 + index * 10_000).toString(),
          };
        });
  const detail = researchDetail(asset);
  return {
    assetId: asset.id,
    currency: asset.nativeCurrency,
    exchangeTimezone: asset.exchangeTimezone,
    range: "ONE_YEAR",
    interval: "1d",
    priceBasis: "RAW",
    bars,
    dividends: detail.dividends.events,
    splits: [],
    cache: quote.cache,
  };
}

export async function installFunctionalAppRoutes(
  page: Page,
  options: FunctionalFixtureOptions = {},
): Promise<FunctionalAppFixture> {
  await installDeterministicAppRoutes(page);

  const requests: RecordedFixtureRequest[] = [];
  const knownAssets = new Map<string, FixtureAsset>(
    [...denseWatchlistAssets, apple].map((asset) => [asset.id, asset] as const),
  );
  let watchlistAssets: FixtureAsset[] = options.emptyWatchlist ? [] : [...denseWatchlistAssets];
  let watchlistVersion = 1;
  let ledgerVersion = 1;
  let targetVersion = 1;
  let thesisVersion = 0;
  let preferences: FixturePreferences = {
    baseCurrency: "SGD",
    theme: "SYSTEM",
    timezone: "Asia/Singapore",
    selectedRefreshSeconds: 60,
    watchlistRefreshSeconds: 300,
    updatedAt: now,
    version: 1,
  };
  const ledgerEvents: FixtureLedgerEvent[] = [
    {
      id: "44444444-4444-4444-8444-444444444444",
      assetId: fixtureAssetId,
      eventType: "POSITION_SNAPSHOT",
      quantity: "10",
      unitPrice: null,
      averageUnitCost: "400",
      currency: "USD",
      fees: "0",
      effectiveAt: "2026-01-02T09:00:00.000Z",
      stableOrder: 1,
      noteMarkdown: "Opening position snapshot",
      classification: "USER_ENTERED",
      importBatchId: null,
      realizedResult: null,
      audit: {
        quantityBefore: "0",
        quantityChange: "10",
        quantityAfter: "10",
        costBasisBefore: "0",
        costBasisChange: "4000",
        costBasisAfter: "4000",
        averageCostBefore: "0",
        averageCostAfter: "400",
        netProceeds: null,
        soldCostBasis: null,
        realizedChange: "0",
        realizedAfter: "0",
      },
      createdAt: now,
      updatedAt: now,
      version: 1,
    },
  ];
  const refreshLedgerAudits = () => {
    const projection = projectLedger(
      ledgerEvents.map((event) => ({
        id: event.id,
        assetId: event.assetId,
        eventType: event.eventType,
        eventOrder: event.stableOrder,
        effectiveAt: event.effectiveAt,
        quantity: event.quantity,
        unitPrice: event.averageUnitCost ?? event.unitPrice ?? "0",
        currency: event.currency,
        fees: event.fees,
      })),
    );
    const byId = new Map(projection.audit.map((audit) => [audit.eventId, audit]));
    for (const event of ledgerEvents) {
      const audit = byId.get(event.id);
      if (audit === undefined) throw new Error("Fixture ledger audit projection is incomplete.");
      event.audit = {
        quantityBefore: audit.quantityBefore,
        quantityChange: audit.quantityChange,
        quantityAfter: audit.quantityAfter,
        costBasisBefore: audit.costBasisBefore,
        costBasisChange: audit.costBasisChange,
        costBasisAfter: audit.costBasisAfter,
        averageCostBefore: audit.averageCostBefore,
        averageCostAfter: audit.averageCostAfter,
        netProceeds: audit.netProceeds,
        soldCostBasis: audit.soldCostBasis,
        realizedChange: audit.realizedChange,
        realizedAfter: audit.realizedAfter,
      };
      event.realizedResult = event.eventType === "SELL" ? audit.realizedChange : null;
    }
  };
  refreshLedgerAudits();
  const targets: FixtureTarget[] = [];
  let thesis: FixtureThesis | null = null;
  let sampleAlreadyImported = false;
  let pendingImportPreview: PendingImportPreview | null = null;

  const watchlistSnapshot = () => ({
    items: watchlistAssets.map((asset, order) => ({
      membershipId: asset.id,
      asset,
      order,
      addedAt: now,
      quote: quoteFor(asset),
    })),
    version: watchlistVersion,
    updatedAt: watchlistVersion === 1 ? now : changedAt,
  });

  const ledgerEtag = () => `"ledger-${ledgerVersion}"`;
  const targetEtag = () => `"targets-${targetVersion}"`;
  const thesisEtag = () => (thesis === null ? '"thesis-empty"' : `"thesis-${thesisVersion}"`);
  const watchlistEtag = () => `"watchlist-${watchlistVersion}"`;
  const portfolioSnapshot = () => densePortfolio(options, preferences.baseCurrency);

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const { pathname } = url;
    const body = recordBody(request);
    requests.push({
      method: request.method(),
      pathname,
      headers: await request.allHeaders(),
      body,
    });

    if (request.method() === "GET") {
      await waitForFixtureResponse(pathname, options);
    }

    if (request.method() === "GET" && pathname === "/api/v1/preferences") {
      await fulfill(route, preferences, `"preferences-${preferences.version}"`);
      return;
    }
    if (request.method() === "PATCH" && pathname === "/api/v1/preferences") {
      const update = (body ?? {}) as Readonly<Record<string, unknown>>;
      preferences = {
        baseCurrency: stringValue(update, "baseCurrency", preferences.baseCurrency),
        theme: stringValue(update, "theme", preferences.theme) as FixturePreferences["theme"],
        timezone: stringValue(update, "timezone", preferences.timezone),
        selectedRefreshSeconds:
          typeof update.selectedRefreshSeconds === "number"
            ? update.selectedRefreshSeconds
            : preferences.selectedRefreshSeconds,
        watchlistRefreshSeconds:
          typeof update.watchlistRefreshSeconds === "number"
            ? update.watchlistRefreshSeconds
            : preferences.watchlistRefreshSeconds,
        updatedAt: changedAt,
        version: preferences.version + 1,
      };
      await fulfill(route, preferences, `"preferences-${preferences.version}"`);
      return;
    }

    if (request.method() === "GET" && pathname === "/api/v1/portfolio") {
      await fulfill(route, portfolioSnapshot());
      return;
    }

    if (request.method() === "GET" && pathname === "/api/v1/watchlist") {
      await fulfill(route, watchlistSnapshot(), watchlistEtag());
      return;
    }
    if (request.method() === "GET" && pathname === "/api/v1/assets/search") {
      const query = (url.searchParams.get("q") ?? "").toLowerCase();
      const candidate = query.includes("aapl") || query.includes("apple") ? apple : microsoft;
      await fulfill(route, {
        query: url.searchParams.get("q") ?? "",
        candidates: [
          {
            provider: candidate.provider,
            providerSymbol: candidate.providerSymbol,
            displaySymbol: candidate.displaySymbol,
            name: candidate.name,
            assetType: candidate.assetType,
            exchangeCode: candidate.exchangeCode,
            exchangeName: candidate.exchangeName,
            exchangeTimezone: candidate.exchangeTimezone,
            currency: candidate.nativeCurrency,
            identityStatus: "CONFIRMED",
            existingAssetId: knownAssets.has(candidate.id) ? candidate.id : null,
          },
        ],
        cache: cacheMetadata(),
      });
      return;
    }
    if (request.method() === "POST" && pathname === "/api/v1/assets/resolve") {
      const update = (body ?? {}) as Readonly<Record<string, unknown>>;
      const resolved =
        stringValue(update, "providerSymbol").toUpperCase() === "AAPL" ? apple : microsoft;
      knownAssets.set(resolved.id, resolved);
      await fulfill(route, resolved);
      return;
    }
    if (request.method() === "POST" && pathname === "/api/v1/watchlist/items") {
      const update = (body ?? {}) as Readonly<Record<string, unknown>>;
      const asset = knownAssets.get(stringValue(update, "assetId"));
      if (asset !== undefined && !watchlistAssets.some((item) => item.id === asset.id)) {
        watchlistAssets.push(asset);
        watchlistVersion += 1;
      }
      await fulfill(route, watchlistSnapshot(), watchlistEtag());
      return;
    }
    if (request.method() === "PUT" && pathname === "/api/v1/watchlist/order") {
      const update = (body ?? {}) as Readonly<Record<string, unknown>>;
      const ids = Array.isArray(update.assetIds)
        ? update.assetIds.filter((id): id is string => typeof id === "string")
        : [];
      watchlistAssets = ids
        .map((id) => watchlistAssets.find((asset) => asset.id === id))
        .filter((asset): asset is FixtureAsset => asset !== undefined);
      watchlistVersion += 1;
      await fulfill(route, watchlistSnapshot(), watchlistEtag());
      return;
    }
    const watchlistItemMatch = pathname.match(/^\/api\/v1\/watchlist\/items\/([^/]+)$/);
    if (request.method() === "DELETE" && watchlistItemMatch !== null) {
      const assetId = decodeURIComponent(watchlistItemMatch[1] ?? "");
      watchlistAssets = watchlistAssets.filter((asset) => asset.id !== assetId);
      watchlistVersion += 1;
      await fulfill(route, watchlistSnapshot(), watchlistEtag());
      return;
    }
    if (request.method() === "POST" && pathname === "/api/v1/watchlist/refresh") {
      await fulfill(route, watchlistSnapshot(), watchlistEtag());
      return;
    }

    const detailMatch = pathname.match(/^\/api\/v1\/assets\/([^/]+)$/);
    if (request.method() === "GET" && detailMatch !== null) {
      const assetId = decodeURIComponent(detailMatch[1] ?? "");
      const asset = knownAssets.get(assetId);
      if (asset === undefined) {
        await fulfillError(route, 404, "NOT_FOUND", "Asset not found.");
        return;
      }
      await fulfill(route, researchDetail(asset));
      return;
    }
    const chartMatch = pathname.match(/^\/api\/v1\/assets\/([^/]+)\/chart$/);
    if (request.method() === "GET" && chartMatch !== null) {
      const assetId = decodeURIComponent(chartMatch[1] ?? "");
      const asset = knownAssets.get(assetId);
      if (asset === undefined) {
        await fulfillError(route, 404, "NOT_FOUND", "Asset chart not found.");
        return;
      }
      const chart = researchChart(asset);
      await fulfill(route, {
        ...chart,
        range: url.searchParams.get("range") ?? chart.range,
        interval: url.searchParams.get("interval") ?? chart.interval,
      });
      return;
    }
    const newsMatch = pathname.match(/^\/api\/v1\/assets\/([^/]+)\/news$/);
    if (request.method() === "GET" && newsMatch !== null) {
      const assetId = decodeURIComponent(newsMatch[1] ?? "");
      const asset = knownAssets.get(assetId);
      if (asset === undefined) {
        await fulfillError(route, 404, "NOT_FOUND", "Asset news not found.");
        return;
      }
      await fulfill(route, { assetId, items: [], cache: quoteFor(asset).cache });
      return;
    }
    const refreshMatch = pathname.match(/^\/api\/v1\/assets\/([^/]+)\/refresh$/);
    if (request.method() === "POST" && refreshMatch !== null) {
      const assetId = decodeURIComponent(refreshMatch[1] ?? "");
      const asset = knownAssets.get(assetId);
      if (asset === undefined) {
        await fulfillError(route, 404, "NOT_FOUND", "Asset not found.");
        return;
      }
      const update = (body ?? {}) as Readonly<Record<string, unknown>>;
      const sections = Array.isArray(update.sections)
        ? update.sections.filter((section): section is string => typeof section === "string")
        : [];
      await fulfill(route, {
        outcomes: sections.map((section) => ({
          assetId,
          section,
          outcome: quoteFor(asset).data === null ? "UNAVAILABLE" : "REFRESHED",
          cache: quoteFor(asset).cache,
        })),
      });
      return;
    }
    const positionMatch = pathname.match(/^\/api\/v1\/positions\/([^/]+)$/);
    if (request.method() === "GET" && positionMatch !== null) {
      const assetId = decodeURIComponent(positionMatch[1] ?? "");
      const position = portfolioSnapshot().positions.find(
        (candidate) => candidate.asset.id === assetId,
      );
      if (position === undefined) {
        await fulfillError(route, 404, "NOT_FOUND", "Current position not found.");
        return;
      }
      await fulfill(route, {
        position,
        ledger: assetId === fixtureAssetId ? ledgerEvents : [],
        thesis: assetId === fixtureAssetId ? thesis : null,
        targets: assetId === fixtureAssetId ? targets : [],
      });
      return;
    }
    const positionResourceMatch = pathname.match(
      /^\/api\/v1\/positions\/([^/]+)\/(ledger-events|targets|thesis)$/,
    );
    if (request.method() === "GET" && positionResourceMatch !== null) {
      const assetId = decodeURIComponent(positionResourceMatch[1] ?? "");
      const resource = positionResourceMatch[2];
      const positionExists = portfolioSnapshot().positions.some(
        (candidate) => candidate.asset.id === assetId,
      );
      if (!positionExists) {
        await fulfillError(route, 404, "NOT_FOUND", "Current position not found.");
        return;
      }
      if (resource === "ledger-events") {
        await fulfill(
          route,
          {
            assetId,
            events: assetId === fixtureAssetId ? ledgerEvents : [],
            version: assetId === fixtureAssetId ? ledgerVersion : 1,
          },
          assetId === fixtureAssetId ? ledgerEtag() : `"ledger-${assetId}-1"`,
        );
      } else if (resource === "targets") {
        await fulfill(
          route,
          assetId === fixtureAssetId ? targets : [],
          assetId === fixtureAssetId ? targetEtag() : `"targets-${assetId}-1"`,
        );
      } else {
        await fulfill(
          route,
          assetId === fixtureAssetId ? thesis : null,
          assetId === fixtureAssetId ? thesisEtag() : `"thesis-${assetId}-empty"`,
        );
      }
      return;
    }

    if (
      request.method() === "GET" &&
      pathname === `/api/v1/positions/${fixtureAssetId}/ledger-events`
    ) {
      await fulfill(
        route,
        { assetId: fixtureAssetId, events: ledgerEvents, version: ledgerVersion },
        ledgerEtag(),
      );
      return;
    }
    if (
      request.method() === "POST" &&
      pathname === `/api/v1/positions/${fixtureAssetId}/ledger-events`
    ) {
      const update = (body ?? {}) as Readonly<Record<string, unknown>>;
      const eventType = stringValue(update, "eventType", "BUY") as FixtureLedgerEvent["eventType"];
      const event: FixtureLedgerEvent = {
        id: `55555555-5555-4555-8555-${String(ledgerEvents.length + 1).padStart(12, "0")}`,
        assetId: fixtureAssetId,
        eventType,
        quantity: stringValue(update, "quantity"),
        unitPrice: eventType === "POSITION_SNAPSHOT" ? null : stringValue(update, "unitPrice"),
        averageUnitCost:
          eventType === "POSITION_SNAPSHOT" ? stringValue(update, "averageUnitCost") : null,
        currency: stringValue(update, "currency", "USD"),
        fees: eventType === "POSITION_SNAPSHOT" ? "0" : stringValue(update, "fees", "0"),
        effectiveAt: stringValue(update, "effectiveAt", changedAt),
        stableOrder: ledgerEvents.length + 1,
        noteMarkdown: nullableString(update, "noteMarkdown"),
        classification: "USER_ENTERED",
        importBatchId: null,
        realizedResult: null,
        audit: {
          quantityBefore: "0",
          quantityChange: "0",
          quantityAfter: "0",
          costBasisBefore: "0",
          costBasisChange: "0",
          costBasisAfter: "0",
          averageCostBefore: "0",
          averageCostAfter: "0",
          netProceeds: null,
          soldCostBasis: null,
          realizedChange: "0",
          realizedAfter: "0",
        },
        createdAt: changedAt,
        updatedAt: changedAt,
        version: 1,
      };
      ledgerEvents.push(event);
      try {
        refreshLedgerAudits();
      } catch (error) {
        ledgerEvents.pop();
        const oversold =
          error instanceof LedgerProjectionError && error.code === "OVERSOLD_POSITION";
        await fulfillError(
          route,
          422,
          oversold ? "OVERSOLD_POSITION" : "INVALID_LEDGER_SEQUENCE",
          oversold
            ? "The ledger change would sell more units than are available."
            : "The ledger change would create an invalid event sequence.",
        );
        return;
      }
      ledgerVersion += 1;
      await fulfill(route, event, ledgerEtag());
      return;
    }
    const eventMatch = pathname.match(/^\/api\/v1\/ledger-events\/([^/]+)$/);
    if (eventMatch !== null && request.method() === "PATCH") {
      const eventId = decodeURIComponent(eventMatch[1] ?? "");
      const event = ledgerEvents.find((candidate) => candidate.id === eventId);
      const update = (body ?? {}) as Readonly<Record<string, unknown>>;
      if (event !== undefined) {
        const previous = { ...event, audit: { ...event.audit } };
        event.eventType = stringValue(
          update,
          "eventType",
          event.eventType,
        ) as FixtureLedgerEvent["eventType"];
        event.quantity = stringValue(update, "quantity", event.quantity);
        event.currency = stringValue(update, "currency", event.currency);
        event.effectiveAt = stringValue(update, "effectiveAt", event.effectiveAt);
        event.noteMarkdown = nullableString(update, "noteMarkdown");
        event.unitPrice =
          event.eventType === "POSITION_SNAPSHOT"
            ? null
            : stringValue(update, "unitPrice", event.unitPrice ?? "0");
        event.averageUnitCost =
          event.eventType === "POSITION_SNAPSHOT"
            ? stringValue(update, "averageUnitCost", event.averageUnitCost ?? "0")
            : null;
        event.fees =
          event.eventType === "POSITION_SNAPSHOT" ? "0" : stringValue(update, "fees", event.fees);
        event.updatedAt = changedAt;
        event.version += 1;
        try {
          refreshLedgerAudits();
        } catch (error) {
          Object.assign(event, previous);
          const oversold =
            error instanceof LedgerProjectionError && error.code === "OVERSOLD_POSITION";
          await fulfillError(
            route,
            422,
            oversold ? "OVERSOLD_POSITION" : "INVALID_LEDGER_SEQUENCE",
            oversold
              ? "The ledger change would sell more units than are available."
              : "The ledger change would create an invalid event sequence.",
          );
          return;
        }
        ledgerVersion += 1;
      }
      await fulfill(route, event ?? { acknowledged: false }, ledgerEtag());
      return;
    }
    if (eventMatch !== null && request.method() === "DELETE") {
      const eventId = decodeURIComponent(eventMatch[1] ?? "");
      const index = ledgerEvents.findIndex((candidate) => candidate.id === eventId);
      if (index >= 0) {
        const [removed] = ledgerEvents.splice(index, 1);
        try {
          refreshLedgerAudits();
        } catch (error) {
          if (removed !== undefined) ledgerEvents.splice(index, 0, removed);
          const oversold =
            error instanceof LedgerProjectionError && error.code === "OVERSOLD_POSITION";
          await fulfillError(
            route,
            422,
            oversold ? "OVERSOLD_POSITION" : "INVALID_LEDGER_SEQUENCE",
            oversold
              ? "The ledger change would sell more units than are available."
              : "The ledger change would create an invalid event sequence.",
          );
          return;
        }
        ledgerVersion += 1;
      }
      await fulfill(route, { deleted: eventId }, ledgerEtag());
      return;
    }

    if (request.method() === "GET" && pathname === `/api/v1/positions/${fixtureAssetId}/targets`) {
      await fulfill(route, targets, targetEtag());
      return;
    }
    if (request.method() === "POST" && pathname === `/api/v1/positions/${fixtureAssetId}/targets`) {
      const update = (body ?? {}) as Readonly<Record<string, unknown>>;
      const target: FixtureTarget = {
        id: `66666666-6666-4666-8666-${String(targets.length + 1).padStart(12, "0")}`,
        assetId: fixtureAssetId,
        value: stringValue(update, "value"),
        currency: stringValue(update, "currency", "USD"),
        targetAt: nullableString(update, "targetAt"),
        horizon: nullableString(update, "horizon"),
        status: stringValue(update, "status", "ACTIVE") as FixtureTarget["status"],
        notesMarkdown: nullableString(update, "notesMarkdown"),
        classification: "USER_ENTERED",
        createdAt: changedAt,
        updatedAt: changedAt,
        version: 1,
      };
      targets.push(target);
      targetVersion += 1;
      await fulfill(route, target, targetEtag());
      return;
    }
    const targetMatch = pathname.match(/^\/api\/v1\/targets\/([^/]+)$/);
    if (targetMatch !== null && request.method() === "PATCH") {
      const targetId = decodeURIComponent(targetMatch[1] ?? "");
      const target = targets.find((candidate) => candidate.id === targetId);
      const update = (body ?? {}) as Readonly<Record<string, unknown>>;
      if (target !== undefined) {
        target.value = stringValue(update, "value", target.value);
        target.currency = stringValue(update, "currency", target.currency);
        target.targetAt = nullableString(update, "targetAt");
        target.horizon = nullableString(update, "horizon");
        target.status = stringValue(update, "status", target.status) as FixtureTarget["status"];
        target.notesMarkdown = nullableString(update, "notesMarkdown");
        target.updatedAt = changedAt;
        target.version += 1;
        targetVersion += 1;
      }
      await fulfill(route, target ?? { acknowledged: false }, targetEtag());
      return;
    }
    if (targetMatch !== null && request.method() === "DELETE") {
      const targetId = decodeURIComponent(targetMatch[1] ?? "");
      const index = targets.findIndex((candidate) => candidate.id === targetId);
      if (index >= 0) {
        targets.splice(index, 1);
        targetVersion += 1;
      }
      await fulfill(route, { deleted: targetId }, targetEtag());
      return;
    }
    if (request.method() === "GET" && pathname === `/api/v1/positions/${fixtureAssetId}/thesis`) {
      await fulfill(route, thesis, thesisEtag());
      return;
    }
    if (request.method() === "PUT" && pathname === `/api/v1/positions/${fixtureAssetId}/thesis`) {
      const update = (body ?? {}) as Readonly<Record<string, unknown>>;
      thesisVersion += 1;
      thesis = {
        id: thesis?.id ?? "77777777-7777-4777-8777-777777777777",
        assetId: fixtureAssetId,
        entryRationaleMarkdown: nullableString(update, "entryRationaleMarkdown"),
        fundamentalThesisMarkdown: nullableString(update, "fundamentalThesisMarkdown"),
        technicalSetupMarkdown: nullableString(update, "technicalSetupMarkdown"),
        risksMarkdown: nullableString(update, "risksMarkdown"),
        intendedHoldingPeriod: nullableString(update, "intendedHoldingPeriod"),
        exitConditionsMarkdown: nullableString(update, "exitConditionsMarkdown"),
        invalidationConditionsMarkdown: nullableString(update, "invalidationConditionsMarkdown"),
        reviewDate: nullableString(update, "reviewDate"),
        classification: "USER_ENTERED",
        createdAt: thesis?.createdAt ?? changedAt,
        updatedAt: changedAt,
        version: thesisVersion,
      };
      await fulfill(route, thesis, thesisEtag());
      return;
    }

    if (request.method() === "POST" && pathname === "/api/v1/imports/positions/preview") {
      const update = (body ?? {}) as Readonly<Record<string, unknown>>;
      const csvText = stringValue(update, "csvText");
      const fileName = nullableString(update, "fileName");
      const mode = stringValue(update, "mode", "ADD_NEW_ONLY") as PendingImportPreview["mode"];
      pendingImportPreview = importPreview(csvText, fileName, mode, sampleAlreadyImported);
      await fulfill(route, {
        previewToken: "deterministic-preview-token",
        expiresAt: "2026-07-13T08:15:00.000Z",
        ...pendingImportPreview,
      });
      return;
    }
    if (request.method() === "POST" && pathname === "/api/v1/imports/positions/confirm") {
      const preview = pendingImportPreview;
      const snapshotCount = (preview?.createCount ?? 0) + (preview?.resetCount ?? 0);
      if (preview?.canConfirm === true && snapshotCount > 0) sampleAlreadyImported = true;
      const createdIds = Array.from({ length: snapshotCount }, (_, index) =>
        String(index + 1).padStart(36, "0"),
      );
      await fulfill(route, {
        id: "77777777-7777-4777-8777-777777777777",
        safeFileName: preview?.safeFileName ?? null,
        contentSha256: preview?.contentSha256 ?? "",
        mode: preview?.mode ?? "ADD_NEW_ONLY",
        status: "SUCCEEDED",
        startedAt: now,
        completedAt: changedAt,
        sharedBlankDateEffectiveAt: now,
        dataRowCount: preview?.dataRowCount ?? 0,
        acceptedCount: snapshotCount,
        skippedCount: preview?.skipCount ?? 0,
        resetCount: preview?.resetCount ?? 0,
        snapshotCount,
        watchlistMembershipCount: sampleImportRows.length,
        createdAssetIds: preview?.createCount === 0 ? [] : createdIds,
        createdLedgerEventIds: createdIds,
        nativeCostBasisByCurrency:
          snapshotCount === 0
            ? []
            : [
                { currency: "USD", amount: "137413.15" },
                { currency: "SGD", amount: "543.20" },
              ],
        buyCount: 0,
        sellCount: 0,
        issues: [],
      });
      return;
    }

    if (request.method() === "POST" && pathname === "/api/v1/backups/restore/preview") {
      await fulfill(route, {
        restoreToken: "deterministic-restore-token",
        expiresAt: "2026-07-13T08:15:00.000Z",
        checksumSha256: "b".repeat(64),
        counts: { assets: 1, ledgerEvents: 1, targets: 0 },
        targetHasData: true,
        replacementConfirmationRequired: true,
      });
      return;
    }
    if (request.method() === "POST" && pathname === "/api/v1/backups/restore/confirm") {
      await fulfill(route, { restored: true, safetyBackupCreated: true });
      return;
    }

    await route.fallback();
  });

  return {
    requests,
    ledgerEvents: () => [...ledgerEvents],
    personalTargets: () => [...targets],
    preferences: () => ({ ...preferences }),
    watchlistSymbols: () => watchlistAssets.map((asset) => asset.displaySymbol),
  };
}
