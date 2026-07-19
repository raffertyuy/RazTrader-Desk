import { expect, type Page } from "@playwright/test";

const now = "2026-07-13T08:00:00.000Z";

export const fixtureAssetId = "11111111-1111-4111-8111-111111111111";
export const fixtureSecondaryAssetId = "88888888-8888-4888-8888-888888888888";
export const fixtureLongValueAssetId = "99999999-9999-4999-8999-999999999999";

interface FixtureAsset {
  readonly id: string;
  readonly provider: "FIXTURE";
  readonly providerSymbol: string;
  readonly displaySymbol: string;
  readonly name: string;
  readonly assetType: "US_STOCK";
  readonly exchangeCode: string;
  readonly exchangeName: string;
  readonly exchangeTimezone: string;
  readonly nativeCurrency: "USD";
  readonly enrichmentStatus: "RESOLVED";
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

const asset: FixtureAsset = {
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

const secondaryAsset: FixtureAsset = {
  ...asset,
  id: fixtureSecondaryAssetId,
  providerSymbol: "NVDA",
  displaySymbol: "NVDA",
  name: "NVIDIA Corporation",
};

const longValueAsset: FixtureAsset = {
  ...asset,
  id: fixtureLongValueAssetId,
  providerSymbol: "BRK-B",
  displaySymbol: "BRK.B",
  name: "Berkshire Hathaway Inc. Class B — deterministic long-name overflow fixture",
  exchangeCode: "NYQ",
  exchangeName: "New York Stock Exchange",
};

export interface FixtureRouteOptions {
  readonly freshness?: "FRESH" | "STALE";
  readonly includeAdditionalAssets?: boolean;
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
  options: FixtureRouteOptions,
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

function quote(fixtureAsset: FixtureAsset, index: number) {
  const price = fixtureAsset.id === fixtureAssetId ? "448.37" : index === 1 ? "184.51" : "523.125";
  const previousClose =
    fixtureAsset.id === fixtureAssetId ? "445.11" : index === 1 ? "181.44" : "520.125";
  const change = fixtureAsset.id === fixtureAssetId ? "3.26" : index === 1 ? "3.07" : "3";
  const changePercent =
    fixtureAsset.id === fixtureAssetId ? "0.73" : index === 1 ? "1.69" : "0.5768";
  return {
    currency: "USD",
    regularMarketPrice: price,
    regularMarketPreviousClose: previousClose,
    regularMarketOpen: fixtureAsset.id === fixtureAssetId ? "446.2" : previousClose,
    regularMarketDayLow: index === 0 ? "443.9" : price,
    regularMarketDayHigh: index === 0 ? "449.2" : price,
    regularMarketVolume:
      fixtureAsset.id === fixtureLongValueAssetId
        ? "123456789012345678901234567890"
        : `${24_100_000 + index * 1_000_000}`,
    regularMarketChange: change,
    regularMarketChangePercent: changePercent,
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

function chartBars(assetIndex: number) {
  return Array.from({ length: 60 }, (_, index) => {
    const time = new Date(Date.UTC(2026, 0, index + 1)).toISOString();
    const open = 390 + assetIndex * 30 + index;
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
}

export async function installDeterministicAppRoutes(
  page: Page,
  options: FixtureRouteOptions = {},
): Promise<void> {
  const freshness = options.freshness ?? "FRESH";
  const cache = cacheMetadata(freshness);
  const fixtureAssets: readonly FixtureAsset[] = options.includeAdditionalAssets
    ? [asset, secondaryAsset, longValueAsset]
    : [asset];
  const quoteSections = new Map(
    fixtureAssets.map((fixtureAsset, index) => [
      fixtureAsset.id,
      { data: quote(fixtureAsset, index), cache },
    ]),
  );
  const watchlistAssets = options.emptyWatchlist ? [] : fixtureAssets;
  const watchlist = {
    items: watchlistAssets.map((fixtureAsset, order) => ({
      membershipId: fixtureAsset.id,
      asset: fixtureAsset,
      order,
      addedAt: now,
      quote: quoteSections.get(fixtureAsset.id)!,
    })),
    version: 1,
    updatedAt: now,
  };
  const positionValues = [
    {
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
      quantity: "20",
      averageUnitCost: "160",
      costBasis: "3200",
      realizedResult: "25",
      marketValue: "3690.2",
      unrealizedResult: "490.2",
      unrealizedResultPercent: "15.31875",
      dailyMovement: "61.4",
    },
    {
      quantity: "1",
      averageUnitCost: "500",
      costBasis: "500",
      realizedResult: "0",
      marketValue: "523.125",
      unrealizedResult: "23.125",
      unrealizedResultPercent: "4.625",
      dailyMovement: "3",
    },
  ] as const;
  const positions = options.emptyPortfolio
    ? []
    : fixtureAssets.map((fixtureAsset, index) => {
        const values = positionValues[index]!;
        const quoteSection = quoteSections.get(fixtureAsset.id)!;
        return {
          asset: fixtureAsset,
          ...values,
          currentPrice: quoteSection.data.regularMarketPrice,
          currency: "USD",
          quote: quoteSection,
          ledgerVersion: 1,
        };
      });
  const portfolioTotals =
    positions.length === 0
      ? {
          marketValue: "0",
          costBasis: "0",
          unrealizedResult: "0",
          realizedResult: "0",
          dailyMovement: "0",
          convertedMarketValue: "0",
          convertedCostBasis: "0",
          convertedUnrealizedResult: "0",
          convertedRealizedResult: "0",
          convertedDailyMovement: "0",
        }
      : positions.length === 1
        ? {
            marketValue: "4483.7",
            costBasis: "4000",
            unrealizedResult: "483.7",
            realizedResult: "125",
            dailyMovement: "32.6",
            convertedMarketValue: "6052.995",
            convertedCostBasis: "5400",
            convertedUnrealizedResult: "652.995",
            convertedRealizedResult: "168.75",
            convertedDailyMovement: "44.01",
          }
        : {
            marketValue: "8697.025",
            costBasis: "7700",
            unrealizedResult: "997.025",
            realizedResult: "150",
            dailyMovement: "97",
            convertedMarketValue: "11740.98375",
            convertedCostBasis: "10395",
            convertedUnrealizedResult: "1345.98375",
            convertedRealizedResult: "202.5",
            convertedDailyMovement: "130.95",
          };
  const portfolio = {
    positions,
    nativeSubtotals:
      positions.length === 0
        ? []
        : [
            {
              currency: "USD",
              marketValue: portfolioTotals.marketValue,
              costBasis: portfolioTotals.costBasis,
              unrealizedResult: portfolioTotals.unrealizedResult,
              realizedResult: portfolioTotals.realizedResult,
              dailyMovement: portfolioTotals.dailyMovement,
              complete: true,
            },
          ],
    baseAggregate: {
      baseCurrency: "SGD",
      marketValue: portfolioTotals.convertedMarketValue,
      costBasis: portfolioTotals.convertedCostBasis,
      unrealizedResult: portfolioTotals.convertedUnrealizedResult,
      realizedResult: portfolioTotals.convertedRealizedResult,
      dailyMovement: portfolioTotals.convertedDailyMovement,
      complete: true,
      missingCurrencies: [],
      conversions:
        positions.length === 0
          ? []
          : [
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
  const details = new Map(
    fixtureAssets.map((fixtureAsset, index) => {
      const fixtureQuote = quote(fixtureAsset, index);
      const detail = {
        asset: fixtureAsset,
        quote: quoteSections.get(fixtureAsset.id)!,
        fundamentals: {
          data: {
            currency: "USD",
            open: fixtureQuote.regularMarketOpen,
            previousClose: fixtureQuote.regularMarketPreviousClose,
            dayLow: fixtureQuote.regularMarketDayLow,
            dayHigh: fixtureQuote.regularMarketDayHigh,
            fiftyTwoWeekLow: index === 0 ? "344.77" : "95.123",
            fiftyTwoWeekHigh: index === 0 ? "468.35" : "650.987",
            volume: fixtureQuote.regularMarketVolume,
            averageVolume: index === 2 ? "98765432109876543210987654321" : "22600000",
            marketCapitalization:
              index === 2 ? "123456789012345678901234567890.1234" : "3330000000000",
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
              id: `${fixtureAsset.displaySymbol.toLowerCase()}-dividend-2026-q2`,
              exDate: "2026-05-21T00:00:00.000Z",
              paymentDate: "2026-06-11T00:00:00.000Z",
              amount: "0.83",
              currency: "USD",
            },
          ],
          annualTotals: [
            { year: 2026, amount: "1.66", currency: "USD", classification: "CALCULATED" },
          ],
          recordedYearCount: 1,
          consecutivePaymentYears: 1,
          cache,
        },
      };
      return [fixtureAsset.id, detail] as const;
    }),
  );
  const charts = new Map(
    fixtureAssets.map((fixtureAsset, index) => [
      fixtureAsset.id,
      {
        assetId: fixtureAsset.id,
        currency: "USD",
        exchangeTimezone: fixtureAsset.exchangeTimezone,
        range: "ONE_YEAR",
        interval: "1d",
        priceBasis: "RAW",
        bars: chartBars(index),
        dividends: details.get(fixtureAsset.id)!.dividends.events,
        splits: [],
        cache,
      },
    ]),
  );
  const positionsById = new Map(positions.map((position) => [position.asset.id, position]));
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

    if (request.method() === "GET") {
      await waitForFixtureResponse(pathname, options);
    }

    if (request.method() === "GET" && pathname === "/api/v1/watchlist") {
      data = watchlist;
      etag = `"watchlist-${watchlist.version}"`;
    } else if (request.method() === "GET" && pathname === "/api/v1/portfolio") {
      data = portfolio;
    } else if (request.method() === "GET" && pathname === "/api/v1/ibkr/status") {
      data = {
        state: "DISABLED",
        checkedAt: now,
        authenticated: false,
        gatewayOrigin: "https://127.0.0.1:5000",
        loginUrl: null,
        retryAfterSeconds: null,
        safeMessage: "IBKR market data is disabled.",
        fallbackActive: false,
      };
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
    } else if (request.method() === "GET" && pathname === "/api/v1/assets/search") {
      const query = (url.searchParams.get("q") ?? "").toUpperCase();
      const candidate =
        fixtureAssets.find(
          (fixtureAsset) =>
            fixtureAsset.displaySymbol.toUpperCase().includes(query) ||
            fixtureAsset.name.toUpperCase().includes(query),
        ) ?? asset;
      data = {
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
            existingAssetId: candidate.id,
          },
        ],
        cache,
      };
    } else {
      const detailMatch = pathname.match(/^\/api\/v1\/assets\/([^/]+)$/);
      const chartMatch = pathname.match(/^\/api\/v1\/assets\/([^/]+)\/chart$/);
      const newsMatch = pathname.match(/^\/api\/v1\/assets\/([^/]+)\/news$/);
      const refreshMatch = pathname.match(/^\/api\/v1\/assets\/([^/]+)\/refresh$/);
      const positionMatch = pathname.match(/^\/api\/v1\/positions\/([^/]+)$/);
      const positionResourceMatch = pathname.match(
        /^\/api\/v1\/positions\/([^/]+)\/(ledger-events|targets|thesis)$/,
      );
      if (request.method() === "GET" && detailMatch !== null) {
        data = details.get(decodeURIComponent(detailMatch[1] ?? "")) ?? data;
      } else if (request.method() === "GET" && chartMatch !== null) {
        const fixtureChart = charts.get(decodeURIComponent(chartMatch[1] ?? ""));
        if (fixtureChart !== undefined) {
          data = {
            ...fixtureChart,
            range: url.searchParams.get("range") ?? fixtureChart.range,
            interval: url.searchParams.get("interval") ?? fixtureChart.interval,
          };
        }
      } else if (request.method() === "GET" && newsMatch !== null) {
        const assetId = decodeURIComponent(newsMatch[1] ?? "");
        if (details.has(assetId)) data = { assetId, items: [], cache };
      } else if (request.method() === "POST" && refreshMatch !== null) {
        const assetId = decodeURIComponent(refreshMatch[1] ?? "");
        if (details.has(assetId)) {
          const body = request.postDataJSON() as { readonly sections?: readonly string[] };
          data = {
            outcomes: (body.sections ?? []).map((section) => ({
              assetId,
              section,
              outcome: "REFRESHED",
              cache,
            })),
          };
        }
      } else if (request.method() === "GET" && positionMatch !== null) {
        const position = positionsById.get(decodeURIComponent(positionMatch[1] ?? ""));
        if (position !== undefined) {
          data = { position, ledger: [], thesis: null, targets: [] };
        }
      } else if (request.method() === "GET" && positionResourceMatch !== null) {
        const assetId = decodeURIComponent(positionResourceMatch[1] ?? "");
        if (positionsById.has(assetId)) {
          const resource = positionResourceMatch[2];
          data =
            resource === "ledger-events"
              ? { assetId, events: [], version: 1 }
              : resource === "targets"
                ? []
                : null;
        }
      }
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
    rootClientWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyClientWidth: document.body.clientWidth,
    bodyWidth: document.body.scrollWidth,
    shell: (() => {
      const shell = document.querySelector<HTMLElement>("[data-desktop-shell]");
      if (shell === null) return null;
      const rect = shell.getBoundingClientRect();
      const style = window.getComputedStyle(shell);
      return {
        clientWidth: shell.clientWidth,
        scrollWidth: shell.scrollWidth,
        left: rect.left,
        right: rect.right,
        width: rect.width,
        computedWidth: style.width,
        minWidth: style.minWidth,
        maxWidth: style.maxWidth,
        overflowX: style.overflowX,
      };
    })(),
    viewportOverflow: Array.from(document.body.querySelectorAll<HTMLElement>("*"))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        const overflow = Math.max(0, rect.right - window.innerWidth, -rect.left);
        const className =
          typeof element.className === "string"
            ? element.className
            : (element.getAttribute("class") ?? "");
        return {
          element: `${element.tagName.toLowerCase()}${element.id === "" ? "" : `#${element.id}`}${
            className === "" ? "" : `.${className.split(/\s+/).join(".")}`
          }`,
          overflow,
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
          left: rect.left,
          right: rect.right,
          width: rect.width,
          display: style.display,
          position: style.position,
          minWidth: style.minWidth,
          maxWidth: style.maxWidth,
          overflowX: style.overflowX,
          overflowY: style.overflowY,
          scrollbarGutter: style.scrollbarGutter,
        };
      })
      .filter((entry) => entry.overflow > 1)
      .sort((left, right) => right.overflow - left.overflow)
      .slice(0, 12),
  }));
  const diagnostic = `${label}: horizontal dimensions\n${JSON.stringify(dimensions, null, 2)}`;
  expect(dimensions.rootClientWidth, diagnostic).toBeLessThanOrEqual(dimensions.viewport + 1);
  expect(dimensions.bodyClientWidth, diagnostic).toBeLessThanOrEqual(dimensions.viewport + 1);
  expect(dimensions.bodyWidth, diagnostic).toBeLessThanOrEqual(dimensions.viewport + 1);
  expect(dimensions.shell, diagnostic).not.toBeNull();
  if (dimensions.shell !== null) {
    expect(dimensions.shell.left, diagnostic).toBeGreaterThanOrEqual(-1);
    expect(dimensions.shell.right, diagnostic).toBeLessThanOrEqual(dimensions.viewport + 1);
    expect(dimensions.shell.width, diagnostic).toBeLessThanOrEqual(dimensions.viewport + 1);
    expect(dimensions.shell.scrollWidth, diagnostic).toBeLessThanOrEqual(
      dimensions.shell.clientWidth + 1,
    );
  }
}
