# Data Sources

## Source policy

RazTrader Desk uses Yahoo Finance through the server-only `yahoo-finance2` adapter as its default
zero-cost market-data source. Optional hybrid mode includes a server-only IBKR Client Portal
Gateway adapter and routing policy for read-only quotes, FX, and charts through one year. IBKR never
becomes a startup requirement and no portfolio or trading endpoint is implemented. IBKR enriches
market data for existing local assets only; it does not import brokerage holdings or watchlist
membership. Hybrid mode uses Yahoo fallback when IBKR is unavailable, unsupported, or not
entitled. Yahoo is unofficial, may be
delayed, rate-limited, incomplete, changed, or unavailable, and supplies no service-level or
real-time guarantee. The application is useful without it: user data lives in SQLite and the last
successful normalized market payload may remain available with an honest cached or stale label.

Yahoo objects never reach browser components, accounting, or the database unchanged. The
adapter validates canonical symbols, calls a fixed provider library, and maps results into the
provider-neutral types in `src/domain/market-data/types.ts`. The cache stores only those
normalized values and safe failure metadata. Browser components never call Yahoo or accept a
provider URL, and Cache Storage is not a market-data source.

## Runtime modes

| `RAZ_MARKET_DATA_MODE` | Provider behavior                                                                            | Intended use                                                   |
| ---------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `yahoo`                | Makes bounded server-side Yahoo requests and persists normalized successes/failures          | Normal local use                                               |
| `hybrid`               | Yahoo research/search plus IBKR-preferred eligible data and explicit Yahoo fallback          | Optional authenticated local market data                       |
| `ibkr`                 | Strict read-only IBKR path for IBKR-owned capabilities                                       | Diagnostics without silent Yahoo fallback                      |
| `offline`              | Makes no upstream request; cache misses are unavailable and prior successes can remain stale | Deliberate server-reachable provider-degradation testing/use   |
| `fixture`              | Reads deterministic reviewed test data                                                       | Automated tests only; requires `RAZ_ENABLE_TEST_FIXTURES=true` |

An outage in Yahoo mode never falls through to fixtures. Unknown modes and unguarded fixture
mode fail closed. Fixture values identify provider `FIXTURE` and must never be presented as
live Yahoo data.

### IBKR session and local-ownership boundary

Client Portal requires `/iserver/accounts` before market-data snapshots and recommends `/tickle`
while a session is actively used. RazTrader calls only those exact session operations, bounds and
discards their bodies without parsing, and never stores, logs, returns, caches, backs up, exports,
or otherwise uses the identifiers they contain. Authentication status projects only allowlisted
booleans; public status text is locally authored.

The local watchlist owns membership and ordering. `ledger_events` remains the only source of
portfolio membership, quantities, and accounting. No broker watchlist, holding, balance,
transaction, execution, or order is read into either source.

## Capabilities

The Yahoo adapter currently normalizes:

- supported US and Singapore equity/ETF and forex search candidates;
- quotes, including regular, pre-market, and post-market fields when supplied;
- batched quotes in chunks of at most 50 symbols;
- chart OHLCV, dividends, and splits for supported Yahoo intervals;
- selected fundamental metrics;
- analyst price-target values and count;
- earnings dates/history where present;
- search-news metadata; and
- direct FX quotes.

Search is always user-selectable. The application does not silently choose an ambiguous
instrument. Friendly aliases are separate from provider identity: examples include
`BRK.B` -> `BRK-B`, `ES3` -> `ES3.SI`, and `USD/SGD` -> `USDSGD=X`.

Not every capability applies to every asset. ETF, forex, delisted, or thinly covered
instruments can legitimately lack fundamental, dividend, earnings, or analyst data. The UI
distinguishes **Not applicable** from **Not available** and does not turn either into zero.

## Provider request controls

- Yahoo code runs only on the Node server; importing it in a client environment throws.
- IBKR code also runs only on the Node server and accepts only the fixed HTTPS loopback gateway
  origin.
- Routes accept asset IDs or bounded structured symbol searches, never arbitrary URLs.
- Provider symbols must match the supported uppercase alphabet and are at most 32 characters.
- One `YahooFinance` singleton shares its cookie/crumb jar and queue.
- The library queue uses concurrency `2` with a 250 ms interval.
- Yahoo and IBKR execute through separate provider-scoped cache services. Routing happens above
  those caches so a Yahoo fallback cannot overwrite or masquerade as an IBKR cache entry.
- One shared IBKR governor starts at most 10 requests per second. Historical reads use at most five
  active requests, account bootstrap is singleflight per authenticated client session, and
  keepalive runs only on active market-data calls at intervals of at least 60 seconds.
- Identifier-bearing session responses are limited to 64 KiB and discarded. Parsed
  contract/market-data responses are limited to 1 MiB. Diagnostics time out after five seconds and
  market-data operations after ten seconds.
- IBKR history accepts at most 1,000 normalized bars per response; chart ranges longer than one year
  stay on Yahoo.
- LAN scripts set an explicit LAN runtime flag. They disable IBKR reads automatically; hybrid mode
  uses Yahoo directly and strict `ibkr` mode remains unavailable.
- Each application attempt gets a fresh eight-second abort timeout.
- Quotes are chunked to 50 symbols, news limits are 1-50, and searches return at most 20.
- Validation/normalization failures become safe `UPSTREAM_RESPONSE_CHANGED` results. Raw
  response bodies, cookies, crumbs, stacks, and arbitrary URLs are not returned or cached.
- No code bypasses CAPTCHA, robots, cookies, throttling, or other provider controls.

Each provider-scoped cache wrapper makes at most two total attempts for retryable timeout, network,
rate-limit, or upstream-server failures. The IBKR transport itself does not automatically retry;
its documented snapshot flow uses one subscription/preflight read and one data read after 500 ms.
Invalid requests, not-found/no-data outcomes, and response-shape failures are not retried. Cache
deserialization verifies that the stored provider matches the executing provider before either
fresh or stale data is returned. See [market-data caching](market-data-caching.md).

## Source, time, session, and freshness

These labels answer different questions:

| Field                 | Meaning                                                                             |
| --------------------- | ----------------------------------------------------------------------------------- |
| Provider/source label | Who supplied the value; Yahoo labels explicitly say unofficial and possibly delayed |
| Source timestamp      | When the provider says the market observation applies; may be absent                |
| Retrieved at          | When the local application successfully obtained and normalized it                  |
| Last successful at    | Most recent successful local fetch for that cache key                               |
| Fresh until           | Local cache-policy boundary, not a market-data guarantee                            |
| Session               | Provider-derived market state for the quoted value                                  |
| Freshness state       | How the current response relates to provider/cache availability                     |

Normalized sessions are:

- `PRE_MARKET`: a pre-market value where supplied;
- `REGULAR`: regular exchange session;
- `POST_MARKET`: after-hours value where supplied;
- `CLOSED`: exchange closed;
- `FOREX_WEEKDAY`: forex weekday trading context; and
- `UNKNOWN`: provider state could not be mapped safely.

Normalized freshness states include:

- `FRESH`: obtained from the selected provider in this refresh;
- `CACHED`: a still-fresh normalized SQLite success;
- `STALE`: the freshness boundary passed or a refresh failed, but a prior success is retained;
- `UNAVAILABLE`: no usable normalized value exists;
- `DELAYED`/`LIVEISH`: descriptive provider timing states where a transport DTO can support
  them, never a guarantee of exchange-grade real time; and
- `NOT_APPLICABLE`: the capability does not make sense for the asset.

Age is calculated from the provider source timestamp when available. `freshUntil` only controls
when the local app may ask again. A one-minute cache does not mean the observation is one minute
old or real time.

The desktop UI applies this visibility contract:

- source label, source observation, and freshness appear in the relevant row or region header;
- market session appears wherever it applies;
- stale/provider-error values show last-success time inline, while fresh values expose it through
  a labelled details disclosure;
- timestamps render in the saved user timezone and expose the full absolute timestamp to
  assistive technology; and
- provider-sourced, user-entered, calculated, and AI-generated/read-only classifications remain
  visually and semantically distinct.

No unavailable, not-applicable, or incomplete value may be changed to zero. A provider outage
keeps the browser and local server online: local portfolio, ledger, import, backup, preferences,
and read-only AI-context workflows remain available while eligible normalized SQLite values carry
honest stale provenance. If the local server itself is unreachable, there is no application
offline shell or browser-held private-data replica.

## Quotes and FX

Regular-session price/change remains distinct from pre/post-market values and their own times.
The normalizer rejects malformed/non-finite decimals rather than repairing them. Chart bars
require complete, internally consistent OHLC values, are ordered and deduplicated, and keep gaps
explicit.

Display formatting never changes those authoritative decimal strings. The desktop presentation
uses these bounded conventions:

- currency totals, gains/losses, fees, and cost bases use at most two decimal places;
- percentages use two decimal places and valuation ratios use at most two;
- US security prices use two decimals at or above USD 1 and retain four below USD 1;
- Singapore security prices retain up to three decimals because SGX bid sizes can be as small as
  SGD 0.001;
- FX quotes and conversion rates use four decimals; and
- share quantities retain up to four decimals while counts and volumes render as grouped whole
  numbers.

These choices follow the current [SEC pricing-increment rule](https://www.sec.gov/newsroom/speeches-statements/atkins-statement-minimum-pricing-increments-access-fee-caps-061126),
the [SGX minimum-bid-size rules](https://rulebook.sgx.com/rulebook/83-orders), and the conventional
fourth-decimal FX pip described by
[CME Group](https://www.cmegroup.com/education/files/understanding-fx-futures.pdf). Currency totals
follow the currency-decimal model in
[Unicode CLDR](https://unicode.org/cldr/charts/49/supplemental/detailed_territory_currency_information.html).

`RAZ_DEFAULT_TIMEZONE` initializes a new or untouched local profile and defaults to
`Asia/Singapore` (UTC+8 year-round). A timezone saved in Settings takes precedence. All persisted
and API timestamps remain canonical UTC instants; only their visible rendering is localized.

For a conversion from `AAA` to `BBB`, the application requests `AAABBB=X` first. If unavailable,
it may request `BBBAAA=X` and derive the exact reciprocal while labeling the direction and
original source symbol. Same-currency conversion is the identity rate `1` and requires no
provider call. Missing, zero, or invalid rates leave the base portfolio aggregate incomplete;
native subtotals remain authoritative.

## News and external links

The adapter uses Yahoo search news metadata only. It does not fetch or scrape article pages.
Headline, publisher, time, and optional summary are bounded plain text. Items are deduplicated
by provider ID, then canonical safe URL, then stable content identity. Missing summaries remain
unavailable.

Only user-initiated HTTPS article links render. They open with `noopener`, `noreferrer`, and
`no-referrer`. Thumbnails are kept only for HTTPS Yahoo image-host families (`yimg.com` and
`zenfs.com`); otherwise they are omitted.

## Optional live smoke

The deterministic test suites do not require Yahoo. To perform a bounded integration smoke
against the current upstream:

```powershell
npm run test:provider:live
```

Run it as a separate operational observation; it is not a completion gate. The current
`npm run verify` invokes the general Vitest command rather than this explicit script, so any
case in the configured `live-provider` project must remain skipped unless live access is
deliberately enabled. Network denial, Yahoo outage, rate limiting, or upstream change may
produce a valid skipped/failed observation without invalidating fixture-backed tests.

### Release evidence

| Field                         | Value                                                                                                                 |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Last attempted at             | 2026-07-13 (Asia/Singapore)                                                                                           |
| Result                        | PASS: normalized AAPL search and one-symbol quote, 1/1 test in 2.07 s                                                 |
| Command/output record         | Historical `npm run test:provider:live`; [`001` verification](../specs/001-investor-watchlist-ledger/verification.md) |
| Raw provider payload retained | No                                                                                                                    |

This observation proves only that the bounded request worked at that moment. It does not turn
Yahoo into a supported or guaranteed API and does not weaken fixture-backed release tests.
Record any current optional observation separately in the
[`002` verification](../specs/002-desktop-workspace-redesign/verification.md); do not carry the
historical result forward as a new pass.

## Terms and legal revalidation

`yahoo-finance2` is open-source software, but its software license does not grant rights to
Yahoo data. Before distribution, public hosting, commercial use, material data redistribution,
or a provider/module/version change, re-check:

1. current Yahoo API/product terms and acceptable-use restrictions;
2. `yahoo-finance2` version, license, security advisories, and module behavior;
3. exchange-specific real-time/delay and attribution obligations;
4. news headline/link/thumbnail redistribution rights;
5. retention, caching, and public-display rules; and
6. whether the intended runtime/network location is still supported.

Do not describe this local adapter as an official Yahoo API or promise continued availability.

The local-use review was refreshed on 2026-07-13 against the current
[Yahoo Terms of Service](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html) and the
installed `yahoo-finance2@4.0.0` MIT package metadata. This is an engineering record, not legal
advice or a grant of data rights. The app therefore remains single-user/local, stores normalized
stale fallback rather than promising availability, performs no material redistribution, and
requires a new terms/data-rights review before any hosted, commercial, or shared deployment.
