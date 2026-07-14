import { expect, type Page } from "@playwright/test";

const now = "2026-07-13T08:00:00.000Z";

export const fixtureAssetId = "11111111-1111-4111-8111-111111111111";

const asset = {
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
} as const;

interface FixtureRouteOptions {
  readonly freshness?: "FRESH" | "STALE";
}

function cacheMetadata(freshness: "FRESH" | "STALE") {
  return {
    provider: "FIXTURE",
    sourceLabel:
      freshness === "STALE" ? "Recorded fixture · persisted local cache" : "Recorded fixture",
    sourceTimestamp: now,
    retrievedAt: now,
    lastSuccessfulAt: now,
    freshUntil: freshness === "FRESH" ? "2026-07-13T08:05:00.000Z" : now,
    staleSince: freshness === "STALE" ? "2026-07-13T08:05:00.000Z" : null,
    state: freshness,
    session: "REGULAR",
    ageSeconds: freshness === "STALE" ? 3_600 : 0,
    revalidating: false,
    lastError:
      freshness === "STALE"
        ? { code: "NETWORK", message: "Provider unavailable; retained the last success." }
        : null,
  } as const;
}

function quote() {
  return {
    currency: "USD",
    regularMarketPrice: "448.37",
    regularMarketPreviousClose: "445.11",
    regularMarketOpen: "446.2",
    regularMarketDayLow: "443.9",
    regularMarketDayHigh: "449.2",
    regularMarketVolume: "24100000",
    regularMarketChange: "3.26",
    regularMarketChangePercent: "0.73",
    regularMarketTime: now,
    extended: null,
  } as const;
}

function responseEnvelope(data: unknown) {
  return {
    data,
    meta: {
      requestId: "22222222-2222-4222-8222-222222222222",
      generatedAt: now,
    },
  };
}

const chartBars = Array.from({ length: 60 }, (_, index) => {
  const time = new Date(Date.UTC(2026, 0, index + 1)).toISOString();
  const open = 390 + index;
  return {
    time,
    open: open.toString(),
    high: (open + 4).toString(),
    low: (open - 3).toString(),
    close: (open + 2).toString(),
    adjustedClose: (open + 2).toString(),
    volume: (20_000_000 + index * 10_000).toString(),
  };
});

export async function installDeterministicAppRoutes(
  page: Page,
  options: FixtureRouteOptions = {},
): Promise<void> {
  const freshness = options.freshness ?? "FRESH";
  const cache = cacheMetadata(freshness);
  const quoteSection = { data: quote(), cache };
  const watchlist = {
    items: [{ membershipId: asset.id, asset, order: 0, addedAt: now, quote: quoteSection }],
    version: 1,
    updatedAt: now,
  };
  const position = {
    asset,
    quantity: "10",
    averageUnitCost: "400",
    costBasis: "4000",
    realizedResult: "125",
    currentPrice: "448.37",
    marketValue: "4483.7",
    unrealizedResult: "483.7",
    unrealizedResultPercent: "12.0925",
    dailyMovement: "32.6",
    currency: "USD",
    quote: quoteSection,
    ledgerVersion: 1,
  };
  const portfolio = {
    positions: [position],
    nativeSubtotals: [
      {
        currency: "USD",
        marketValue: "4483.7",
        costBasis: "4000",
        unrealizedResult: "483.7",
        realizedResult: "125",
        dailyMovement: "32.6",
        complete: true,
      },
    ],
    baseAggregate: {
      baseCurrency: "SGD",
      marketValue: "6052.995",
      costBasis: "5400",
      unrealizedResult: "652.995",
      realizedResult: "168.75",
      dailyMovement: "44.01",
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
          cache,
        },
      ],
    },
    version: 1,
    calculatedAt: now,
  };
  const detail = {
    asset,
    quote: quoteSection,
    fundamentals: {
      data: {
        currency: "USD",
        open: "446.2",
        previousClose: "445.11",
        dayLow: "443.9",
        dayHigh: "449.2",
        fiftyTwoWeekLow: "344.77",
        fiftyTwoWeekHigh: "468.35",
        volume: "24100000",
        averageVolume: "22600000",
        marketCapitalization: "3330000000000",
        trailingPe: "36.7",
        forwardPe: "31.2",
        trailingEps: "12.22",
        forwardEps: "14.31",
        dividendRate: "3.32",
        dividendYield: "0.74",
        exDividendDate: "2026-08-20T00:00:00.000Z",
      },
      cache,
    },
    analystTarget: {
      data: {
        currency: "USD",
        low: "390",
        mean: "505",
        median: "500",
        high: "600",
        analystCount: 42,
        source: "Recorded fixture",
        asOf: now,
        horizon: null,
      },
      cache,
    },
    earnings: {
      events: [{ date: "2026-07-28T20:00:00.000Z", isEstimate: true }],
      cache,
    },
    dividends: {
      events: [
        {
          id: "msft-dividend-2026-q2",
          exDate: "2026-05-21T00:00:00.000Z",
          paymentDate: "2026-06-11T00:00:00.000Z",
          amount: "0.83",
          currency: "USD",
        },
      ],
      annualTotals: [{ year: 2026, amount: "1.66", currency: "USD", classification: "CALCULATED" }],
      recordedYearCount: 1,
      consecutivePaymentYears: 1,
      cache,
    },
  };
  const chart = {
    assetId: fixtureAssetId,
    currency: "USD",
    exchangeTimezone: "America/New_York",
    range: "ONE_YEAR",
    interval: "1d",
    priceBasis: "RAW",
    bars: chartBars,
    dividends: detail.dividends.events,
    splits: [],
    cache,
  };
  let preferences = {
    baseCurrency: "SGD",
    theme: "SYSTEM" as const,
    timezone: "Asia/Singapore",
    selectedRefreshSeconds: 60,
    watchlistRefreshSeconds: 300,
    updatedAt: now,
    version: 1,
  };

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const { pathname } = url;
    let data: unknown = { acknowledged: true };
    let etag: string | undefined;

    if (request.method() === "GET" && pathname === "/api/v1/watchlist") {
      data = watchlist;
      etag = `"watchlist-${watchlist.version}"`;
    } else if (request.method() === "GET" && pathname === "/api/v1/portfolio") {
      data = portfolio;
    } else if (request.method() === "GET" && pathname === "/api/v1/preferences") {
      data = preferences;
      etag = `"preferences-${preferences.version}"`;
    } else if (request.method() === "PATCH" && pathname === "/api/v1/preferences") {
      const body = request.postDataJSON() as Partial<typeof preferences>;
      preferences = {
        ...preferences,
        ...body,
        updatedAt: "2026-07-13T08:01:00.000Z",
        version: preferences.version + 1,
      };
      data = preferences;
      etag = `"preferences-${preferences.version}"`;
    } else if (request.method() === "GET" && pathname === `/api/v1/assets/${fixtureAssetId}`) {
      data = detail;
    } else if (
      request.method() === "GET" &&
      pathname === `/api/v1/assets/${fixtureAssetId}/chart`
    ) {
      data = { ...chart, range: url.searchParams.get("range") ?? chart.range };
    } else if (request.method() === "GET" && pathname === `/api/v1/assets/${fixtureAssetId}/news`) {
      data = { assetId: fixtureAssetId, items: [], cache };
    } else if (request.method() === "GET" && pathname === `/api/v1/positions/${fixtureAssetId}`) {
      data = { position, ledger: [], thesis: null, targets: [] };
    } else if (request.method() === "GET" && pathname === "/api/v1/assets/search") {
      data = {
        query: url.searchParams.get("q") ?? "",
        candidates: [
          {
            provider: "FIXTURE",
            providerSymbol: "MSFT",
            displaySymbol: "MSFT",
            name: "Microsoft Corporation",
            assetType: "US_STOCK",
            exchangeCode: "NMS",
            exchangeName: "Nasdaq Global Select Market",
            exchangeTimezone: "America/New_York",
            currency: "USD",
            identityStatus: "CONFIRMED",
            existingAssetId: fixtureAssetId,
          },
        ],
        cache,
      };
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json; charset=utf-8",
      headers: {
        "cache-control": "no-store",
        "x-raz-e2e-fixture": "true",
        ...(etag === undefined ? {} : { etag }),
      },
      body: JSON.stringify(responseEnvelope(data)),
    });
  });
}

export interface BrowserProblems {
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
  readonly failedRequests: string[];
}

export function monitorBrowserProblems(page: Page): BrowserProblems {
  const problems: BrowserProblems = { consoleErrors: [], pageErrors: [], failedRequests: [] };
  page.on("console", (message) => {
    if (message.type() === "error") problems.consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => problems.pageErrors.push(error.message));
  page.on("requestfailed", (request) => {
    const failure = request.failure()?.errorText ?? "unknown failure";
    if (!failure.includes("ERR_ABORTED") && !request.url().startsWith("ws:")) {
      problems.failedRequests.push(`${request.method()} ${request.url()}: ${failure}`);
    }
  });
  return problems;
}

export function expectNoBrowserProblems(problems: BrowserProblems): void {
  expect(problems.consoleErrors, "browser console errors").toEqual([]);
  expect(problems.pageErrors, "uncaught browser errors").toEqual([]);
  expect(problems.failedRequests, "unexpected failed browser requests").toEqual([]);
}

export async function expectNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
  }));
  expect(dimensions.documentWidth, `${label}: document width`).toBeLessThanOrEqual(
    dimensions.viewport + 1,
  );
  expect(dimensions.bodyWidth, `${label}: body width`).toBeLessThanOrEqual(dimensions.viewport + 1);
}
