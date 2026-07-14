# Research: Investor Trading Watchlist and Portfolio Ledger

**Date**: 2026-07-13  
**Feature**: `001-investor-watchlist-ledger`  
**Method**: Context7 first, then official vendor documentation and current npm `latest`
metadata. Package versions were checked on 2026-07-13. No live Yahoo response is required
for normal development or automated verification.

## Runtime and application framework

### Decision

Use Node.js 24 LTS as the documented runtime, support Node `>=22.3.0`, and verify in the
workspace's Node 26.4.0 environment. Pin Next.js 16.2.10 with React/React DOM 19.2.7 and strict
TypeScript 7.0.2. Use the App Router, Server Components by default, and small Client Component
leaves for charts, polling, forms, dialogs, themes, and PWA registration.

All database/provider routes explicitly use the Node.js runtime. Native SQLite code remains
server-only; `better-sqlite3` is listed in `serverExternalPackages` if the installed Next
version does not already externalize it. Normal development and production commands bind to
`127.0.0.1`; LAN use is a separate warning-bearing command. The implementation pins ESLint
9.39.5 because the transitive Next 16.2.10 React lint plugins declare and require ESLint 9 APIs;
the originally researched ESLint 10.7.0 produced an incompatible rule-context failure.

### Rationale

- Next 16.2.10 is the current Active LTS release and requires Node 20.9 or newer.
- Node 24 is the current LTS line. Node 20 is end-of-life; Node 22 remains supported, while
  Yahoo Finance 2 v4 requires Node 22 or newer.
- Next's Node runtime and package externalization support native Node modules from route
  handlers and Server Components.
- React 19.2.7 aligns with the current patched React line; React and React DOM remain exact
  version peers.
- Next 16 no longer runs lint as part of `next build`, so lint, strict typecheck, and build are
  separate release gates.

### Alternatives considered

- **Next 15**: mature but only Maintenance LTS and contrary to the current-stable requirement.
- **Vite plus a separate API server**: viable, but adds process and deployment complexity and
  ignores the requested Next App Router baseline.
- **Edge route handlers**: incompatible with local native SQLite and unnecessary for a local
  application.

### Sources

- [Next.js support policy](https://nextjs.org/support-policy)
- [Next.js installation and Node requirement](https://nextjs.org/docs/app/getting-started/installation)
- [Next.js 16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16)
- [Next.js runtime configuration](https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config#runtime)
- [Next.js server package externalization](https://nextjs.org/docs/app/api-reference/config/next-config-js/serverExternalPackages)
- [Node release schedule](https://nodejs.org/en/about/previous-releases)
- [React versions](https://react.dev/versions)

## Styling, accessible primitives, and themes

### Decision

Use Tailwind CSS 4.3.2 through `@tailwindcss/postcss` 4.3.2 and PostCSS 8.5.19. Build a small
application-specific component system using semantic HTML plus Radix Dialog/Tabs where focus
management materially benefits. Use Lucide icons with text or accessible names.

Theme preference is `light | dark | system`, persisted in the database and mirrored locally
for pre-hydration application. An inline, nonce-compatible bootstrap sets `data-theme` before
paint, and system mode follows `prefers-color-scheme` changes.

### Rationale

Tailwind 4 provides current Next integration, automatic source detection, and a concise token
layer. A small local component set avoids importing a large generated design system while
retaining accessible focus and dialog behavior.

### Alternatives considered

- **Generated shadcn/ui tree**: useful for broad products but creates substantial copied code
  and ownership for this focused interface.
- **CSS modules only**: capable, but slower to keep a consistent responsive theme across the
  required surface.

### Sources

- [Tailwind Next.js installation](https://tailwindcss.com/docs/installation/framework-guides/nextjs)
- [Tailwind dark mode](https://tailwindcss.com/docs/dark-mode)
- [Tailwind browser compatibility](https://tailwindcss.com/docs/compatibility)

## Local persistence and migrations

### Decision

Use Drizzle ORM 0.45.2, Drizzle Kit 0.31.10, and `better-sqlite3` 12.11.1. Keep one
process-wide database connection (safe across Next development reloads), set a 5-second busy
timeout, and enable:

```text
PRAGMA foreign_keys = ON
PRAGMA journal_mode = WAL
PRAGMA synchronous = FULL
```

Schema is code-first; reviewed SQL migrations and snapshots are committed. `drizzle-kit
generate` creates migrations, while a standalone application migrator applies pending files
before local development or production start. `drizzle-kit push` is not a normal workflow.

Repository interfaces own reads/writes. Current positions are deterministic projections of
ledger events and are not a second authoritative table. Import and restore use synchronous
`BEGIN IMMEDIATE` transactions with no provider, filesystem, or asynchronous work inside.

### Rationale

Drizzle provides typed SQL, explicit schema, reviewable migrations, direct transaction access,
and no heavyweight generated runtime. `better-sqlite3` is well suited to a local single-writer
process and supports Node 22–26. `synchronous=FULL` favors financial-state durability over a
small write-throughput gain.

### Alternatives considered

- **Built-in `node:sqlite`**: removes a native dependency, but its Node 24 API and Drizzle
  integration remain release-candidate level.
- **Prisma**: strong migrations and generated types, but a heavier engine/adapter stack and
  less direct control over SQLite pragmas, online backup, and exact TEXT decimals.
- **libSQL client**: useful for future remote hosting but adds a SQLite fork and remote-oriented
  layer with no current need. Portability belongs at the repository boundary.
- **Kysely**: excellent query builder, but Drizzle's schema-to-reviewed-SQL workflow is a better
  fit for this greenfield application.

### Sources

- [Drizzle SQLite setup](https://orm.drizzle.team/docs/sqlite/get-started-sqlite)
- [Drizzle migration generation](https://orm.drizzle.team/docs/drizzle-kit-generate)
- [Drizzle migration application](https://orm.drizzle.team/docs/drizzle-kit-migrate)
- [Drizzle transactions](https://orm.drizzle.team/docs/transactions)
- [`better-sqlite3` API and backup](https://github.com/WiseLibs/better-sqlite3/blob/v12.11.1/docs/api.md)
- [`better-sqlite3` WAL guidance](https://github.com/WiseLibs/better-sqlite3/blob/v12.11.1/docs/performance.md)
- [SQLite transaction behavior](https://sqlite.org/lang_transaction.html)

## Exact decimal representation and accounting

### Decision

Use `decimal.js` 10.6.0 through a project-local clone configured for 50 significant digits,
round-half-even, and non-exponential serialization across the accepted range. Validate plain
decimal strings with at most 38 significant and 18 fractional digits. Store authoritative
quantities, prices, fees, snapshot average costs, and persisted FX rates as normalized SQLite
TEXT, never SQLite REAL/NUMERIC or JavaScript `number`.

Ledger calculations maintain exact total basis and quantity; average cost is derived. Display
rounding is currency/field-specific and never writes back into the ledger. User-entered lexical
precision needed for import evidence is retained in source/provenance fields while the numeric
value is canonicalized for arithmetic.

### Rationale

SQLite NUMERIC affinity and JavaScript binary floating point can lose decimal precision.
Text-backed decimals plus a single domain arithmetic module make weighted-average and reset
behavior deterministic and portable.

### Alternatives considered

- **Integer minor units**: works for currencies but not arbitrary fractional shares, FX, or
  per-unit costs with independently varying scale.
- **SQLite NUMERIC/REAL**: can coerce values to IEEE floating point and preserve only about
  15 significant digits.

### Sources

- [SQLite type affinity](https://www.sqlite.org/datatype3.html)
- [`decimal.js` documentation](https://mikemcl.github.io/decimal.js/)

## CSV parsing and atomic import

### Decision

Use `csv-parse` 7.0.1 synchronous parsing after enforcing the 1 MiB byte limit and fatal UTF-8
decode. Parse records as arrays so duplicate/misordered headers cannot be hidden. Enable BOM,
standard quote escaping, line-ending autodetection, strict column count, and a 16 KiB maximum
record. Keep all values as strings; trim only fields whose semantics require it.

Preview is a pure pipeline: size/decode/parse, strict schema validation, domain validation,
normalization, current-position decision, and optional enrichment. Confirmation captures one
timestamp, recomputes decisions inside one immediate database transaction, and inserts batch,
assets, memberships, snapshots, and empty-thesis initialization atomically. Provider calls
never occur in the write transaction.

### Rationale

The synchronous API is appropriate for the bounded 1 MiB/1,000-row product limit and makes
row/field error mapping and transactional confirmation straightforward. Standards-aware parsing
is safer than manual splitting or browser-dependent parsing.

### Alternatives considered

- **Papa Parse**: capable and browser-friendly, but import is already server-controlled and
  `csv-parse` has precise record/error controls.
- **Manual comma splitting**: fails quoted fields, embedded commas/newlines, and RFC behavior.

### Sources

- [`csv-parse` options](https://csv.js.org/parse/options/)
- [`csv-parse` synchronous API](https://csv.js.org/parse/api/sync/)
- [`csv-parse` errors](https://csv.js.org/parse/errors/)

## Runtime validation and contracts

### Decision

Use Zod 4.4.3 strict objects for route bodies, import rows, backups, provider-normalized data,
and CLI output. Validate financial values as strings before creating Decimal instances; never
coerce them through `number`. Backup schemas use a literal `schemaVersion`, bounded nested
collections, cross-record relationship validation, and reject unknown future versions.

Expose same-origin route handlers with a consistent `{ data, meta }` success and
`{ error: { code, message, fieldErrors?, requestId? } }` failure envelope. State changes require
a valid same-origin `Origin`/fetch context. Provider routes accept asset IDs or validated symbol
queries, never arbitrary URLs.

### Rationale

Zod provides one runtime validation vocabulary and stable field paths for UI/API errors.
Strict objects prevent silent acceptance of unknown backup fields and accidental compatibility
claims.

### Alternatives considered

- **Compile-time types only**: cannot protect route, provider, CSV, or JSON boundaries.
- **JSON Schema as the only validator**: useful for published contracts but insufficient for
  Decimal and cross-record refinements. JSON Schema remains a generated/checked artifact.

### Sources

- [Zod API](https://zod.dev/api)

## Yahoo Finance provider boundary

### Decision

Pin `yahoo-finance2` 4.0.0 and instantiate one server-only `YahooFinance` process singleton so
cookie/crumb state and the library queue are shared. Configure conservative concurrency
(2 requests, 250 ms interval) and a fresh 8-second abort timeout per call. The provider
implements:

- search with user selection;
- chunked batch quotes;
- chart history and dividend events;
- narrowly selected quote-summary modules for metrics, targets, and earnings;
- selected-symbol search news.

Use `chart`, not deprecated historical helpers, for OHLCV/dividend events. Use daily or weekly
intervals for long ranges. Keep runtime validation enabled. Convert all Yahoo shapes in a
separate normalizer before cache/domain/UI use.

Retry at most twice with jitter only for timeout/network/429/5xx failures and honor
`Retry-After`; do not retry validation, missing-data, delisted-symbol, or other 4xx outcomes.
Never scrape article bodies and never consume validation-error raw results in production.

### Rationale

The package consolidates Yahoo cookie/crumb behavior and typed modules while preserving the
required replaceable `MarketDataProvider`. Version 4 is current, requires Node 22+, and removes
browser support that was already unsuitable due to CORS/cookies.

### Alternatives considered

- **Direct undocumented endpoint calls**: smaller dependency but duplicate cookie, validation,
  error, and response-shape maintenance.
- **Alpha Vantage**: the free daily allowance cannot support the required normal usage.
- **HTML scraping**: fragile and unnecessary for core capabilities; prohibited as the normal
  path.

### Sources

- [`yahoo-finance2` v4 release](https://github.com/gadicc/yahoo-finance2/releases/tag/v4.0.0)
- [`yahoo-finance2` migration guide](https://raw.githubusercontent.com/gadicc/yahoo-finance2/v4.0.0/docs/UPGRADING.md)
- [`yahoo-finance2` module guide](https://github.com/gadicc/yahoo-finance2/blob/v4.0.0/docs/README.md)
- [`quote` module](https://jsr.io/@gadicc/yahoo-finance2/doc/modules/quote)
- [`chart` module](https://jsr.io/@gadicc/yahoo-finance2/doc/modules/chart)
- [`quoteSummary` module](https://jsr.io/@gadicc/yahoo-finance2/doc/modules/quoteSummary)
- [`search` module](https://jsr.io/@gadicc/yahoo-finance2/doc/modules/search)
- [Yahoo API terms](https://legal.yahoo.com/us/en/yahoo/terms/product-atos/apiforydn/index.html)

## Persistent caching, polling, and degraded behavior

### Decision

Make the SQLite cache authoritative for market-data fallback. Cache normalized payloads keyed
by provider, capability, canonical symbol, request signature, and schema version, with
`sourceAt`, `lastSuccessAt`, `fetchedAt`, `freshUntil`, last attempt/error, and payload. Use a
process singleflight map so concurrent requests share one promise.

Default fresh intervals:

| Capability                      | Fresh interval                             |
| ------------------------------- | ------------------------------------------ |
| Selected quote                  | 60 seconds                                 |
| Broad quote batch and FX        | 5 minutes                                  |
| Chart                           | 15 minutes while open; 6 hours when closed |
| News                            | 15 minutes                                 |
| Fundamentals, targets, earnings | 6 hours                                    |
| Search                          | 24 hours                                   |

On provider failure, retain the last successful value and apply negative retry backoff of
1/2/5/15 minutes. Manual refresh bypasses normal freshness but still respects an in-flight
singleflight and cooldown. Browser polling uses SWR 2.4.2, pauses while hidden, and performs
one stale check on visibility restoration.

### Rationale

Server persistence—not client memory or Next's fetch cache—is needed for useful startup after
process restart and internet outage. Exact timestamps make every fallback auditable.

### Alternatives considered

- **Redis**: paid/external operational dependency with no single-user benefit.
- **Client-only cache**: cannot support server normalization, shared deduplication, or reliable
  restart fallback.
- **Next fetch cache**: provider calls are library methods rather than a stable fetch contract,
  and product freshness metadata must be explicit.

### Sources

- [HTTP stale-while-revalidate semantics](https://www.rfc-editor.org/rfc/rfc5861)
- [Page Visibility](https://html.spec.whatwg.org/multipage/interaction.html#page-visibility)

## Financial charts and indicators

### Decision

Pin Lightweight Charts 5.2.0. Create a client-only chart with pane 0 for candlesticks plus
SMA/EMA overlays, optional volume pane, RSI pane, and MACD lines/histogram pane. Use the v5
unified `addSeries` API, responsive auto-size/ResizeObserver, crosshair subscription, zoom/pan,
and explicit cleanup. Preserve TradingView attribution/license requirements.

Calculate SMA, EMA, RSI, and MACD in pure domain modules. Normalize bars ascending and unique,
reject incomplete OHLC, and emit no indicator point before the required lookback. Tooltips are
React/text content, never provider HTML. Add a keyboard-accessible latest-point readout and
tabular summary because canvas interaction alone is not accessible.

### Rationale

Version 5.2 directly supports candles, histogram/line series, independent resizable panes, and
the interaction needed by the prompt without a paid chart service.

### Alternatives considered

- **Chart.js/Recharts**: strong general charts but more custom work for financial pan/zoom,
  candlesticks, crosshair, and linked panes.
- **Paid TradingView widgets**: introduce external UI/data behavior and do not meet the local,
  replaceable architecture.

### Sources

- [Lightweight Charts v5.2 release](https://github.com/tradingview/lightweight-charts/releases/tag/v5.2.0)
- [Pane guide](https://tradingview.github.io/lightweight-charts/tutorials/how_to/panes)
- [API reference](https://tradingview.github.io/lightweight-charts/docs/api)
- [Tooltip guide](https://tradingview.github.io/lightweight-charts/tutorials/how_to/tooltips)
- [Accessibility guide](https://tradingview.github.io/lightweight-charts/tutorials/a11y/intro)

## News and rich text safety

### Decision

Normalize Yahoo news to bounded plain-text fields. A summary is optional and remains `Not
available` when Yahoo does not supply one. Deduplicate by provider UUID, else canonical HTTPS
URL, else a hash of title/publisher/time. Never fetch an article URL server-side. Permit only
user-initiated HTTPS article links and allowlisted Yahoo image CDN thumbnail hosts.

Render user notes with React Markdown 10.1.0, Remark GFM 4.0.1, and a restrictive sanitize
schema; raw HTML remains disabled. Imported source Markdown is preserved, while rendered output
is always sanitized and externally linked with `noopener`, `noreferrer`, and no-referrer policy.

### Rationale

Provider and user strings are untrusted. Plain normalized news and a small Markdown subset
preserve usefulness without introducing arbitrary HTML/script behavior.

### Alternatives considered

- **Article scraping/summarization**: expands SSRF, licensing, sanitization, and fragility risk.
- **Raw HTML notes**: unnecessary for the stated rationale use cases.

## PWA and offline shell

### Decision

Use Next's typed `app/manifest.ts`, checked-in 192/512/maskable PNG icons, and a small
first-party `public/sw.js`. The worker enforces this restrictive policy:

- install-cache only the deliberately public offline document and checked-in icons, then
  runtime-cache successful same-origin `/_next/static/**` GETs under a versioned cache key;
- make every `/api/**`, RSC/private page response, export, backup, AI context, provider response,
  and all non-GET requests network-only;
- never queue or replay mutations;
- keep service-worker market caching disabled because SQLite owns market fallback;
- use versioned caches, `skipWaiting: false`, an update prompt, and user-confirmed activation;
- serve the worker with no-cache, nosniff, same-origin CSP headers;
- register only in production and validate with Chromium Playwright.

### Rationale

The native manifest is stable. A small worker is sufficient for the required public offline
shell and makes the Cache Storage security boundary directly reviewable. Static assets are
cached only after same-origin successful fetches and are versioned; no generated precache
manifest is required for the acceptance flow.

### Alternatives considered

- **Serwist 9.5/Turbopack integration**: capable of revisioned precaching, but adds build
  integration and a broad default cache surface that must be replaced. It is unnecessary for
  the deliberately small public offline shell.
- **`next-pwa`**: not the current Next 16/Turbopack integration path.
- **Service-worker caching of portfolio JSON**: explicitly prohibited.

### Sources

- [Next.js PWA guide](https://nextjs.org/docs/app/guides/progressive-web-apps)
- [Serwist Turbopack guide](https://serwist.pages.dev/docs/next/turbo)
- [Serwist NetworkOnly](https://serwist.pages.dev/docs/serwist/runtime-caching/caching-strategies/network-only)

## Automated verification

### Decision

Pin Vitest 4.1.10, Vite 8.1.4, React Testing Library 16.3.2, jsdom 29.1.1, and Playwright
1.61.1. Use Vitest projects:

- `node-unit`: domain, indicators, parser, normalization, cache decisions, currency;
- `node-integration`: migrations, repositories, transactional workflows, route/application
  services, backup/restore;
- `jsdom-components`: interactive client components only.

Use V8 coverage with explicit domain/application/persistence include paths. Enforce global
thresholds of 80% statements/lines/functions and 75% branches, with 90%
statements/lines/functions and 85% branches for accounting, CSV import, backup/restore, and
request-security modules. Test Server Components through extracted services plus Playwright,
not direct async component rendering. Playwright normally uses fixture provider mode and an
isolated SQLite file, one worker per file/store. Run core desktop/mobile/manifest flows across
Chromium, Firefox, and WebKit; keep service-worker cache/offline internals Chromium-specific.

Quality commands are separate: Prettier check, ESLint, `tsc --noEmit`, unit, integration,
coverage, Playwright, dependency audit/review, and production build.

### Rationale

Separate environments keep fast pure tests deterministic and reserve real browser behavior for
the required acceptance layer. Fixture provider mode prevents outages and rate limits from
making normal tests flaky.

### Alternatives considered

- **Vitest browser mode**: duplicates Playwright without helping server/database integration.
- **Live Yahoo in normal tests**: nondeterministic and contrary to the specification.

### Sources

- [Next.js Vitest guide](https://nextjs.org/docs/app/guides/testing/vitest)
- [Vitest projects](https://vitest.dev/guide/projects.html)
- [Vitest coverage](https://vitest.dev/guide/coverage.html)
- [Next.js Playwright guide](https://nextjs.org/docs/app/guides/testing/playwright)
- [Playwright configuration](https://playwright.dev/docs/test-configuration)
- [Playwright service workers](https://playwright.dev/docs/service-workers)

## Backup, restore, and local AI interface

### Decision

Export a strict versioned JSON envelope from one read transaction. Restore is a whole-dataset
replacement: validate size, schema, relationships, IDs, decimals, and domain invariants before
showing a preview; after confirmation, create an online safety backup outside the transaction,
then replace data inside one immediate transaction and run foreign-key/invariant checks before
commit. Do not restore caches as authoritative user data.

Provide `npm run ai:context -- [--pretty] [--output <path>]` as a read-only CLI. It queries
repository/application read methods, validates the output contract, writes only to stdout or an
explicit output path, and has no command capable of mutating ledger or watchlist data.

### Rationale

Replacement avoids ambiguous merges and enables atomic relationship validation. A CLI is the
simplest useful local-agent boundary and does not add an MCP server or unauthenticated HTTP API.

### Alternatives considered

- **Merge restore**: complex conflict semantics with a high risk of duplicate or inconsistent
  events.
- **MCP server**: unnecessary additional process/protocol for a read-only local export.

## Research resolution

All planning unknowns and research questions are resolved.
Potentially fragile integrations—native SQLite externalization, Yahoo v4 shapes, and PWA cache
isolation—have explicit early implementation gates and safe fallbacks.
