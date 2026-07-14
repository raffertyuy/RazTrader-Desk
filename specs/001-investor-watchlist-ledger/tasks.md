---
description: "Dependency-ordered implementation tasks for the local investor watchlist and ledger"
---

# Tasks: Investor Trading Watchlist and Portfolio Ledger

**Input**: Design documents from `specs/001-investor-watchlist-ledger/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, and
`quickstart.md`

**Tests**: Required. Within every user-story phase, test/fixture tasks precede implementation
tasks. A task is complete only when its named behavior and relevant verification pass.

**Organization**: Tasks are grouped by user story so each story has an independently observable
increment, while Phase 2 provides only genuinely shared blocking infrastructure.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: May run in parallel because it targets different files and does not depend on another
  incomplete task in the same phase.
- **[Story]**: Maps the task to the corresponding specification user story.
- Every task names its concrete file or directory.

## Phase 1: Setup (Shared Toolchain)

**Purpose**: Establish the pinned greenfield application without overwriting repository
instructions or user-authored files.

- [x] T001 Create all exact researched runtime/development/helper pins, Node `>=22.3.0`, package metadata, and `save-exact=true` without implementing product command behavior in `package.json` and `.npmrc`
- [x] T002 Resolve pinned dependencies and commit the reproducible npm lockfile in `package-lock.json`
- [x] T003 [P] Configure strict TypeScript, Next Node runtime/native package handling, and path aliases in `tsconfig.json`, `next-env.d.ts`, and `next.config.ts`
- [x] T004 [P] Configure only the Tailwind 4/PostCSS import pipeline and neutral compile-time CSS scaffold before tested theme/focus/responsive behavior in `postcss.config.mjs` and `src/app/globals.css`
- [x] T005 [P] Configure the Next-compatible ESLint 9 line, Prettier, and Tailwind-aware formatting exclusions in `eslint.config.mjs`, `prettier.config.mjs`, and `.prettierignore`
- [x] T006 [P] Configure Node unit, Node integration, and jsdom component Vitest projects with global 80/80/80/75 and critical-module 90/90/90/85 V8 statement/line/function/branch thresholds in `vitest.config.ts` and `tests/setup/`
- [x] T007 [P] Configure deterministic fixture-backed desktop/mobile/PWA Playwright projects and loopback web server in `playwright.config.ts`
- [x] T008 [P] Define `RAZ_DATA_DIR`, `DATABASE_URL`, fail-closed `RAZ_MARKET_DATA_MODE=yahoo|offline|fixture`, document without enabling the test-only `RAZ_ENABLE_TEST_FIXTURES` guard, and ignore databases, caches, exports, secrets, coverage, logs, and browser artifacts in `.env.example` and `.gitignore`
- [x] T009 [P] Pin the recommended Node 24 LTS baseline while accepting supported Node 22.3+ in `.nvmrc` and `package.json`
- [x] T010 Create the planned application/domain/application/infrastructure/component/test directory boundaries and import aliases under `src/`, `scripts/`, `tests/`, `drizzle/`, and `public/`
- [x] T011 [P] Configure Drizzle schema and migration paths for the ignored local data directory in `drizzle.config.ts`
- [x] T012 [P] Add compile-only command module shells with typed `main` signatures and explicit `NOT_IMPLEMENTED` failures so later failing tests can import them in `scripts/warn-lan.ts`, `scripts/migrate.ts`, `scripts/generate-icons.ts`, and `scripts/ai-context.ts`
- [x] T013 [P] Create visible test-only fixture directories and provenance README files in `tests/fixtures/README.md`, `tests/fixtures/imports/`, and `tests/fixtures/market-data/`
- [x] T014 Create the minimal App Router entry and metadata scaffold required for compilation in `src/app/layout.tsx` and `src/app/page.tsx`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Implement shared exact types, validation, persistence, transport safety, provider
ports, and deterministic test harnesses before any story-specific behavior.

**⚠️ CRITICAL**: No user-story implementation begins until this phase passes its tests.

### Failing foundational tests

- [x] T015 [P] Add failing decimal grammar, precision, comparison, serialization, and half-even display tests in `tests/unit/domain/decimal.test.ts`
- [x] T016 [P] Add failing environment/default/fixture-isolation/path-redaction plus exact package-script, loopback binding, LAN binding/warning, and disposable maintenance-command tests in `tests/unit/lib/config.test.ts` and `tests/integration/config/commands.test.ts`
- [x] T017 [P] Add failing empty-database migration, repeat migration, pragma, and committed prior-migration upgrade tests without binary DB fixtures in `tests/integration/db/migrations.test.ts`
- [x] T018 [P] Add failing schema uniqueness, foreign-key, enum, timestamp, decimal-text, and 24-hour idempotency constraint tests in `tests/integration/db/schema-constraints.test.ts`
- [x] T019 [P] Add failing API envelope, body-limit, content-type, same-origin mutation, URL rejection, safe-error, ETag, and idempotency replay/hash-conflict/restart tests in `tests/integration/api/security-boundaries.test.ts`
- [x] T020 [P] Add failing provider-neutral fixture/offline capability and partial-batch failure contract tests in `tests/unit/market-data/provider-contract.test.ts`

### Shared implementation

- [x] T021 Implement the cloned Decimal configuration, branded decimal schemas, exact arithmetic helpers, and display-only rounding in `src/domain/shared/decimal.ts`
- [x] T022 [P] Implement portable ID, currency, timestamp, safe text, pagination, and bounded collection schemas in `src/domain/shared/schemas.ts`
- [x] T023 [P] Implement injectable clock/UUID providers and canonical UTC/IANA timezone helpers in `src/application/ports/system.ts` and `src/lib/time/`
- [x] T024 Implement strict environment loading, loopback/LAN host policy and warning behavior, guarded/visibly labeled provider modes, resolved private paths, secret-safe diagnostics, and cross-platform package command declarations after T016 fails in `src/lib/config/env.ts`, `scripts/warn-lan.ts`, and `package.json`
- [x] T025 Implement all user, cache, and operational idempotency Drizzle entities, constraints, relations, and indexes from `data-model.md` in `src/infrastructure/db/schema.ts`
- [x] T026 Generate and review the initial additive SQL migration and metadata in `drizzle/0000_initial.sql` and `drizzle/meta/`
- [x] T027 Implement the process-wide SQLite connection, busy timeout, WAL/foreign-key/synchronous pragmas, and application migrator in `src/infrastructure/db/client.ts` and `scripts/migrate.ts`
- [x] T028 [P] Define repository, transaction, idempotency, cache, and backup ports without duplicating T023/T032 system/provider ownership in `src/application/ports/repositories.ts`, `src/application/ports/transactions.ts`, `src/application/ports/idempotency.ts`, `src/application/ports/cache.ts`, and `src/application/ports/backup.ts`
- [x] T029 Implement the SQLite transaction/repository factory, durable scoped idempotency replay/pruning, and deterministic row/DTO mapping helpers in `src/infrastructure/repositories/database-repository.ts` and `src/infrastructure/repositories/idempotency-repository.ts`
- [x] T030 [P] Implement the common success/error envelope, safe application errors, request IDs, and field-error mapping in `src/lib/api/responses.ts` and `src/lib/api/errors.ts`
- [x] T031 Implement body-size/content-type/same-origin protections, validated path/query helpers, and safe URL policies in `src/lib/security/requests.ts` and `src/lib/security/urls.ts`
- [x] T032 [P] Implement provider-neutral asset/quote/chart/fundamental/dividend/target/earnings/news/freshness DTOs and `MarketDataProvider` port in `src/domain/market-data/types.ts` and `src/application/ports/market-data-provider.ts`
- [x] T033 Implement deterministic fixture and explicit offline providers without production-data leakage in `src/infrastructure/market-data/fixtures/fixture-provider.ts` and `src/infrastructure/market-data/offline-provider.ts`
- [x] T034 Implement server-only concrete dependency construction and provider-mode selection at the outer boundary in `src/infrastructure/composition-root.ts`
- [x] T035 Implement safe readiness reporting without local paths or secrets in `src/app/api/v1/health/route.ts`
- [x] T036 [P] Implement isolated temporary SQLite/migration/application-container helpers in `tests/setup/database.ts` and `tests/setup/application.ts`
- [x] T037 [P] Add deterministic recorded identity, quote, chart, fundamental, dividend, target, earnings, FX, and news fixtures in `tests/fixtures/market-data/`
- [x] T038 Make T015–T020 pass, then run format, lint, strict typecheck, migrations, foundation tests, and a production build before recording baseline evidence in `specs/001-investor-watchlist-ledger/quickstart.md`

**Checkpoint**: Exact primitives, migrations, test isolation, safe route boundaries, and provider
fixtures pass without live Yahoo.

---

## Phase 3: User Story 1 - Maintain an Informative Watchlist (Priority: P1) 🎯 MVP

**Goal**: Search/select supported assets, manage a canonical ordered watchlist, and show honest
quotes/freshness with persisted stale fallback.

**Independent Test**: From an empty fixture-backed database, add US/Singapore/forex assets,
verify aliases and ambiguity, reorder/refresh/remove them, restart in offline mode, and observe
the same rows with correct cached/stale provenance while portfolio history remains untouched.

### Tests for User Story 1

- [x] T039 [P] [US1] Add failing symbol grammar, alias, exchange ambiguity, canonical deduplication, and currency-inference tests in `tests/unit/assets/symbol-normalization.test.ts`
- [x] T040 [P] [US1] Add failing freshness TTL/schema-key/singleflight/manual-refresh/backoff tests plus fake-timer one-/five-minute polling, hidden-page pause, one restore check, and no burst replay tests in `tests/unit/market-data/cache-policy.test.ts` and `tests/unit/components/use-watchlist.test.tsx`
- [x] T041 [P] [US1] Add failing Yahoo identity/provider-ID/exchange-timezone/enrichment, quote regular-change baseline, SG extended-hours not-applicable, `FOREX_WEEKDAY`, nullable-field, and session normalization tests in `tests/unit/market-data/yahoo-normalizer.test.ts`
- [x] T042 [P] [US1] Add failing asset/watchlist field persistence, canonical uniqueness, sort/select, contiguous reorder, and history-preserving removal integration tests in `tests/integration/repositories/watchlist.test.ts`
- [x] T043 [P] [US1] Add failing persistent cache restart, provider outage, partial batch, retry, and last-success integration tests in `tests/integration/market-data/cached-service.test.ts`
- [x] T044 [P] [US1] Add failing search/resolve/watchlist/refresh OpenAPI contract and validation tests in `tests/integration/api/watchlist-routes.test.ts`
- [x] T045 [US1] Add failing first-startup, add US/SG/FX, full identity/status display, sort/select, alias/dedup, reorder, refresh, remove, restart, and cached-offline Playwright flows in `tests/e2e/watchlist.spec.ts`

### Implementation for User Story 1

- [x] T046 [P] [US1] Implement supported symbol validation, aliases, search-result mapping, and canonical identity decisions in `src/domain/assets/symbols.ts`
- [x] T047 [P] [US1] Implement normalized cache keys/metadata, SQLite cache repository, freshness policy, and failure-preserving writes in `src/infrastructure/cache/market-cache-repository.ts`
- [x] T048 [US1] Implement process singleflight, timeout, two-attempt retry/jitter, batching, cooldown, and stale-while-revalidate orchestration in `src/application/services/market-data-service.ts`
- [x] T049 [US1] Implement one server-only Yahoo v4 singleton, bounded queue, search/batch quote adapter, and normalizer in `src/infrastructure/market-data/yahoo/yahoo-provider.ts` and `src/infrastructure/market-data/yahoo/yahoo-normalizer.ts`
- [x] T050 [P] [US1] Implement asset and ordered watchlist SQLite repositories with canonical upsert and idempotent membership in `src/infrastructure/repositories/asset-repository.ts` and `src/infrastructure/repositories/watchlist-repository.ts`
- [x] T051 [US1] Implement Watchlist search/select/add/remove/reorder/manual-refresh use cases in `src/application/services/watchlist-service.ts`
- [x] T052 [US1] Implement only the validated search and canonical identity-resolution handlers in `src/app/api/v1/assets/search/route.ts` and `src/app/api/v1/assets/resolve/route.ts`
- [x] T053 [US1] Implement watchlist read/add/remove/reorder handlers with no-store responses and same-origin writes in `src/app/api/v1/watchlist/`
- [x] T054 [US1] Implement selected/broad refresh handlers and cache freshness metadata in `src/app/api/v1/assets/[assetId]/refresh/route.ts` and `src/app/api/v1/watchlist/refresh/route.ts`
- [x] T055 [P] [US1] Implement SWR polling hooks that pause while hidden and perform one stale check on visibility restore in `src/components/watchlist/use-watchlist.ts`
- [x] T056 [P] [US1] Implement the accessible debounced search/selection dialog with exchange/type/currency ambiguity context in `src/components/watchlist/asset-search-dialog.tsx`
- [x] T057 [US1] Implement responsive watchlist rows/cards, sort/reorder/remove/refresh controls, freshness badges, timestamps, sessions, and non-color changes in `src/components/watchlist/watchlist-view.tsx`
- [x] T058 [US1] Integrate the Watchlist tab and all empty/loading/error/offline/selected states, make T039–T045 pass, and run the story production build before recording the checkpoint in `src/components/app-shell/investor-workspace.tsx`

**Checkpoint**: User Story 1 works end to end with fixture and offline providers and is a usable
standalone MVP.

---

## Phase 4: User Story 2 - Analyze a Selected Asset (Priority: P1)

**Goal**: Provide interactive OHLCV/indicator analysis plus applicable fundamentals, dividends,
earnings, analyst targets, and safe selected-asset news.

**Independent Test**: Select a recorded asset and exercise every range/indicator, insufficient
history, metric applicability, dividends, targets/horizon, earnings, deduplicated safe news, and
provider failure without live network access.

### Tests for User Story 2

- [x] T059 [P] [US2] Add failing SMA20/SMA50/SMA200/EMA20/RSI14/MACD and volume-toggle, gaps, precision, and insufficient-history tests in `tests/unit/indicators/technical-indicators.test.ts`
- [x] T060 [P] [US2] Add failing `1M|3M|6M|YTD|1Y|5Y|MAX` range/interval and ascending/duplicate/incomplete OHLC normalization tests in `tests/unit/market-data/chart-normalization.test.ts`
- [x] T061 [P] [US2] Add failing field-by-field fundamentals/applicability/dividend/analyst-target horizon/as-of/earnings/news provenance and unavailable-state tests in `tests/unit/market-data/asset-detail-normalization.test.ts` and `tests/unit/components/asset-detail-sections.test.tsx`
- [x] T062 [P] [US2] Add failing asset-detail cache composition, partial capability failure, and stale-section integration tests in `tests/integration/market-data/asset-detail-service.test.ts`
- [x] T063 [P] [US2] Add failing detail/chart/news range-limit and response-contract tests in `tests/integration/api/asset-detail-routes.test.ts`
- [x] T064 [P] [US2] Add failing responsive chart cleanup, all seven range/all seven toggle controls, tooltip text, and accessible latest-value component tests in `tests/unit/components/asset-chart.test.tsx`
- [x] T065 [US2] Add failing all-range/zoom/pan/crosshair/all-toggle/metrics/dividend/analyst-target/earnings/news/degraded Playwright flows in `tests/e2e/asset-detail.spec.ts`

### Implementation for User Story 2

- [x] T066 [P] [US2] Implement pure SMA/EMA/RSI/MACD calculations with no premature points in `src/domain/indicators/technical-indicators.ts`
- [x] T067 [P] [US2] Implement range/interval resolution, YTD boundaries, bar normalization, dividend totals, and consecutive-year calculations in `src/domain/market-data/analysis.ts`
- [x] T068 [US2] Implement Yahoo chart/dividend, narrow quote-summary, earnings, analyst-target, and selected-symbol news capabilities in `src/infrastructure/market-data/yahoo/yahoo-provider.ts`
- [x] T069 [P] [US2] Implement bounded plain-text news normalization, HTTPS/thumbnail allowlists, and deterministic deduplication in `src/domain/market-data/news.ts`
- [x] T070 [US2] Implement composed chart/fundamental/dividend/earnings/target/news reads with per-section freshness in `src/application/services/asset-detail-service.ts`
- [x] T071 [US2] Implement validated detail, chart, and news handlers from the OpenAPI contract in `src/app/api/v1/assets/[assetId]/route.ts`, `src/app/api/v1/assets/[assetId]/chart/route.ts`, and `src/app/api/v1/assets/[assetId]/news/route.ts`
- [x] T072 [US2] Implement the client-only Lightweight Charts candles, volume/RSI/MACD panes, price overlays, crosshair tooltip, resize, and cleanup in `src/components/asset-detail/financial-chart.tsx`
- [x] T073 [P] [US2] Implement accessible range/interval/indicator controls and latest-point/table alternative in `src/components/asset-detail/chart-controls.tsx` and `src/components/asset-detail/chart-summary.tsx`
- [x] T074 [P] [US2] Implement applicable/unavailable market/fundamental cards plus provenance-distinct analyst targets and earnings with horizon/as-of labels in `src/components/asset-detail/market-metrics.tsx` and `src/components/asset-detail/analyst-and-earnings.tsx`
- [x] T075 [P] [US2] Implement dividend history, annual totals, and clearly calculated statistics in `src/components/asset-detail/dividend-history.tsx`
- [x] T076 [P] [US2] Implement safe deduplicated news cards, allowed thumbnails/links, and loading/empty/stale/error states in `src/components/asset-detail/news-feed.tsx`
- [x] T077 [US2] Integrate responsive asset detail sections and independent degraded states, make T059–T065 pass, and run the story production build before recording the checkpoint in `src/components/asset-detail/asset-detail-view.tsx`

**Checkpoint**: User Stories 1 and 2 provide a complete fixture-backed research workflow.

---

## Phase 5: User Story 3 - Maintain a Correct Portfolio Ledger (Priority: P1)

**Goal**: Initialize/reset positions, record/edit/delete buys and sells, and preserve exact
weighted-average accounting and audit behavior.

**Independent Test**: Complete the required snapshot/buy/sell/reset/buy regression, edit and
backdate events, attempt an oversell, and verify every quantity/basis/realized/unrealized result
and history statement.

### Tests for User Story 3

- [x] T078 [P] [US3] Add the exact zero-fee snapshot/buy/sell/reset/buy regression and display-rounding assertions in `tests/unit/accounting/accounting-regression.test.ts`
- [x] T079 [P] [US3] Add failing fee, fractional, zero reset, identical timestamp, backdate, edit/delete, invalid number, and downstream oversell tests in `tests/unit/accounting/ledger-projector.test.ts`
- [x] T080 [P] [US3] Add failing event order/all-CRUD/rollback/automatic-watchlist plus ledger-derived native position/summary repository tests in `tests/integration/repositories/ledger.test.ts`
- [x] T081 [P] [US3] Add failing ledger/position/native-portfolio route validation, optimistic conflict, origin, no-store, and safe-error contract tests in `tests/integration/api/ledger-routes.test.ts`
- [x] T082 [US3] Add failing manual snapshot/buy/sell/accounting/reset/edit/delete/oversell plus native summary/current-position Playwright flows in `tests/e2e/portfolio-ledger.spec.ts`

### Implementation for User Story 3

- [x] T083 [P] [US3] Implement the single ordered ledger projector and per-event audit calculations in `src/domain/accounting/ledger-projector.ts`
- [x] T084 [P] [US3] Implement event-specific decimal/currency/fee/snapshot/oversell validation and trial-projection outcomes in `src/domain/accounting/ledger-validation.ts`
- [x] T085 [US3] Implement event ordering allocation, CRUD, ordered reads, and transactional trial/recheck in `src/infrastructure/repositories/ledger-repository.ts`
- [x] T086 [US3] Implement ledger mutations plus ledger-derived native position/subtotal/quote-join use cases without FX in `src/application/services/ledger-service.ts` and `src/application/services/portfolio-service.ts`
- [x] T087 [US3] Implement native portfolio/position/ledger reads, event creation, and event update/delete handlers from the contract in `src/app/api/v1/portfolio/route.ts`, `src/app/api/v1/positions/[assetId]/`, and `src/app/api/v1/ledger-events/[eventId]/route.ts`
- [x] T088 [P] [US3] Implement shared accessible manual snapshot/buy/sell form schemas and decimal/date/time inputs in `src/components/portfolio/ledger-event-form.tsx`
- [x] T089 [P] [US3] Implement reset/zero-reset confirmation copy that preserves history and explains snapshot semantics in `src/components/portfolio/reset-position-dialog.tsx`
- [x] T090 [P] [US3] Implement chronological ledger history with event type, audit calculation, provenance, notes label, edit/delete, and focus recovery in `src/components/portfolio/ledger-history.tsx`
- [x] T091 [P] [US3] Implement native position quantity/basis/average/realized/unrealized detail plus native summary/list cards with missing-price handling in `src/components/portfolio/position-detail.tsx`, `src/components/portfolio/portfolio-summary.tsx`, and `src/components/portfolio/positions-list.tsx`
- [x] T092 [US3] Implement event edit/delete confirmation and optimistic conflict recovery in `src/components/portfolio/ledger-event-dialogs.tsx`
- [x] T093 [US3] Implement the independently usable native Portfolio tab, summaries/current positions, empty state, selection, and Add-position workflow in `src/components/portfolio/portfolio-view.tsx`
- [x] T094 [US3] Wire all manual position mutations to idempotent watchlist membership and visible completion/error announcements in `src/application/services/ledger-service.ts` and `src/components/portfolio/portfolio-view.tsx`
- [x] T095 [US3] Make T078–T082 pass and add deterministic accounting evidence comments to `tests/unit/accounting/accounting-regression.test.ts`
- [x] T096 [US3] Run story-level build/regression and reconcile US3 acceptance evidence in `specs/001-investor-watchlist-ledger/tasks.md`

**Checkpoint**: The ledger is the tested authority and supports safe manual accounting without
market-provider availability.

---

## Phase 6: User Story 4 - Bulk Initialize Positions Safely (Priority: P1)

**Goal**: Preview and atomically confirm exact six-column CSV snapshots in safe or reset mode,
including the supplied 14-position portfolio.

**Independent Test**: Import the exact fixture cleanly, re-import safely, reset it, operate with
the provider offline, and prove one invalid row/write failure leaves no partial effects.

### Tests for User Story 4

- [x] T097 [P] [US4] Add the exact unchanged 14-row prompt sample and deliberately invalid variants in `tests/fixtures/imports/initial-positions.csv` and `tests/fixtures/imports/invalid-positions.csv`
- [x] T098 [P] [US4] Add failing BOM, UTF-8, CRLF/LF/CR, quoted comma/newline, doubled quote, header, field, row-number, decimal, date, and asset-type parser tests in `tests/unit/imports/csv-parser.test.ts`
- [x] T099 [P] [US4] Add failing symbol/currency inference, shared blank timestamp, create/skip/reset/closed-history, duplicate, and note-preservation decision tests in `tests/unit/imports/import-preview.test.ts`
- [x] T100 [P] [US4] Add failing 1 MiB/1,000-row/record/field limits and five-second preview performance test in `tests/unit/imports/import-limits.test.ts`
- [x] T101 [US4] Add failing exact clean import assertions for 14 snapshots/positions/watchlist, zero trades/realized result, shared timestamp, notes/precision, aliases, and native bases in `tests/integration/imports/sample-import.test.ts`
- [x] T102 [US4] Add failing safe re-import, reset history, offline/pending enrichment, preview drift, database failure, and atomic rollback tests in `tests/integration/imports/import-modes.test.ts`
- [x] T103 [P] [US4] Add failing multipart/text preview and exact-original-CSV/token/digest/timezone/reset confirmation plus created-ID/native-basis response contract tests in `tests/integration/api/import-routes.test.ts`
- [x] T104 [US4] Add failing upload/paste/preview/exact import/summary/notes/re-import/reset/invalid rollback Playwright flows in `tests/e2e/bulk-import.spec.ts`

### Implementation for User Story 4

- [x] T105 [P] [US4] Implement bounded fatal UTF-8 decode and strict RFC 4180 array parsing with row/field issue mapping in `src/domain/imports/csv-parser.ts`
- [x] T106 [P] [US4] Implement import row schemas, asset-hint normalization, date/timezone semantics, and inferred metadata provenance in `src/domain/imports/import-row.ts`
- [x] T107 [US4] Implement pure preview decisions, duplicate detection, `SKIP_EXISTING` summaries, 15-minute digest/decision metadata without raw CSV retention, and optional enrichment outside writes in `src/application/services/import-preview-service.ts`
- [x] T108 [US4] Implement exact-original-CSV/digest/timezone confirmation revalidation, one blank-date timestamp, preview-drift detection, safe/reset rules, and one immediate idempotent transaction in `src/application/services/import-confirmation-service.ts`
- [x] T109 [US4] Implement successful/failed safe batch provenance, created IDs/native-basis results, and atomic asset/watchlist/snapshot/thesis writes in `src/infrastructure/repositories/import-repository.ts`
- [x] T110 [US4] Implement bounded CSV preview and same-origin confirmation handlers in `src/app/api/v1/imports/positions/preview/route.ts` and `src/app/api/v1/imports/positions/confirm/route.ts`
- [x] T111 [P] [US4] Implement accessible CSV file/paste input, mode selection, limits, and parse progress in `src/components/portfolio/import/import-source-step.tsx`
- [x] T112 [P] [US4] Implement responsive preview table/cards with normalized fields, notes preview, decisions, warnings, and row/field errors in `src/components/portfolio/import/import-preview-step.tsx`
- [x] T113 [US4] Implement reset confirmation and completion summary with native bases and no mixed total in `src/components/portfolio/import/import-confirm-step.tsx` and `src/components/portfolio/import/import-summary.tsx`
- [x] T114 [US4] Integrate the import wizard into Portfolio and initialize an empty thesis without overwriting an existing one in `src/components/portfolio/import/import-dialog.tsx`
- [x] T115 [US4] Make T097–T104 pass, run the story production build, and record exact sample results in `docs/regression-test.md`

**Checkpoint**: All P1 stories are usable locally and the supplied portfolio imports exactly
without fabricated trades.

---

## Phase 7: User Story 5 - Understand Multi-Currency Portfolio Performance (Priority: P2)

**Goal**: Show native subtotals and honest configurable base-currency aggregates with FX
provenance and incomplete-total handling.

**Independent Test**: Use USD/SGD positions and direct/inverse/missing/stale fixture FX, change
the persisted SGD default, and verify no unlike currency is ever directly added.

### Tests for User Story 5

- [x] T116 [P] [US5] Add failing direct/inverse/identity/missing/stale/invalid FX conversion tests in `tests/unit/currency/fx-conversion.test.ts`
- [x] T117 [P] [US5] Add failing native subtotal, base market/basis/realized/unrealized/daily, partial quote, and incomplete aggregate tests in `tests/unit/currency/portfolio-aggregation.test.ts`
- [x] T118 [P] [US5] Add failing FX extension of the US3 native portfolio plus quote/FX cache/persisted preference integration tests in `tests/integration/portfolio/portfolio-summary.test.ts`
- [x] T119 [P] [US5] Add failing converted portfolio/position and complete preference/refresh-interval validation, ETag, origin, and freshness contract tests in `tests/integration/api/portfolio-routes.test.ts`
- [x] T120 [US5] Add failing USD/SGD native/base totals, missing conversion, base preference persistence, and daily-change Playwright flows in `tests/e2e/multi-currency-portfolio.spec.ts`

### Implementation for User Story 5

- [x] T121 [P] [US5] Implement canonical FX pair/direct/inverse selection and decimal conversion outcomes in `src/domain/currency/fx-conversion.ts`
- [x] T122 [P] [US5] Implement native grouping, converted totals, component completeness, and daily-change aggregation in `src/domain/currency/portfolio-aggregation.ts`
- [x] T123 [US5] Implement cached FX quote retrieval and failure metadata through the provider boundary in `src/application/services/fx-service.ts`
- [x] T124 [US5] Extend the US3 native portfolio with sourced FX joins, converted components, and incomplete base summaries in `src/application/services/portfolio-service.ts`
- [x] T125 [US5] Extend the US3 portfolio/position handlers with validated base-currency conversion metadata in `src/app/api/v1/portfolio/route.ts` and `src/app/api/v1/positions/[assetId]/route.ts`
- [x] T126 [US5] Implement strict persistent preferences and `PreferencesService`, then expose base-currency/timezone/selected/watchlist refresh fields through the validated route in `src/infrastructure/repositories/preferences-repository.ts`, `src/application/services/preferences-service.ts`, and `src/app/api/v1/preferences/route.ts`
- [x] T127 [P] [US5] Extend native summary cards with base totals, FX rate/direction/time/stale/incomplete labels, and non-color gains/losses in `src/components/portfolio/portfolio-summary.tsx`
- [x] T128 [P] [US5] Extend current-position cards/table with conversion provenance, available daily movement, and freshness while retaining native authority in `src/components/portfolio/positions-list.tsx`
- [x] T129 [P] [US5] Implement base-currency/timezone/refresh settings with persistent error handling in `src/components/app-shell/settings-drawer.tsx`
- [x] T130 [US5] Integrate converted portfolio polling/settings/recovery, make T116–T120 pass, and run the story production build before recording the checkpoint in `src/components/portfolio/portfolio-view.tsx`

---

## Phase 8: User Story 6 - Record Rationale and Exit Plans (Priority: P2)

**Goal**: Persist safe structured theses and personal targets clearly separated from provider
facts and analyst targets.

**Independent Test**: Save formatted/hostile notes and multiple personal targets, restart, and
verify safe rendering, complete field persistence, provenance labels, and analyst distinction.

### Tests for User Story 6

- [x] T131 [P] [US6] Add failing raw-HTML/script/unsafe-link/Markdown preservation and external-link attribute tests in `tests/unit/security/markdown.test.tsx`
- [x] T132 [P] [US6] Add failing thesis/target field, decimal/currency/optional `targetAt`, `ACTIVE|MET|CANCELLED` lifecycle, and imported-note non-overwrite tests in `tests/unit/planning/thesis-targets.test.ts`
- [x] T133 [P] [US6] Add failing thesis singleton/target lifecycle/transaction/persistence repository tests in `tests/integration/repositories/planning.test.ts`
- [x] T134 [P] [US6] Add failing thesis/target CRUD/origin/conflict contract tests in `tests/integration/api/planning-routes.test.ts`
- [x] T135 [US6] Add failing safe rationale, risks/horizon/exits/review, personal targets, analyst distinction, and restart Playwright flows in `tests/e2e/rationale-targets.spec.ts`

### Implementation for User Story 6

- [x] T136 [P] [US6] Implement restricted Markdown rendering with raw HTML disabled and safe link components in `src/components/common/safe-markdown.tsx`
- [x] T137 [P] [US6] Implement thesis and personal-target schemas/lifecycle rules in `src/domain/planning/thesis.ts` and `src/domain/planning/personal-target.ts`
- [x] T138 [US6] Implement SQLite thesis/target persistence and optimistic updated-time conflicts in `src/infrastructure/repositories/planning-repository.ts`
- [x] T139 [US6] Implement planning application use cases and content-classification DTOs in `src/application/services/planning-service.ts`
- [x] T140 [US6] Implement thesis and target handlers in `src/app/api/v1/positions/[assetId]/thesis/`, `src/app/api/v1/positions/[assetId]/targets/`, and `src/app/api/v1/targets/[targetId]/route.ts`
- [x] T141 [P] [US6] Implement structured thesis editor/preview with user-entered labels in `src/components/portfolio/thesis-editor.tsx`
- [x] T142 [P] [US6] Implement personal target list/editor and distinct analyst target comparison in `src/components/portfolio/personal-targets.tsx`
- [x] T143 [US6] Integrate thesis/event notes/targets/exits/review date, make T131–T135 pass, and run the story production build before recording the checkpoint in `src/components/portfolio/position-detail.tsx`

---

## Phase 9: User Story 7 - Back Up and Share Read-Only Local Context (Priority: P2)

**Goal**: Export/atomically replace from a versioned backup and generate safe read-only local AI
context without mutation capability.

**Independent Test**: Export populated data, restore into clean/non-empty stores, reject bad and
oversized backups atomically, and validate CLI/API context provenance, freshness, omissions, and
read-only surface.

### Tests for User Story 7

- [x] T144 [P] [US7] Add JSON Schema/Zod parity, strict unknown-field, checksum, relationship, version, 200,000-ledger/50,000-target limits, and content-limit contract tests in `tests/unit/backup/backup-schema.test.ts`
- [x] T145 [P] [US7] Add consistent export, safety-copy, empty/non-empty replacement, FK/order, and exact round-trip integration tests in `tests/integration/backup/backup-restore.test.ts`
- [x] T146 [P] [US7] Add malformed/oversized/future-version/duplicate-ID/impossible-ledger/interrupted rollback integration tests in `tests/integration/backup/backup-rejection.test.ts`
- [x] T147 [P] [US7] Add AI context schema/`USER_ENTERED|PROVIDER_SOURCED|CALCULATED|AI_GENERATED` classification/freshness/path-secret omission/no-mutation CLI tests in `tests/integration/ai/context-export.test.ts`
- [x] T148 [P] [US7] Add backup preview/confirm/export and read-only context API contract tests in `tests/integration/api/backup-context-routes.test.ts`
- [x] T149 [US7] Add backup export/non-empty restore/invalid rollback plus context download Playwright flows in `tests/e2e/backup-restore.spec.ts`

### Implementation for User Story 7

- [x] T150 [P] [US7] Implement strict versioned backup and AI context Zod schemas matching JSON Schema contracts in `src/domain/backup/backup-schema.ts` and `src/domain/backup/ai-context-schema.ts`
- [x] T151 [US7] Implement consistent user-domain export reads and FK-safe replacement writes in `src/infrastructure/repositories/backup-repository.ts`
- [x] T152 [US7] Implement ignored-directory online SQLite safety backup and safe recovery naming in `src/infrastructure/db/online-backup.ts`
- [x] T153 [US7] Implement checksum, bounded preview token, full validation, replacement confirmation, invariant checks, and cache clear in `src/application/services/backup-service.ts`
- [x] T154 [US7] Implement no-store backup export, restore preview, and same-origin restore confirmation handlers in `src/app/api/v1/backups/`
- [x] T155 [P] [US7] Implement accessible backup download/upload/preview/replacement UI with local-data warnings in `src/components/portfolio/backup-restore-dialog.tsx`
- [x] T156 [US7] Implement read-only context composition with user/provider/calculated classifications and completeness warnings in `src/application/services/ai-context-service.ts`
- [x] T157 [US7] Implement stdout/explicit-output-only context CLI with no mutation commands in `scripts/ai-context.ts`
- [x] T158 [US7] Implement the optional loopback read-only no-store AI context handler in `src/app/api/v1/ai/context/route.ts`
- [x] T159 [P] [US7] Add example redacted backup/context fixtures and schema validation commands in `tests/fixtures/backups/` and `tests/fixtures/ai-context/`
- [x] T160 [US7] Make T144–T149 pass, run the story production build, and document exact recovery/context examples in `docs/ai-integration.md`

---

## Phase 10: User Story 8 - Use the App Accessibly on Desktop and Mobile (Priority: P2)

**Goal**: Deliver persistent themes, responsive keyboard/touch UI, installable PWA metadata,
public offline shell, safe updates, and strict service-worker cache isolation.

**Independent Test**: Complete representative flows by keyboard at desktop and 390x844, switch
themes, inspect/install the manifest, go offline, inspect Cache Storage, attempt an offline write,
and exercise user-confirmed worker update.

### Tests for User Story 8

- [x] T161 [P] [US8] Add failing light/dark/system persistence, pre-paint resolution, media-change, and no-flash component tests in `tests/unit/components/theme-provider.test.tsx`
- [x] T162 [P] [US8] Add failing status/name/focus/non-color/dialog/disclaimer tests and objective WCAG AA token contrast checks across light/dark/system in `tests/unit/components/accessibility.test.tsx`
- [x] T163 [US8] Add failing keyboard-only, computed-contrast, theme, 390x844/no-overflow/touch-target/dialog/chart flows in `tests/e2e/accessibility-mobile.spec.ts`
- [x] T164 [US8] Add failing manifest/icon/installability, provider-outage-with-local-server, browser-offline-public-shell, static-cache/API-provider-private exclusion, offline mutation, and update-confirmation tests in `tests/e2e/pwa.spec.ts`
- [x] T165 [US8] Add failing Chromium/Firefox/WebKit top-level navigation, disclaimer, and representative Watchlist/Portfolio smoke flows in `tests/e2e/cross-browser.spec.ts`

### Implementation for User Story 8

- [x] T166 [P] [US8] Implement pre-paint `light|dark|system` resolution, persistent sync, and media-change handling in `src/components/providers/theme-provider.tsx`
- [x] T167 [US8] Implement accessible desktop/mobile app shell, first-class Watchlist/Portfolio tabs, settings drawer, skip link, and focus routing in `src/components/app-shell/app-shell.tsx`
- [x] T168 [P] [US8] Implement reusable loading/empty/error/offline/stale/unavailable states, freshness badges, money/change labels, and live announcements in `src/components/common/`
- [x] T169 [P] [US8] Complete responsive container/table-card/dialog/chart/touch styles without page overflow in `src/app/globals.css`
- [x] T170 [P] [US8] Implement the typed app name/short name/icons/theme/start URL/standalone manifest in `src/app/manifest.ts`
- [x] T171 [P] [US8] Generate checked-in 192/512/maskable PWA PNG icons and source artwork in `scripts/generate-icons.ts` and `public/icons/`
- [x] T172 [P] [US8] Implement a non-sensitive branded offline document and App Router offline page in `public/offline.html` and `src/app/offline/page.tsx`
- [x] T173 [US8] Implement a versioned first-party service worker install-caching only public offline/icons, runtime-caching successful same-origin `/_next/static/**` GETs, and never caching API/page/RSC/provider/export/context/non-GET traffic in `public/sw.js`
- [x] T174 [US8] Implement production-only worker registration, update detection, explicit `SKIP_WAITING`, controller reload, and dismissible status in `src/components/providers/pwa-provider.tsx`
- [x] T175 [US8] Configure CSP/nosniff/frame/referrer/permissions and special no-cache worker/no-store private response headers in `next.config.ts` and `src/lib/api/responses.ts`
- [x] T176 [P] [US8] Implement install/offline/update guidance plus financial-data/AI disclaimer in `src/components/app-shell/application-notices.tsx`
- [x] T177 [P] [US8] Add chart ARIA description, keyboard latest-point navigation, and tabular equivalent in `src/components/asset-detail/financial-chart.tsx` and `src/components/asset-detail/chart-summary.tsx`
- [x] T178 [US8] Fix mobile master/detail, cards, drawers, tables, import/backup dialogs, and touch targets across `src/components/watchlist/` and `src/components/portfolio/`
- [x] T179 [US8] Integrate theme/PWA providers and application notices at the root in `src/app/layout.tsx`
- [x] T180 [US8] Make T161–T165 pass, run the story production build, and capture browser-visible console/network/cache assertions in `tests/e2e/`

---

## Phase 11: Polish, Documentation, Security, and Release Gates

**Purpose**: Synchronize documentation, attack the cross-cutting threat model, run every quality
gate, and reconcile each requirement with passing evidence.

### Documentation and developer experience

- [x] T181 [P] Replace boilerplate with junior-friendly product/setup/migration/start/test/data/import/backup/PWA/Yahoo/LAN/troubleshooting guidance in `README.md`
- [x] T182 [P] Merge product purpose, repository map, boundaries, invariants, commands, migration/import/currency/security/PWA/test/docs rules into the preserved Spec Kit instructions in `AGENTS.md`
- [x] T183 [P] Document final component boundaries, request/data flows, decisions, and repository map in `docs/architecture.md`
- [x] T184 [P] Document Yahoo capabilities/limitations, source/session/freshness semantics, optional live smoke, and legal revalidation in `docs/data-sources.md`
- [x] T185 [P] Document cache keys/TTLs/singleflight/retry/backoff/stale fallback/pruning and service-worker separation in `docs/market-data-caching.md`
- [x] T186 [P] Document final entities, migrations, exact decimal TEXT, local paths, pragmas, backup order, and recovery in `docs/database-schema.md`
- [x] T187 [P] Document weighted-average formulas, fees, ordering, snapshots/resets, realized/unrealized, rounding, and the exact regression in `docs/ledger-accounting.md`
- [x] T188 [P] Document exact CSV schema/date/symbol/currency/preview/modes/atomic/provenance/limits/security/sample/results in `docs/bulk-import.md`
- [x] T189 [P] Document read-only CLI/API schema, commands, content provenance, privacy, limitations, and no-trade boundary in `docs/ai-integration.md`
- [x] T190 [P] Draft the complete SC-016 threat-model review matrix, expected controls, residual local/LAN risks, dependency/license evidence fields, and future-hosted auth requirements in `docs/security.md`
- [x] T191 [P] Document unit/integration/contract/E2E/fixture/live-smoke strategy, commands, isolation, and failure artifacts in `docs/testing.md`
- [x] T192 [P] Document installability, icons, mobile sizes, HTTPS/localhost/LAN, offline scope, update flow, and private cache exclusions in `docs/pwa-and-mobile.md`
- [x] T193 [P] Document repository-port Supabase migration, Auth/RLS, Cloudflare options, SQLite export mapping, runtime/Yahoo revalidation, backups, and rate limiting in `docs/future-hosting.md`
- [x] T194 [P] Create exact repeatable manual regression with the unchanged sample CSV, all named expected amounts/counts, security cases, and pass/fail record in `docs/regression-test.md`
- [x] T195 Remove planning-status caveats and prepare implementation-accurate command/path documentation for final evidence synchronization in `specs/001-investor-watchlist-ledger/quickstart.md`, `README.md`, `AGENTS.md`, and `docs/`

### Security, performance, and final verification

- [x] T196 Perform the complete SC-016 input/SQL/rendering/URL/origin/import/secret/error/service-worker/provider/database/future-hosting review, add hostile and formula-injection regressions, remediate every high/critical finding, and record dispositions in `tests/integration/security/security-regression.test.ts` and `docs/security.md`
- [x] T197 [P] Assert 1,000-row preview under 5 seconds and commit/rollback under 10 seconds excluding enrichment, 500 ms p95 local mutations, one-second cached reads, large-ledger/quote/chart scale, and reference-machine details in `tests/integration/performance/supported-scale.test.ts` and `docs/testing.md`
- [x] T198 Review service-worker source/cache keys/requests against the private-data exclusion contract and encode regressions in `tests/e2e/pwa.spec.ts`
- [x] T199 Run `npm audit --omit=dev --audit-level=high` and `npm audit --audit-level=high` plus full dependency/license review, remediate applicable high/critical findings, and record evidence in `docs/security.md`
- [x] T200 Run `npm run format:check` and fix all project-owned formatting failures in the files reported by Prettier
- [x] T201 Run `npm run lint` and fix all project-owned ESLint failures in `src/`, `scripts/`, and `tests/`
- [x] T202 Run `npm run typecheck` and remove every unexplained `any`, unsafe boundary, and strict TypeScript failure in `src/`, `scripts/`, and `tests/`
- [x] T203 Run `npm run test:unit`, `npm run test:integration`, `npm run test:contract`, and `npm run test:coverage`, then fix every project-owned failure in `tests/`
- [x] T204 From a clean disposable data directory run `npm ci`, E2E browser install, migrations/check, disposable schema-generation, bounded studio/dev/start loopback and warning-bearing LAN smokes, AI context, and the production build; prove the junior setup under 15 minutes and fix every failure in `src/`, `scripts/`, and configuration files
- [x] T205 Run `npm run test:e2e`, `npm run test:pwa`, and `npm run verify` across desktop/mobile/cross-browser projects, visually inspect desktop and 390x844, and fix all console/network/overflow/focus/contrast/theme/chart/dialog/cache issues in `src/`
- [x] T206 Attempt the optional bounded `npm run test:provider:live`; record dated PASS/FAIL or valid SKIPPED-with-reason without making Yahoo availability a completion gate in `docs/data-sources.md`
- [x] T207 Perform final command/path/evidence synchronization, reconcile every FR/QR/SC/checklist/completed task, review the final diff for unintended/private artifacts, and record test evidence in `specs/001-investor-watchlist-ledger/verification.md`, `specs/001-investor-watchlist-ledger/quickstart.md`, `README.md`, `AGENTS.md`, and `docs/`

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)**: starts immediately while preserving the dirty worktree.
- **Foundational (Phase 2)**: depends on Setup and blocks every story.
- **US1 (Phase 3)**: depends on Foundation and establishes assets/provider/cache/watchlist.
- **US2 (Phase 4)**: depends on US1 asset selection/provider/cache, but its indicators and
  detail components can be developed in parallel after Foundation.
- **US3 (Phase 5)**: depends on Foundation; may begin in parallel with US1/US2 after shared DB
  schema, but final UI integrates the common shell.
- **US4 (Phase 6)**: depends on US3 snapshot/accounting and US1 canonical/watchlist behavior.
- **US5 (Phase 7)**: depends on US3 projections and US1 provider/cache; independent of US4.
- **US6 (Phase 8)**: depends on assets/position detail but not market-provider availability.
- **US7 (Phase 9)**: depends on all portable entity repositories (US1/US3/US4/US5/US6).
- **US8 (Phase 10)**: shell/theme work can begin after Foundation, but full mobile/PWA regression
  depends on all primary flows.
- **Polish (Phase 11)**: depends on every desired story and blocks completion.

### User-story dependency graph

```text
Foundation
├── US1 Watchlist ──┬── US2 Asset detail
│                   └── US5 Multi-currency ──┐
├── US3 Ledger ─────┬── US4 Bulk import ─────┼── US7 Backup/AI
│                   ├── US5 Multi-currency ──┤
│                   └── US6 Rationale ───────┘
└── US8 shell/theme (early) ── all-story mobile/PWA regression (late)
```

### Within each story

1. Add the specified tests and confirm they fail for the intended missing behavior.
2. Implement pure domain/model behavior.
3. Implement repositories/provider/application services.
4. Implement thin route handlers and contract behavior.
5. Implement accessible UI.
6. Make story tests pass, run affected regressions, and update evidence.

## Parallel Opportunities

- Setup T003–T009 and T011–T013 target independent configuration/files.
- Foundation T015–T020 are independent failing test surfaces; T022/T023/T030/T032 can proceed
  in parallel after T021 establishes decimal conventions.
- US1 tests T039–T044 run in parallel; T046/T047/T050 and T055/T056 target separate boundaries.
- US2 pure indicators/ranges/news and UI sections are parallelizable (T059–T064, T066/T067/T069,
  T073–T076).
- US3 accounting validation/projector tests and UI leaf components are parallelizable before
  service integration (T078–T081, T083/T084, T088–T091).
- US4 parser/decision/limit tests and wizard leaf components are parallelizable (T097–T100,
  T105/T106, T111/T112).
- US5 currency pure modules, repository/API tests, and UI cards are parallelizable (T116–T119,
  T121/T122, T127–T129).
- US6 security/domain/repository tests and editor/target components are parallelizable
  (T131–T134, T136/T137, T141/T142).
- US7 schema/integration/context tests and backup UI/fixtures are parallelizable (T144–T148,
  T150/T155/T159).
- US8 component/E2E test files and theme/manifest/icons/offline/status work are parallelizable
  before worker/root integration (T161–T165, T166/T168–T172/T176/T177).
- Documentation T181–T194 targets distinct files and can be drafted in parallel, then T195
  performs the single consistency pass.

## Parallel Execution Examples

### US1

```text
T039 symbol tests | T040 cache tests | T041 normalizer tests | T042 repository tests
T046 symbol domain | T047 cache repository | T050 asset/watchlist repositories
T055 polling hook | T056 search dialog
```

### US2

```text
T059 indicators | T060 chart ranges | T061 metrics/news | T064 chart component
T066 calculations | T067 analysis | T069 news safety
T073 controls | T074 metrics | T075 dividends | T076 news
```

### US3/US4

```text
T078 accounting regression | T079 edge accounting | T080 repository | T081 API
T097 exact fixture | T098 parser | T099 decisions | T100 limits
T111 source UI | T112 preview UI (after preview contract is stable)
```

### US5–US8

```text
T116 FX | T117 aggregation | T118 integration | T119 API
T131 Markdown | T132 schemas | T133 repository | T134 API
T144 backup schema | T145 round trip | T146 rejection | T147 AI | T148 API
T161 theme | T162 accessibility | T170 manifest | T171 icons | T172 offline page
```

## Implementation Strategy

### MVP first

1. Complete Setup and Foundation.
2. Complete US1 and demonstrate supported search, canonical Watchlist, honest quote freshness,
   and restart/offline fallback.
3. Run US1 unit/integration/API/E2E plus production build before adding analysis or ledger scope.

### Incremental delivery

1. US1 Watchlist establishes identity/provider/cache.
2. US2 adds research detail.
3. US3 adds authoritative manual accounting.
4. US4 makes onboarding the supplied portfolio safe and exact.
5. US5–US7 add base-currency insight, discipline data, portability, and local AI context.
6. US8 and Phase 11 complete responsive PWA/accessibility/security/docs/release evidence.

### Completion discipline

- Do not mark a task complete until its files exist and relevant named tests/commands pass.
- Do not bypass a failed migration, contract, security check, build, or browser acceptance flow.
- Keep normal tests fixture-backed; run live Yahoo only through T206.
- Preserve user-authored/unrelated work and review the final diff before T207.
