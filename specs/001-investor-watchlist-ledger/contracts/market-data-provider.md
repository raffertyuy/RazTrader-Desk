# Market Data Provider Contract

**Feature**: `001-investor-watchlist-ledger`  
**Contract version**: `1.0.0`  
**Primary adapter**: Yahoo Finance through `yahoo-finance2@4.0.0`  
**Runtime baseline**: Node.js `>=22.3.0`

## Purpose and boundary

`MarketDataProvider` is the only application boundary allowed to obtain external market
data. The first implementation uses Yahoo Finance, but every consumer works with the
provider-neutral types in this document. Yahoo response objects, URLs, cookies, crumbs,
errors, and package types must not cross this boundary.

The boundary has five cooperating parts:

1. `YahooMarketDataProvider` performs validated, server-side provider calls.
2. `YahooMarketDataNormalizer` converts provider responses into the normalized types below.
3. `CachedMarketDataService` applies request coalescing, cache policy, retry, backoff, and
   stale fallback around any `MarketDataProvider` implementation.
4. `MarketDataCacheRepository` persists normalized payloads and metadata in SQLite.
5. Route handlers serialize application DTOs defined by `contracts/openapi.yaml`; client
   components never import the provider adapter or `yahoo-finance2`.

The provider does not read or write the portfolio ledger, preferences, watchlist, theses,
or targets. It does not decide accounting values or currency aggregates. Provider DTOs use
decimal strings so callers decide deliberately where conversion to a JavaScript number is
safe for display-only charting.

## TypeScript interface

The following is the normative logical interface. Concrete source paths may add imports or
split types across files without changing the behavior.

```ts
type DecimalString = string;
type Instant = string; // RFC 3339 UTC instant
type CurrencyCode = string; // validated ISO-style uppercase three-letter code

type ProviderName = "YAHOO";
type AssetType = "US_STOCK" | "US_ETF" | "SG_STOCK" | "SG_ETF" | "FOREX";
type ChartInterval =
  "1m" | "2m" | "5m" | "15m" | "30m" | "60m" | "90m" | "1h" | "1d" | "5d" | "1wk" | "1mo" | "3mo";

type MarketSession =
  "PRE_MARKET" | "REGULAR" | "POST_MARKET" | "CLOSED" | "FOREX_WEEKDAY" | "UNKNOWN";

interface ProviderRequestContext {
  /** Fresh signal created for this logical attempt, never a process-lifetime signal. */
  readonly signal: AbortSignal;
  readonly requestId: string;
  readonly attemptedAt: Instant;
  readonly locale: string;
}

interface AssetSearchRequest {
  readonly query: string; // trimmed, 1..100 Unicode code points
  readonly marketHint?: "US" | "SG" | "FOREX";
  readonly limit: number; // 1..20
}

interface ProviderAssetRef {
  readonly provider: ProviderName;
  readonly providerSymbol: string; // canonical, validated, at most 32 characters
}

interface AssetCandidate extends ProviderAssetRef {
  readonly displaySymbol: string;
  readonly name: string;
  readonly assetType: AssetType;
  readonly exchangeCode: string | null;
  readonly exchangeName: string | null;
  readonly exchangeTimezone: string | null;
  readonly currency: CurrencyCode | null;
  readonly identityStatus: "CONFIRMED" | "PARTIAL";
}

interface NormalizedQuote extends ProviderAssetRef {
  readonly currency: CurrencyCode;
  readonly regularMarketPrice: DecimalString | null;
  readonly regularMarketPreviousClose: DecimalString | null;
  readonly regularMarketOpen: DecimalString | null;
  readonly regularMarketDayLow: DecimalString | null;
  readonly regularMarketDayHigh: DecimalString | null;
  readonly regularMarketVolume: DecimalString | null;
  readonly regularMarketChange: DecimalString | null;
  readonly regularMarketChangePercent: DecimalString | null;
  readonly regularMarketTime: Instant | null;
  readonly preMarketPrice: DecimalString | null;
  readonly preMarketChange: DecimalString | null;
  readonly preMarketChangePercent: DecimalString | null;
  readonly preMarketTime: Instant | null;
  readonly postMarketPrice: DecimalString | null;
  readonly postMarketChange: DecimalString | null;
  readonly postMarketChangePercent: DecimalString | null;
  readonly postMarketTime: Instant | null;
  readonly session: MarketSession;
  readonly exchangeDelayMinutes: number | null;
  readonly sourceLabel: string;
}

interface ChartRequest extends ProviderAssetRef {
  readonly period1: Instant;
  readonly period2: Instant;
  readonly interval: ChartInterval;
  readonly includePrePost: boolean;
  readonly includeEvents: boolean;
}

interface ChartBar {
  readonly time: Instant;
  readonly open: DecimalString;
  readonly high: DecimalString;
  readonly low: DecimalString;
  readonly close: DecimalString;
  readonly adjustedClose: DecimalString | null;
  readonly volume: DecimalString | null;
}

interface DividendEvent {
  readonly eventId: string;
  readonly exDate: Instant;
  readonly paymentDate: Instant | null;
  readonly amount: DecimalString;
  readonly currency: CurrencyCode;
}

interface SplitEvent {
  readonly eventId: string;
  readonly date: Instant;
  readonly numerator: DecimalString;
  readonly denominator: DecimalString;
}

interface NormalizedChart extends ProviderAssetRef {
  readonly currency: CurrencyCode;
  readonly exchangeTimezone: string;
  readonly interval: ChartInterval;
  readonly bars: readonly ChartBar[];
  readonly dividends: readonly DividendEvent[];
  readonly splits: readonly SplitEvent[];
}

interface FundamentalSnapshot extends ProviderAssetRef {
  readonly currency: CurrencyCode | null;
  readonly open: DecimalString | null;
  readonly previousClose: DecimalString | null;
  readonly dayLow: DecimalString | null;
  readonly dayHigh: DecimalString | null;
  readonly fiftyTwoWeekLow: DecimalString | null;
  readonly fiftyTwoWeekHigh: DecimalString | null;
  readonly volume: DecimalString | null;
  readonly averageVolume: DecimalString | null;
  readonly marketCapitalization: DecimalString | null;
  readonly trailingPe: DecimalString | null;
  readonly forwardPe: DecimalString | null;
  readonly trailingEps: DecimalString | null;
  readonly forwardEps: DecimalString | null;
  readonly dividendRate: DecimalString | null;
  readonly dividendYield: DecimalString | null;
  readonly exDividendDate: Instant | null;
  readonly nextEarningsDates: readonly Instant[];
}

interface AnalystTargetSnapshot extends ProviderAssetRef {
  readonly currency: CurrencyCode | null;
  readonly low: DecimalString | null;
  readonly mean: DecimalString | null;
  readonly median: DecimalString | null;
  readonly high: DecimalString | null;
  readonly analystCount: number | null;
  /** Yahoo does not currently supply a reliable target horizon. */
  readonly horizon: string | null;
  readonly asOf: Instant | null;
  readonly sourceLabel: string;
}

interface EarningsSnapshot extends ProviderAssetRef {
  readonly nextDates: readonly Instant[];
  readonly isEstimate: boolean | null;
  readonly quarterly: readonly {
    period: string;
    actualEps: DecimalString | null;
    estimatedEps: DecimalString | null;
  }[];
}

interface ProviderNewsItem extends ProviderAssetRef {
  readonly providerItemId: string | null;
  readonly headline: string;
  readonly publisher: string;
  readonly publishedAt: Instant;
  readonly summary: string | null;
  readonly articleUrl: string;
  readonly thumbnailUrl: string | null;
  readonly relatedProviderSymbols: readonly string[];
}

interface ProviderCapabilities {
  readonly provider: ProviderName;
  readonly maxQuoteBatchSize: number;
  readonly chartIntervals: readonly ChartInterval[];
  readonly supportsBatchQuotes: boolean;
  readonly supportsSearch: boolean;
  readonly supportsNews: boolean;
  readonly supportsDividends: boolean;
  readonly supportsSplits: boolean;
  readonly supportsFundamentals: boolean;
  readonly supportsAnalystTargets: boolean;
  readonly supportsEarnings: boolean;
  readonly guaranteesRealtime: false;
}

interface MarketDataProvider {
  readonly name: ProviderName;
  readonly capabilities: ProviderCapabilities;

  searchAssets(
    request: AssetSearchRequest,
    context: ProviderRequestContext,
  ): Promise<readonly AssetCandidate[]>;

  getQuotes(
    assets: readonly ProviderAssetRef[],
    context: ProviderRequestContext,
  ): Promise<ReadonlyMap<string, ProviderItemResult<NormalizedQuote>>>;

  getChart(request: ChartRequest, context: ProviderRequestContext): Promise<NormalizedChart>;

  getFundamentals(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<FundamentalSnapshot>;

  getAnalystTargets(
    asset: ProviderAssetRef,
    context: ProviderRequestContext,
  ): Promise<AnalystTargetSnapshot>;

  getEarnings(asset: ProviderAssetRef, context: ProviderRequestContext): Promise<EarningsSnapshot>;

  getNews(
    asset: ProviderAssetRef,
    limit: number,
    context: ProviderRequestContext,
  ): Promise<readonly ProviderNewsItem[]>;
}
```

`getQuotes` returns an entry for every requested canonical symbol. A missing key is a provider
contract violation. Per-item failure allows one bad or delisted symbol to coexist with valid
batch results.

```ts
type ProviderItemResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: ProviderFailure };

type ProviderFailureCode =
  | "INVALID_REQUEST"
  | "UNSUPPORTED_ASSET"
  | "NOT_FOUND"
  | "NO_DATA"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "NETWORK"
  | "UPSTREAM_UNAVAILABLE"
  | "UPSTREAM_RESPONSE_CHANGED"
  | "CANCELLED"
  | "UNKNOWN";

interface ProviderFailure {
  readonly provider: ProviderName;
  readonly code: ProviderFailureCode;
  readonly retryable: boolean;
  readonly retryAfterSeconds: number | null;
  readonly safeMessage: string;
  readonly occurredAt: Instant;
}
```

`safeMessage` is suitable for a local UI but must not contain a response body, cookie, crumb,
stack trace, arbitrary URL, local path, portfolio note, or raw imported content.

## Yahoo adapter mapping

The Yahoo adapter uses one server-only `YahooFinance` instance. Keeping one instance preserves
the library's in-memory cookie jar, crumb handling, and process-local request queue. The
adapter must be guarded by `server-only` (or an equivalent server import boundary).

Recommended initialization:

```ts
const yahoo = new YahooFinance({
  queue: { concurrency: 2, interval: 250 },
  validation: {
    logErrors: false,
    logOptionsErrors: false,
    allowAdditionalProps: true,
  },
});
```

A new timeout signal is supplied for each attempt:

```ts
const moduleOptions = {
  fetchOptions: { signal: AbortSignal.timeout(8_000) },
};
```

Do not put `AbortSignal.timeout(...)` in the singleton constructor: that signal would expire
once relative to process startup and remain aborted for later requests.

| Provider-neutral operation | `yahoo-finance2` operation                                               | Constraints                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `searchAssets`             | `search(query, {quotesCount, newsCount: 0, region, lang})`               | Filter to supported equity, ETF, and currency results; enrich a selected result because search does not reliably supply currency/timezone. |
| `getQuotes`                | `quote(symbols, {return: "map", fields: [...]})`                         | The only Yahoo operation that batches symbols. Chunk to at most 50 even though `quoteCombine` defaults to 100.                             |
| `getChart`                 | `chart(symbol, {period1, period2, interval, includePrePost, events: "div | split", return: "array"})`                                                                                                                 | Long ranges use daily/weekly intervals. Intraday history is provider-limited. Drop invalid/incomplete OHLC bars and keep gaps explicit. |
| `getFundamentals`          | `quote()` plus `quoteSummary()`                                          | Request only `summaryDetail`, `defaultKeyStatistics`, `financialData`, and `calendarEvents` as applicable.                                 |
| `getAnalystTargets`        | `quoteSummary(..., {modules: ["financialData"]})`                        | Yahoo supplies values/count but not a dependable target horizon or as-of timestamp; return null and let the UI say so.                     |
| `getEarnings`              | `quoteSummary()`                                                         | Use `calendarEvents`, `earnings`, and `earningsHistory` only when required.                                                                |
| `getNews`                  | `search(providerSymbol, {quotesCount: 0, newsCount: limit})`             | Current typed news has no guaranteed summary. Never scrape article pages.                                                                  |

The adapter keeps upstream validation enabled. It must not continue with
`FailedYahooValidationError.result`; response-shape changes become
`UPSTREAM_RESPONSE_CHANGED`, allowing the cache service to return the last successful data.
HTTP/network errors are classified without leaking upstream bodies.

Yahoo is unofficial, may delay data, may change or withdraw fields, and provides no service
level agreement. A delisted instrument can lose all Yahoo chart history. `quoteSourceName`,
`exchangeDataDelayedBy`, provider timestamps, and market state are preserved through
normalization whenever supplied. The application must never label Yahoo data as guaranteed
real-time.

## Symbol and request safety

- Routes accept an asset ID or a structured provider asset reference, never a URL.
- Only the server maps an asset to a Yahoo canonical symbol.
- A canonical symbol is at most 32 characters and may contain only the deliberately supported
  Yahoo symbol alphabet after alias normalization. `BRK.B` becomes `BRK-B`, Singapore hints
  can produce `.SI`, and slash-form forex becomes `=X` form.
- Supported normalized asset types are US stock/ETF, Singapore stock/ETF, and forex only.
- Provider hosts are compile-time configuration. User input cannot change
  `query2.finance.yahoo.com` or any other upstream host.
- No fallback may bypass CAPTCHA, robots, access controls, cookies, throttling, or another
  provider protection. An outage yields cached/stale/unavailable data.

## Normalization invariants

1. Provider numbers become finite decimal strings. `NaN`, infinity, negative volume, malformed
   ranges, and impossible OHLC relationships fail normalization; they never become zero.
2. Timestamps become RFC 3339 UTC instants. Exchange timezone is retained separately.
3. Daily chart bars are strictly ascending and unique by normalized time. Exact duplicates are
   coalesced; conflicting duplicates fail that data point and are recorded diagnostically.
4. A bar lacking any of open, high, low, or close is omitted or represented as explicit
   whitespace by the chart application service. It is not repaired with another price.
5. Raw and adjusted price bases are not mixed. Technical indicators use the same documented
   close series as the displayed candles.
6. Regular-session change remains separate from pre/post-market change. Extended prices retain
   their own timestamp and comparison fields.
7. Unsupported fields are `NOT_APPLICABLE`; absent provider fields are `UNAVAILABLE`. Neither
   becomes a numeric zero.
8. Provider, source label, source timestamp, retrieval timestamp, cache state, and session are
   exposed to application DTOs.

FX conversion is an explicit quote capability and cache kind. For native currency `AAA` and
base currency `BBB`, the application first requests canonical direct pair `AAABBB=X`; only when
that pair is unavailable may it request inverse `BBBAAA=X` and derive the exact reciprocal while
retaining the inverse symbol/source in provenance. Equal currencies use identity `1` without a
provider request. Missing, zero, malformed, or too-stale FX leaves the aggregate incomplete and
never causes unlike native amounts to be added.

## Cache-service contract

Caching wraps the provider; it is not an implementation detail inside the adapter.

```ts
type MarketDataKind =
  "SEARCH" | "QUOTE" | "CHART" | "FUNDAMENTALS" | "ANALYST_TARGETS" | "EARNINGS" | "NEWS" | "FX";

type FreshnessState =
  "LIVEISH" | "DELAYED" | "FRESH" | "CACHED" | "STALE" | "UNAVAILABLE" | "NOT_APPLICABLE";

interface CacheKey {
  readonly provider: ProviderName;
  readonly kind: MarketDataKind;
  readonly canonicalSymbol: string;
  readonly requestSignature: string;
  readonly normalizerSchemaVersion: number;
}

interface CacheMetadata {
  readonly provider: ProviderName;
  readonly sourceLabel: string;
  readonly sourceTimestamp: Instant | null;
  readonly retrievedAt: Instant | null;
  readonly lastSuccessfulAt: Instant | null;
  readonly freshUntil: Instant | null;
  readonly staleSince: Instant | null;
  readonly state: FreshnessState;
  readonly session: MarketSession;
  readonly ageSeconds: number | null;
  readonly revalidating: boolean;
  readonly lastFailure: ProviderFailure | null;
}

interface CachedResult<T> {
  readonly data: T | null;
  readonly cache: CacheMetadata;
}

interface CacheReadOptions {
  readonly forceRevalidate: boolean;
  readonly allowStale: boolean;
}
```

`requestSignature` is a canonical hash of normalized request parameters. It must include chart
range/interval/pre-post selection and news limit; argument ordering must not create different
keys. Cache payloads store only normalized DTOs, never cookie jars, raw response bodies, stack
traces, notes, or arbitrary URLs.

Suggested initial freshness policy:

| Data kind                       | Fresh while visible/open |                Closed or background policy | Stale retention                                              |
| ------------------------------- | -----------------------: | -----------------------------------------: | ------------------------------------------------------------ |
| Selected quote                  |               60 seconds |          revalidate when visible and stale | keep last success until superseded or explicit cache pruning |
| Broad watchlist quote and FX    |                5 minutes |          revalidate when visible and stale | same                                                         |
| Chart                           |               15 minutes | 6 hours when the relevant market is closed | same                                                         |
| News                            |               15 minutes |                                     1 hour | keep recent bounded set                                      |
| Fundamentals, targets, earnings |                  6 hours |                                   24 hours | same                                                         |
| Search                          |                 24 hours |                                   24 hours | 7 days                                                       |

The selected-asset client timer runs at no less than 60 seconds and the broad watchlist timer
at no less than five minutes. Timers pause while `document.visibilityState` is not `visible`.
On visibility restoration, the client performs one local stale check rather than replaying
missed intervals.

For a cache miss or expired entry, concurrent equivalent requests share one in-flight promise.
Rejected promises are removed from the singleflight map. Manual refresh may bypass `freshUntil`
but still joins the same in-flight request and respects provider concurrency.

Retry only timeout, network, HTTP 429, and HTTP 5xx failures. Use at most two total attempts,
full jitter, and `Retry-After` when supplied. Invalid requests, unsupported assets, not found,
no data, and validation failures are not retried. Repeated failures create a negative backoff
of approximately 1, 2, 5, then 15 minutes. A failure updates `lastFailure` and `lastAttemptAt`
but never overwrites the last successful payload or its timestamps.

## News safety and deduplication

Yahoo's current typed search-news result guarantees only an item ID, title, publisher, link,
publish time, type, optional thumbnail resolutions, and related tickers. It does not guarantee
an article summary.

- Do not fetch or scrape article pages. Missing summary remains null and the UI displays
  `Not available`.
- Render headline, publisher, and any future summary as bounded plain text. Do not use
  `dangerouslySetInnerHTML` or execute provider markup.
- Normalize control characters and enforce field limits before persistence.
- Deduplicate first by valid provider item ID, then canonical HTTPS article URL, then a stable
  hash of normalized headline, publisher, and publication time.
- Article navigation is user-initiated and HTTPS-only. The UI displays the destination host and
  uses `target="_blank"`, `rel="noopener noreferrer"`, and `referrerPolicy="no-referrer"`.
- Never server-fetch the article URL. A thumbnail may be used only over HTTPS from the explicit
  Yahoo image-host allowlist (for example an exact host or subdomain of `yimg.com`) with bounded
  dimensions, response size, content type, and timeout. Otherwise omit it.

## Testing obligations

Normal tests use recorded, reviewed fixtures and a fake `MarketDataProvider`; they never need
live Yahoo access.

- Contract tests cover every success/failure discriminator, batch partial failure, timeout,
  cancellation, rate limiting, validation drift, no data, and delisted symbols.
- Normalizer tests cover aliases, supported asset filtering, nullable fields, session mapping,
  decimal/date conversion, invalid OHLC, duplicate timestamps, and news URL handling.
- Cache integration tests cover fresh hits, stale-while-revalidate, restart persistence,
  singleflight, batching, retry/backoff, older provider timestamps, and preservation of last
  success after failure.
- Optional live smoke tests are separately invoked, rate-limited, non-blocking for normal test
  runs, and must not persist raw provider payloads into source control.

## Upstream references

- Yahoo Finance2 v4 release: <https://github.com/gadicc/yahoo-finance2/releases/tag/v4.0.0>
- Yahoo Finance2 v4 migration guide: <https://raw.githubusercontent.com/gadicc/yahoo-finance2/v4.0.0/docs/UPGRADING.md>
- Yahoo Finance2 modules: <https://jsr.io/@gadicc/yahoo-finance2/doc/modules>
- Yahoo Finance2 concurrency: <https://github.com/gadicc/yahoo-finance2/blob/v4.0.0/docs/concurrency.md>
- Yahoo API terms: <https://legal.yahoo.com/us/en/yahoo/terms/product-atos/apiforydn/index.html>

The package's MIT license does not grant rights to Yahoo data. This local personal application
must document the unofficial source and limitations; distribution, hosting, redistribution,
or commercial use requires a fresh terms and legal review.
