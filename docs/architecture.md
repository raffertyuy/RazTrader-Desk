# Architecture

RazTrader Desk is one local Next.js process with a browser UI, Node route handlers, and
an embedded SQLite database. The architecture keeps financial rules independent of React,
SQLite, and Yahoo so those adapters can change without changing accounting semantics.

## Dependency direction

Dependencies point inward:

```text
Browser components
        |
        v
Next.js /api/v1 route handlers
        |
        v
Application services ---- application ports
        |                         ^
        v                         |
Pure domain rules       infrastructure adapters
                                  |
                         SQLite / Yahoo / filesystem
```

| Layer          | Source                                                         | Owns                                                                                                       | Must not own                                           |
| -------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Domain         | `src/domain/`                                                  | Decimal rules, ledger projection, symbols, indicators, import decisions, backup/AI schemas, FX aggregation | React, HTTP, SQL, Yahoo package objects                |
| Application    | `src/application/`                                             | Use cases and typed provider/repository/cache/clock/ID ports                                               | Framework request parsing or concrete database access  |
| Infrastructure | `src/infrastructure/`                                          | SQLite client, migrations, repositories, provider adapters, persistent cache, safety copies, composition   | UI rendering or duplicated accounting                  |
| Transport      | `src/app/api/v1/` and `src/lib/api/`                           | Bounded input validation, same-origin checks, status/error/ETag/no-store responses                         | Business calculations or raw provider access           |
| UI             | `src/app/(workspace)/`, `src/components/`, and `src/features/` | Routed desktop composition, accessible interaction, honest state/provenance display, charts, forms         | SQL, provider SDKs, authoritative financial arithmetic |

`src/infrastructure/composition-root.ts` is the server-only assembly boundary. It loads strict
configuration, opens/migrates one process database client, selects `yahoo`, `hybrid`, strict `ibkr`, `offline`, or guarded `fixture` provider mode, constructs repositories and services, and registers the thin
route adapters. Client components do not import it.

## Main component boundaries

### UI

- `app/(workspace)/layout.tsx` owns the persistent desktop shell for all product routes and mounts
  bounded legacy-PWA retirement before interactive editors. The root layout owns only document
  metadata, the ordinary favicon, and pre-paint theme bootstrap.
- `components/workspace/` owns the 216px rail, 52px command bar, 28px status strip, viewport
  guard, route/history and dirty-navigation coordination, bounded route-resource recovery, and
  conservative one-release browser cleanup.
- `components/ui/` owns reusable desktop buttons, badges, semantic tables, panels, drawers,
  dialogs, loading/empty/error states, and sanitized Markdown presentation.
- `features/market-workspace/` owns the persistent primary-market split frame, one shared
  Watchlist snapshot, one shared Portfolio snapshot, both labelled navigation groups, compact
  row presentation, selection/action announcements, and contained navigator/detail overflow. It
  is presentation composition only; it adds no combined backend resource or financial
  calculation.
- `features/watchlist/` and `features/research/` own membership/search controllers and the
  route-keyed embedded research canvas: quote provenance, chart adapter/text alternative, facts,
  dividends, analyst evidence, earnings, and news.
- `features/portfolio/`, `features/ledger/`, and `features/planning/` own the embedded Overview and
  current-position canvases, native/base summaries, current-position projection display, stable
  audit history, contextual editors, thesis, and personal targets.
- `features/import/`, `features/data-management/`, and `features/preferences/` own the dedicated
  ephemeral import workflow, backup/restore data-safety dialog, and settings drawer.

The chart receives normalized bars and calculated indicator series. Converting a validated
decimal string to a JavaScript number is allowed only at this display adapter; ledger and
portfolio truth stays decimal-string based.

### App Router and browser-state ownership

The App Router owns durable workspace identity:

```text
/watchlist
/watchlist/[assetId]
/portfolio
/portfolio/[assetId]
/portfolio/import
```

The route group preserves the shell. Inside it, `WorkspaceChrome` mounts
`MarketWorkspaceFrame` once around the four primary market contexts. The frame parses the current
path, keeps the Portfolio and Watchlist groups mounted, and swaps only the route page rendered in
the labelled detail region. `/portfolio/import` bypasses this split frame and remains a dedicated
workflow.

`/` replaces to `/watchlist`. A non-empty `/watchlist` replaces once to the first valid member in
manual order, so useful research is present without adding a redundant history entry. `/portfolio`
is the explicit Overview selection. Valid asset and current-position paths restore the matching
row and detail through reload, Back, and Forward. Route-derived selection is the only durable
asset/position selection; opening a resolved non-member asset is navigation-only, marks no row
current, and does not change Watchlist membership.

Confirmed missing/deleted selections replace to their parent with a bounded announcement and
detail-heading focus. A local read failure retains the selected route and exposes Retry instead
of pretending the resource disappeared. A current position falls back to Overview only after a
successful settled Portfolio snapshot proves that it has closed, preventing a transient refresh
from changing context.

Sort/filter choices may use bounded non-sensitive URL state. Theme, base currency, timezone, and
refresh intervals are durable only through the existing preferences contract. Editor drafts, CSV
bytes, preview/restore authority, checksums, signed decisions, idempotency keys, mutation bodies,
and destructive approval remain memory-only and never enter URLs, History state, Cache Storage,
IndexedDB, cookies, telemetry, or public logs. The only session-storage value introduced by the
earlier desktop redesign is the narrow legacy-worker reload-loop guard; cleanup does not enumerate
or clear other storage. The market workspace adds no browser persistence.

### Market workspace resource and identity ownership

The persistent `MarketWorkspaceProvider` is the sole UI owner of the navigator's preferences,
Watchlist, and Portfolio resources. Compact rows render those existing server-projected DTOs;
they do not start per-row chart requests, recompute position values, or combine currencies in the
browser. Its provider-status contribution is derived from the same quote and FX cache metadata
already present in the snapshots. Only the selected route mounts its detail resources.

SWR may retain prior data while a new request starts, so adoption is guarded at the display
boundary:

- asset detail is accepted only when `detail.asset.id` matches the route asset ID;
- chart and news payloads are accepted only when their embedded `assetId` matches; and
- a position envelope, including its ETag, is accepted only when `position.asset.id` matches.

Consequently, rapid route selection can show a bounded loading state but cannot label an earlier
asset's payload as the current one. A selected research quote refresh explicitly invalidates the
Watchlist and Portfolio snapshots. A completed ledger mutation invalidates the selected position,
Portfolio, and Watchlist projections so compact rows, Overview, and detail converge on the same
server-owned decimal results.

Ordinary navigator destinations are real same-origin links. The established dirty-navigation
provider intercepts those links, Back, and guarded programmatic destinations such as asset search.
Ledger, thesis, target, import-source, and settings drafts therefore complete Stay or Discard
handling before navigation proceeds; draft contents and mutation authority never enter route or
History state.

### Application services

| Service                                              | Responsibility                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------------- |
| `WatchlistService`                                   | Membership, ordering, asset joins, quote view DTOs                              |
| `MarketDataService`                                  | Persistent cache decisions, singleflight, timeout/retry/backoff, stale fallback |
| `AssetDetailService`                                 | Parallel quote/chart/fundamental/dividend/target/earnings/news reads            |
| `LedgerService`                                      | Trial-project and atomically mutate ordered ledger history                      |
| `PortfolioService`                                   | Project current positions and build native/base-currency views                  |
| `FxService`                                          | Prefer direct FX, then derive a disclosed inverse, otherwise return incomplete  |
| `ImportPreviewService` / `ImportConfirmationService` | Pure bounded preview, signed claims, drift check, atomic apply                  |
| `PlanningService`                                    | User thesis and personal-target lifecycle                                       |
| `BackupService`                                      | Consistent v1 export, strict preview, safety copy, replacement restore          |
| `AiContextService`                                   | Read-only v1 context with content classifications and completeness              |
| `PreferencesService`                                 | Base currency, theme, timezone, and refresh intervals                           |

Application ports live under `src/application/ports/`. Concrete adapters under
`src/infrastructure/` may be replaced as long as they preserve those contracts and domain
invariants.

## Request flow

For a normal `/api/v1` request:

1. A route handler validates the path/query, content type, body byte limit, and strict Zod
   shape. For a mutation, it derives the target origin from the supported local runtime's fixed
   HTTP transport plus incoming `Host`, permits only `localhost` or an IP-literal target, and
   requires a present browser `Origin` to match the normalized scheme, host, and effective port
   exactly. A present `Sec-Fetch-Site` must be `same-origin`; forwarded host/protocol headers and
   a framework URL scheme rewritten from them are not trusted.
2. The route invokes one application service with provider-neutral DTOs.
3. The service orchestrates repositories/provider/cache and pure domain functions.
4. A mutation uses a bounded synchronous `BEGIN IMMEDIATE` transaction; no provider or
   filesystem wait occurs inside it.
5. The route returns `{ data, meta }` or a safe `{ error }` envelope. API responses are
   `no-store`, `nosniff`, and use stable public error codes without stacks or local paths.

The OpenAPI description is
`specs/001-investor-watchlist-ledger/contracts/openapi.yaml`. Runtime validation is
authoritative for refinements such as decimal precision, complete ledger projection, and
cross-record relationships.

Normal `dev` and `start` commands bind only to `127.0.0.1:3000`. The warning-bearing `dev:lan`
and `start:lan` commands are the only normal entry points that bind `0.0.0.0:3000`. During
development, Next.js internal-resource origins are limited to `localhost`, loopback, and exact IP
addresses present on the machine when the process starts, including bracketed IPv6 hostname
forms. There is no wildcard or arbitrary DNS allowance, and an interface-address change requires
restarting the development server. The LAN entry points also set an explicit runtime flag that
disables IBKR reads; hybrid mode uses Yahoo directly and strict `ibkr` remains unavailable.

## Important data flows

### Market data

```text
asset ID / structured request
  -> capability/range route
  -> provider-specific MarketDataService cache key
  -> valid same-provider normalized SQLite payload? return labeled cache
  -> join provider-specific process singleflight
  -> selected Yahoo / IBKR / fixture / offline adapter
  -> persist success or safe failure metadata in that provider's cache row
  -> optional routed fallback through the other provider's independent service
  -> return fresh, stale fallback, or unavailable
```

Only `YahooMarketDataProvider` imports `yahoo-finance2`. `IbkrMarketDataProvider` calls the
fixed loopback Client Portal Gateway through typed read-only infrastructure clients, while
`HybridMarketDataProvider` routes capabilities and preserves the provider that actually supplied
each normalized value. `IbkrMarketDataProvider` calls the
fixed loopback Client Portal Gateway through typed read-only infrastructure clients.
`RoutedMarketDataService` routes above separate Yahoo and IBKR `MarketDataService` instances, so
fallback never overwrites or relabels another provider's cache row. The IBKR production transport
currently fails closed before vendor-required account bootstrap because QR-002 prohibits receiving
its raw account identifier. It accepts validated symbols, not URLs. Raw provider objects, cookies,
crumbs, response bodies, and errors do not cross a normalizer. A failed attempt updates
failure/backoff metadata but does not erase the last successful payload.

### Ledger and portfolio

```text
validated decimal-string event
  -> load all events for one asset
  -> stable sort (effectiveAt, eventOrder)
  -> pure full trial projection
  -> reject invalid/oversold sequence OR commit mutation
  -> project again for portfolio read
  -> join optional quote and sourced FX
```

`ledger_events` is the single source of truth. There is no `positions` table. A snapshot sets
inventory quantity and basis without creating a trade, cash flow, or realized result. Native
currency subtotals remain authoritative; a base aggregate is null/incomplete if any required
conversion is missing.

### CSV import

Preview enforces encoded size, fatal UTF-8, RFC-aware parsing, exact headers, row/record/field
limits, decimal/date/symbol rules, current-position decisions, and duplicate canonical symbols.
It does not write.

The preview token contains bounded claims signed by a process-random 32-byte HMAC secret for the
content digest, decision digest, mode, timezone, issue time, and 15-minute expiry. A process
restart intentionally invalidates it. Confirmation resubmits the original CSV, verifies the
token/digest, reparses, recomputes current decisions, captures one timestamp for blank dates,
and transactionally inserts the import batch, assets, watchlist memberships, snapshots, and
initial thesis notes. Provider enrichment is outside the transaction and is optional.

### Backup and restore

Export reads all portable tables in one read transaction, creates canonical v1 JSON and its
SHA-256 checksum, then validates the result. Cache and operational replay state are excluded.

Restore parses at most 10 MiB and validates strict schema/version/checksum/IDs/relationships,
decimal rules, and ledger projections before mutation. At most eight preview documents are held
in process memory, so an old preview can be evicted and every preview is invalid after restart.
Confirmation creates an integrity-checked online SQLite safety copy under the configured
`recovery/` directory, deletes/inserts in foreign-key-safe order in one immediate transaction,
reprojects every ledger, checks foreign keys and counts, and commits. Failure leaves the prior
dataset authoritative.

### Read-only AI context

The read-only SQLite `AiContextReadPort` collects watchlist, projected positions, ledger,
theses, targets, and normalized cached quote/news data. `AiContextService` labels records as
`USER_ENTERED`, `PROVIDER_SOURCED`, or `CALCULATED`, validates the v1 document, and exposes it
through a local GET and CLI. When no normalized local news cache adapter entry is available,
the completeness block says so rather than inventing news. Neither surface contains a mutation
command.

### Availability and legacy browser cleanup

SQLite is the only application market-data cache. When the provider is unavailable but the local
server remains reachable, last-success normalized payloads can remain usable with explicit
source, observation, last-success, session, and stale/unavailable labels. Portfolio, ledger,
import, backup, settings, and AI-context workflows remain local. Provider failure never causes a
fixture substitution or a missing value to become zero.

There is no service worker, manifest, offline document, install/update flow, background sync,
Cache Storage application fallback, or queued write. If the local server is unreachable, an
ordinary browser connection failure is expected.

One migration-release client boundary may inspect service-worker registration metadata and Cache
Storage key names. It unregisters only a same-origin root registration with at least one worker
where every present worker slot is exactly `/sw.js`, and deletes only `raz-public-*` cache names.
It preserves unrelated registrations/caches and does not inspect or delete SQLite, IndexedDB,
cookies, preferences, exports, backups, files, or other browser storage. The final CSP denies
workers and manifests.

## Repository map

```text
src/
  app/                    Next App Router workspace routes and unchanged /api/v1 adapters
    (workspace)/          Persistent shell layout and addressable product pages
  application/
    ports/                Replaceable repository/provider/cache/system contracts
    services/             Framework-independent use-case orchestration
  components/
    workspace/            Shell, viewport/history/dirty-route coordination, legacy cleanup
    ui/                   Reusable desktop interaction and state primitives
  features/
    market-workspace/     Persistent dual-group navigator and route-keyed detail frame
    watchlist/, research/  Membership and selected-asset research controllers
    portfolio/, ledger/   Overview, current-position projection, and audit controllers
    planning/, import/    Protected editors and the dedicated import workflow
  domain/                 Pure validation, arithmetic, normalization, schemas
  infrastructure/
    cache/                SQLite normalized market cache
    db/                   Client, pragmas, migrations, online safety backup
    market-data/          Yahoo, offline, and guarded fixture providers
    repositories/         SQLite implementations of application ports
  lib/                    API, configuration, client, security, and time helpers
drizzle/                  Reviewed SQL migrations and snapshots
scripts/                  Migration, verification, Playwright, LAN warning, AI CLI
public/                   Ordinary favicon artwork only
tests/                    Unit, integration, contract, fixtures, optional live smoke, desktop E2E
specs/001-.../             Specification, plan, tasks, data model, and versioned contracts
specs/002-.../             Historical desktop workspace contract and verification
specs/007-.../             Unified market workspace specification, contracts, and plan
docs/                     Operator/developer guides
```

## Verification boundary

For the unified market workspace, run each distinct final gate once:

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:runtime
npm run test:e2e
git diff --check
```

The runtime wrapper owns the development/Turbopack path. The E2E wrapper owns the single
production build and isolated production-browser run, so a separate `npm run build` or
`npm run verify` on the unchanged tree would duplicate that build. Schema, dependency, provider,
and security contracts do not change in this UI composition; add their specialized checks only
when a future change actually crosses those boundaries. Process/listener ownership is captured
before process-spawning gates and reconciled after them.

## Architectural decisions and constraints

- One Next.js process minimizes local setup and keeps native SQLite server-only.
- SQLite is appropriate for one trusted local writer; repository ports preserve a future
  hosted migration path.
- Exact decimal `TEXT` plus one domain projector prevents JavaScript/SQLite floating-point
  drift and duplicated accounting logic.
- Normalized persistent cache survives restart and provides auditable freshness; browser or
  Next fetch caches cannot replace it.
- Yahoo is replaceable and optional to useful startup. No provider fallback may turn
  deterministic fixtures into apparent live data.
- Whole-dataset restore avoids ambiguous financial-history merges.
- Addressable App Router pages own durable selection. The persistent market frame owns only the
  two navigator snapshots and active route presentation; volatile editor/import/confirmation
  authority remains inside mounted feature controllers.
- Identity guards sit between SWR's retained prior payload and every route-keyed asset, chart,
  news, or position display; a response for an earlier selection is never adopted as current.
- A desktop-only viewport guard prevents narrow private rendering without inventing a mobile
  fallback, while retaining draft/focus state across a temporary resize.
- A bounded one-release cleanup retires only the exact prior Raz Trader worker/cache namespace;
  the final application itself has no PWA runtime.
- Authentication, multi-user concurrency, brokerage integration, tax-lot accounting, and cloud
  deployment are intentionally outside the local feature.
