# Implementation Plan: Investor Trading Watchlist and Portfolio Ledger

**Branch**: `001-investor-watchlist-ledger` | **Date**: 2026-07-13 | **Spec**:
[spec.md](spec.md)

**Input**: Feature specification from `specs/001-investor-watchlist-ledger/spec.md`

## Summary

Build a local-first, single-user Next.js application with Watchlist and Portfolio as equal
top-level workflows. A strict domain layer owns decimal-safe ledger accounting, currency,
symbol normalization, indicators, import decisions, and backup validation. Application
services orchestrate typed repository and market-provider interfaces. Drizzle with local
SQLite persists user state and normalized market cache; `yahoo-finance2` is isolated behind a
server-only provider/normalizer and always degrades to honestly labeled cached data.

The application includes an interactive multi-pane candlestick experience, weighted-average
ledger with snapshot resets, atomic six-column CSV onboarding, native and base-currency
portfolio summaries, safe rationale/targets, versioned backup/restore, a read-only local AI
context CLI, accessible responsive themes, and a restrictive installable PWA shell. Normal
tests use recorded provider fixtures; live Yahoo is optional.

## Technical Context

**Language/Version**: Strict TypeScript 7.0.2; Node.js `>=22.3.0` with Node 24 LTS documented
and Node 26.4.0 used for workspace verification

**Primary Dependencies**:

| Concern               | Exact dependency                                                                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web/runtime           | Next.js 16.2.10, React/React DOM 19.2.7                                                                                                                  |
| Styling/interaction   | Tailwind CSS / `@tailwindcss/postcss` 4.3.2, PostCSS 8.5.19, Radix Dialog 1.1.19, Radix Tabs 1.1.17, Lucide React 1.24.0                                 |
| Validation/precision  | Zod 4.4.3, decimal.js 10.6.0                                                                                                                             |
| Persistence           | Drizzle ORM 0.45.2, Drizzle Kit 0.31.10, better-sqlite3 12.11.1                                                                                          |
| Import                | csv-parse 7.0.1                                                                                                                                          |
| Market data           | yahoo-finance2 4.0.0                                                                                                                                     |
| Charts/client refresh | Lightweight Charts 5.2.0, SWR 2.4.2                                                                                                                      |
| Safe notes            | react-markdown 10.1.0, remark-gfm 4.0.1, rehype-sanitize 6.0.0                                                                                           |
| Tests                 | Vitest / coverage-v8 4.1.10, Vite 8.1.4, Testing Library React 16.3.2 / DOM 10.4.1 / jest-dom 6.9.1 / user-event 14.6.1, jsdom 29.1.1, Playwright 1.61.1 |
| Quality               | ESLint 9.39.5 / eslint-config-next 16.2.10, Prettier 3.9.5                                                                                               |
| Runtime/types         | `server-only` 0.0.1, `@types/node` 24.13.3, `@types/react` 19.2.17, `@types/react-dom` 19.2.3, `@types/better-sqlite3` 7.6.13                            |

All package versions are exact in `package.json`; `package-lock.json` is committed and normal
clean installation uses `npm ci`.

**Storage**: Local SQLite at `${RAZ_DATA_DIR}/raz-trader.sqlite` (default `.data/`), reviewed
Drizzle SQL migrations, WAL mode, exact decimal TEXT columns, and normalized cache payloads.
The database, WAL/SHM files, safety backups, and cache artifacts are ignored.

**Testing**: Vitest projects for Node unit, Node integration, and jsdom components; Playwright
for fixture-backed production-server acceptance, mobile, accessibility, and Chromium PWA/
offline checks. Optional live Yahoo smoke tests are excluded from normal suites.

**Runtime modes**: `RAZ_MARKET_DATA_MODE` accepts only `yahoo`, `offline`, or `fixture` and
defaults to `yahoo`. `fixture` additionally requires `RAZ_ENABLE_TEST_FIXTURES=true`; otherwise
startup fails closed. Automated tests set both variables and a unique temporary `RAZ_DATA_DIR`.
Unknown modes are rejected, fixture data is visibly labeled, and Yahoo failure may fall back
only to honest cached/offline states—never silently to fixtures.

**Target Platform**: Local Windows, macOS, or Linux desktop with Node 22.3+; current Chromium,
Firefox, and WebKit/Safari-class browsers. Responsive browser/PWA UI supports desktop, tablet,
and approximately 390x844 mobile. Desktop localhost is the primary installation context;
physical phone installation normally requires trusted HTTPS.

**Project Type**: Full-stack local web application / installable PWA with server-side route
handlers and a read-only local CLI export.

**Performance Goals**:

- 1,000-row/1 MiB CSV preview completes within 5 seconds and atomic confirmation within
  10 seconds on the documented reference development machine, excluding provider enrichment.
- Local ledger, preference, watchlist, and thesis mutations return within 500 ms p95 at the
  supported scale; cached reads render their initial state within 1 second p95.
- Selected visible quote polling is at most once per minute; broad quote/FX polling is at most
  once per five minutes; hidden pages pause polling.
- Chart interaction remains responsive with the provider's maximum practical daily history;
  indicator work is linear in bar count and computed once per data/toggle change.

**Constraints**:

- Exactly zero recurring market-data cost; no paid/cloud/local-auth dependency.
- All Yahoo traffic is server-side, bounded, batched, deduplicated, validated, and replaceable.
- No brokerage connectivity or order execution.
- No mixed-currency aggregation without an explicit sourced FX conversion.
- No private/API response or mutation in service-worker Cache Storage.
- No fixture values presented as live data outside explicit fixture test mode.
- CSV/JSON and route inputs enforce bounded sizes before expensive work.

**Scale/Scope**: One local user, one application writer, up to 1,000 rows per CSV import,
hundreds of assets/positions, tens of thousands of ledger events, and provider-limited chart/
news history. SQLite remains comfortably within this scope; horizontal scale is out of scope.

## Constitution Check

_GATE: Passed before Phase 0 research and re-checked after Phase 1 design._

| Gate                      | Pre-research evidence                                                                        | Post-design evidence                                                                                       | Status |
| ------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------ |
| Accounting correctness    | One domain projection, TEXT decimals, stable event order, native-currency authority          | Data model defines authoritative events, snapshot transitions, Decimal rules, and no position truth table  | PASS   |
| Local-first and zero-cost | Local Node/SQLite; Yahoo optional to startup; no cloud/broker                                | Quickstart and contracts require local DB, fixture/offline provider modes, localhost binding               | PASS   |
| Architectural boundaries  | Provider, normalization, cache, repository, domain, service, route, UI boundaries identified | Real source layout, interfaces, route contract, and repository dependencies are documented                 | PASS   |
| Security and privacy      | Strict validation, size limits, origin/URL controls, sanitization, ignored local data        | Contracts use bounded schemas and same-origin writes; service worker is network-only for APIs/private data | PASS   |
| Test evidence             | Failing-first unit/integration/E2E required; deterministic provider fixtures                 | Test projects, fixture modes, commands, exact import/accounting evidence, and browser matrix defined       | PASS   |
| Accessible and honest UX  | Themes, keyboard, focus, mobile, non-color status, provenance and degraded states specified  | Component boundaries include semantic status/readouts; PWA/offline and chart alternatives are planned      | PASS   |

There are no constitution violations requiring justification. Repository/provider interfaces
and the number of artifacts are required separations, not speculative abstraction.

## Architecture and Boundaries

### Dependency direction

Dependencies point inward:

1. `domain/` contains pure branded types, validation rules, arithmetic, projections,
   indicators, normalization decisions, and no framework/database/provider imports.
2. `application/` defines use cases and ports (`PortfolioRepository`, `MarketDataProvider`,
   `MarketCacheRepository`, clock/ID abstractions) and orchestrates transactions.
3. `infrastructure/` implements SQLite repositories, migrations, Yahoo access/normalization,
   fixture/offline providers, persistent caching, backup safety copies, and filesystem policy.
4. `app/api/v1/` validates transport input, enforces same-origin writes, calls one application
   service, and maps typed outcomes to the common response envelope.
5. `components/` and App Router pages consume provider-neutral route DTOs. Client code never
   imports infrastructure or provider packages.

### Key application services

| Service              | Responsibility                                                                        |
| -------------------- | ------------------------------------------------------------------------------------- |
| `WatchlistService`   | Search/select/add/remove/reorder, canonical deduplication, quote batches              |
| `MarketDataService`  | Cache decisions, singleflight, provider retry/backoff, normalized freshness           |
| `AssetDetailService` | Chart ranges, indicators, metrics, dividends, earnings, targets, news                 |
| `LedgerService`      | Validate/mutate events and deterministically project quantities/basis/results         |
| `PortfolioService`   | Native summaries, quote joins, FX conversion, incomplete aggregate semantics          |
| `ImportService`      | Pure CSV preview, local metadata inference, atomic safe/reset confirmation/provenance |
| `ThesisService`      | Safe Markdown source, structured theses and personal targets                          |
| `BackupService`      | Versioned consistent export, preview, safety backup, atomic replacement restore       |
| `PreferencesService` | Theme, base currency, timezone, validated refresh intervals                           |
| `AiContextService`   | Read-only, provenance-classified local export with no mutation surface                |

### Market-data flow

1. Routes receive an asset ID, capability, and bounded range/options—not an arbitrary URL.
2. `MarketDataService` checks a schema-versioned normalized SQLite cache.
3. Fresh entries return immediately. Stale entries trigger at most one process-wide provider
   request; failures return the prior successful payload and structured freshness/error data.
4. `YahooMarketDataProvider` applies timeouts, conservative queueing, batch quote chunks, and
   bounded retry. `YahooNormalizer` validates and maps response shapes.
5. Normalized results replace cache success metadata transactionally. Provider errors never
   overwrite the last successful payload.

Default freshness values are defined in `research.md` and exposed through validated preferences
only for selected quote and broad watchlist intervals. The server cache remains the upstream
rate-limit authority regardless of client polling.

### Accounting flow

1. Route and domain schemas accept canonical decimal strings only.
2. `LedgerService` loads all events for one asset ordered by `(effectiveAt, eventOrder)`.
3. The pure projector starts empty; snapshot sets quantity/total basis without changing
   cumulative realized result; buy adds quantity/basis/fees; sell validates inventory, removes
   average basis, subtracts fees from proceeds, and adds realized result.
4. A requested mutation is projected in memory before transaction commit; invalid downstream
   oversells reject the entire mutation.
5. Portfolio reads project events and join quotes without persisting a second authoritative
   current-position table.

### CSV import flow

Preview never writes. It enforces bytes/UTF-8/parser/header/row/field limits, validates all rows,
normalizes identity, computes current-position decisions, captures warnings, and optionally
enriches identity. Confirmation receives a signed/hashed preview token plus the original bounded
CSV, revalidates it against current state, captures one effective timestamp, and commits the
batch/assets/watchlist/snapshots/thesis initialization in one immediate transaction. A token
expires after 15 minutes and does not contain notes in logs.

### Backup and restore flow

Export reads all portable user-domain tables in one transaction, validates the produced v1
envelope, and streams JSON with safe download headers. Restore preview performs all size,
strict-schema, relationship, decimal, and domain checks without writes. Confirmation requires
the same content digest and explicit replacement acknowledgment, creates an online safety copy,
then replaces records in foreign-key-safe order inside one immediate transaction. Cache entries
are excluded from the portable backup and remain independently rebuildable.

### PWA boundary

`app/manifest.ts` and checked-in PNG icons define installation. A first-party service worker
pre-caches only the public offline page/icons and runtime-caches successful same-origin
`/_next/static/**` GETs. It ignores `/api/**`, page/RSC responses, exports, and all non-GETs.
It never contacts Yahoo. Updates wait for an explicit `SKIP_WAITING` message and a visible user
prompt; old caches are removed on activation. SQLite—not the worker—provides cached market data
while the local server remains available without internet.

## API and Data Contracts

- `contracts/openapi.yaml`: `/api/v1` request/response, validation/error envelope, concurrency/
  idempotency fields, and all Watchlist/Portfolio/market/import/backup/preference routes.
- `contracts/market-data-provider.md`: provider-neutral capability and freshness contract.
- `contracts/csv-import.md`: exact six-column grammar, preview/confirmation state, limits, and
  atomic/idempotent behavior.
- `contracts/backup-v1.schema.json`: strict portable replacement envelope.
- `contracts/ai-context-v1.schema.json`: read-only CLI/local GET output with content provenance.
- `data-model.md`: SQLite entities, constraints, relationships, lifecycle, and projection rules.

Contract artifacts are versioned and tested. OpenAPI/JSON Schema are descriptive contracts;
runtime Zod/domain validation remains authoritative for refinements they cannot express.

## Security Design

- Validate every query, path, body, CSV, JSON, cache payload, and provider result. Route bodies
  have explicit byte limits before JSON parse where supported.
- All SQL is parameterized through Drizzle or prepared `better-sqlite3` statements. Dynamic
  identifiers are never accepted.
- Mutations require same-origin headers and JSON/expected multipart content types; no CORS is
  enabled. Download/read endpoints remain loopback-local by default.
- Provider URLs are internal library behavior driven only by validated canonical symbols; no
  route accepts a URL. News article URLs are never server-fetched.
- React escapes text. Notes use Markdown with raw HTML disabled and a restrictive sanitize/
  link policy. News is normalized bounded text; thumbnails are HTTPS and allowlisted or omitted.
- Error responses use stable codes and field paths without stacks, absolute paths, SQL, notes,
  or secrets. Logs record request IDs, capability, duration, and error class—not portfolio
  content or imported notes.
- Security headers include nosniff, DENY frame policy, strict referrer, permissions policy,
  a production CSP compatible with Next, and no-store for private/API/export responses.
- `.env*`, `.data/`, SQLite/WAL/SHM, backups, Playwright artifacts, coverage, and logs are ignored.
- `npm audit --omit=dev --audit-level=high`, `npm audit --audit-level=high`, and a full dependency/
  license review run at the release gate; findings are assessed rather than hidden with force
  upgrades.

## Testing Strategy

### Test-first order

For each story, add the named failing test before implementation. Pure domain tests lead;
repository/service contract tests follow; UI and route behavior is then covered by Playwright.
Every required fixture is visibly test-only.

Vitest's global V8 thresholds are 80% for statements, lines, and functions and 75% for branches.
Critical accounting, CSV import, backup/restore, and request-security modules use per-file
thresholds of 90% for statements, lines, and functions and 85% for branches. Coverage excludes
generated migrations, declaration/config files, and thin framework entry points only.

### Unit coverage

- Decimal parsing/limits/display rounding and the full weighted-average/snapshot regression.
- Buys/sells/fees/oversells/identical timestamps/backdating/edit/delete/zero reset.
- SMA/EMA/RSI/MACD sufficient-history calculations.
- Symbol aliases, asset-type/currency inference, Yahoo normalized optional fields/sessions.
- Cache freshness, singleflight, retry/backoff, stale fallback, client visibility decisions.
- FX direct/inverse/missing/stale conversion without mixed totals.
- CSV BOM/quoted comma/newline/header/date/row/field/errors/decisions and notes preservation.
- News URL/thumbnail policy and deterministic deduplication.
- Strict backup/AI contract and sanitized Markdown/link behavior.

### Integration/contract coverage

- Empty and upgrade SQLite migrations, pragmas, constraints, repositories, transaction rollback.
- Ledger mutation recomputation and watchlist automatic/idempotent membership.
- Exact 14-row sample, shared timestamp, exact native bases, safe/reset re-import, provider-offline
  inference, and invalid-row rollback.
- Fixture provider success/partial/error/timeout; normalized cache persistence and restart fallback.
- Portfolio quote/FX join and incomplete aggregation.
- Backup export/restore/safety copy and malformed/oversized/future-version rollback.
- `/api/v1` strict validation, same-origin rejection, stable safe errors, and cache headers.
- AI context content/source/freshness classification and absence of secrets/write capability.

### Playwright coverage

Use fixture provider mode and a unique temporary data directory. Cover first startup; US/SG/FX
search and aliases; watchlist persistence/reorder/remove; detail/chart/indicators/metrics/news;
freshness and offline/provider failure; snapshot/buy/sell/reset/accounting regression; exact CSV
preview/import/re-import/rollback; thesis/targets; FX summary; themes; mobile; keyboard/focus;
WCAG AA token/computed contrast and disclaimer visibility; manifest/installability; provider
outage with the local server reachable; browser-offline public-shell-only behavior; service-worker
cache isolation/update; backup/export/restore; and persistence across a server restart. Browser
console errors and failed unexpected requests fail the test.

## Planned Commands

The quickstart and final README MUST contain these exact commands. Required gates execute to
completion; server/studio commands receive a bounded startup smoke; the schema-generation command
is exercised against a disposable schema copy so verification never creates an unreviewed
production migration:

```text
npm ci
npm run db:migrate
npm run db:check
npm run db:generate -- --name describe-the-change
npm run db:studio
npm run dev
npm run dev:lan
npm run format:check
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:contract
npm run test:coverage
npm run build
npm run test:e2e:install
npm run test:e2e
npm run test:pwa
npm run verify
npm audit --omit=dev --audit-level=high
npm audit --audit-level=high
npm run test:provider:live
npm run ai:context -- --pretty
npm run start
npm run start:lan
```

`dev`, E2E web servers, and `start` bind to `127.0.0.1`; `dev:lan` and `start:lan` are the only
commands that bind `0.0.0.0`, and both print the no-auth/trusted-network warning first. The live
provider smoke command is optional and excluded from `npm test` and `verify`; a dated `SKIPPED`
result with reason is a valid release outcome when network access or Yahoo availability is absent.

## Project Structure

### Documentation (this feature)

```text
specs/001-investor-watchlist-ledger/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── openapi.yaml
│   ├── market-data-provider.md
│   ├── csv-import.md
│   ├── backup-v1.schema.json
│   └── ai-context-v1.schema.json
├── checklists/
│   ├── requirements.md
│   └── quality.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── api/v1/                    # thin Node route handlers
│   ├── offline/                   # public, non-sensitive offline document
│   ├── layout.tsx
│   ├── manifest.ts
│   └── page.tsx
├── application/
│   ├── ports/                     # repositories, provider, clock, ID contracts
│   └── services/                  # use-case orchestration
├── components/
│   ├── app-shell/
│   ├── asset-detail/
│   ├── common/
│   ├── portfolio/
│   ├── providers/
│   └── watchlist/
├── domain/
│   ├── accounting/
│   ├── assets/
│   ├── backup/
│   ├── cache/
│   ├── currency/
│   ├── imports/
│   ├── indicators/
│   └── market-data/
├── infrastructure/
│   ├── composition-root.ts        # server-only concrete dependency construction
│   ├── cache/
│   ├── db/
│   ├── market-data/
│   │   ├── fixtures/
│   │   └── yahoo/
│   └── repositories/
├── lib/
│   ├── api/
│   ├── config/
│   ├── security/
│   └── time/
└── styles/

drizzle/                           # reviewed SQL migrations and snapshots
public/
├── icons/
├── offline.html
└── sw.js
scripts/
├── ai-context.ts
├── generate-icons.ts
├── migrate.ts
└── warn-lan.ts
tests/
├── e2e/
├── fixtures/
│   ├── imports/initial-positions.csv
│   └── market-data/
├── integration/
├── setup/
└── unit/
docs/
├── architecture.md
├── data-sources.md
├── market-data-caching.md
├── database-schema.md
├── ledger-accounting.md
├── bulk-import.md
├── ai-integration.md
├── security.md
├── testing.md
├── pwa-and-mobile.md
├── future-hosting.md
└── regression-test.md
```

**Structure Decision**: A single Next.js project keeps local setup and production startup to one
process. Pure domain and application folders enforce replaceable persistence/provider boundaries
without a second backend package. Route handlers are transport adapters; all substantial logic
remains framework-independent and directly testable.

## Implementation Sequence and Gates

1. **Toolchain and failing foundations**: exact package pins, configs, ignored local data,
   migration runner, fixture mode, and initial failing decimal/accounting/migration tests.
2. **Domain and persistence**: decimal/types, assets, ledger projection, migrations/repositories,
   preferences, import/backup schemas, and transaction tests.
3. **Market boundary**: provider contract, fixture/offline providers, Yahoo normalizer, persistent
   cache/singleflight/retry, symbol search and quote/chart/detail services.
4. **Thin API contract**: `/api/v1` routes, common response/errors, origin and size checks,
   no-store/security headers, contract/integration tests.
5. **Watchlist and asset detail stories**: search/list first, then the complete chart/indicators/
   metrics/dividends/targets/earnings/news detail contract and degraded states.
6. **Ledger and native portfolio story**: snapshot/trade/reset dialogs, audit history, native
   summaries/current-position reads, and automatic watchlist membership.
7. **Atomic import story**: CSV paste/upload preview/confirmation/summary and exact sample.
8. **FX and planning stories**: extend the native portfolio with sourced conversion, then add
   theses and personal targets without changing the ledger authority.
9. **Backup/AI and PWA stories**: versioned restore, read-only context, manifest/icons/service
   worker/update prompt, and mobile/accessibility behavior.
10. **Documentation and release regression**: final docs, format/lint/typecheck/audit, unit/
    integration/coverage, build,
    Playwright desktop/mobile/PWA/offline, optional live smoke, final diff and requirement matrix.

At each story boundary, relevant tests and the production build run before dependent work.
Repeated failures trigger root-cause reassessment rather than accumulating workarounds.

## Complexity Tracking

No constitution violations or exceptions are planned.

| Design choice                              | Why required                                             | Simpler alternative rejected because                                                              |
| ------------------------------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Repository and provider ports              | Constitution and future persistence/provider replacement | Direct route-to-SQL/Yahoo calls would couple domain behavior and make deterministic tests fragile |
| Normalized persistent market cache         | Required offline startup and honest stale fallback       | Browser memory/Next fetch cache does not survive restart or preserve explicit provenance          |
| Versioned contracts and backup safety copy | Atomic restore and local data ownership                  | Ad-hoc JSON merge risks partial or duplicate financial history                                    |
