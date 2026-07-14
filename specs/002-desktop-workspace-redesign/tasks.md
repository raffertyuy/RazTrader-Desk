---
description: "Dependency-ordered tasks for the desktop-only UI/UX replacement"
---

# Tasks: Desktop Investor Workspace Redesign

**Input**: Design documents from `specs/002-desktop-workspace-redesign/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, and
`quickstart.md`

**Tests**: Required. Each story's failing component/controller and Playwright tasks precede its
implementation. A task is complete only when its files exist and its named behavior or command
passes.

**Organization**: Tasks are grouped by user story. Phase 2 contains only shared presentation
infrastructure that blocks every routed workspace; existing domain/API/persistence behavior stays
outside the rewrite and remains a regression gate.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: May run in parallel because it targets different files and has no unmet dependency in
  the same phase.
- **[Story]**: Maps to a specification user story.
- Every task names concrete files and observable evidence.

## Phase 1: Setup (Desktop test and source scaffold)

**Purpose**: Establish the replacement presentation/test boundaries without changing product
behavior or the checked-in CSV fixture.

- [x] T001 Verify and record the unchanged `tests/fixtures/imports/initial-positions.csv` SHA-256/current source-test baseline in `specs/002-desktop-workspace-redesign/verification.md`, and add a failing planned-directory restricted-import/network/arithmetic/markup guard in `tests/unit/security/desktop-client-boundaries.test.ts`
- [x] T002 [P] Create the planned route-group, workspace/UI, feature, style, and desktop-test file scaffolds under `src/app/(workspace)/`, `src/components/workspace/`, `src/components/ui/`, `src/features/`, `src/styles/`, and `tests/e2e/` without deleting the old presentation yet
- [x] T003 [P] Add the fixed desktop Playwright projects, explicit `desktop-visual.spec.ts-snapshots/{arg}-{projectName}-{platform}{ext}` policy, and CLI pass-through in `playwright.config.ts` and `scripts/run-playwright.ts` while retaining legacy mobile/PWA projects until T076 replaces their evidence
- [x] T004 Add `test:visual` in `package.json` without changing dependency pins, and retain `test:pwa`/`icons:generate` until their artifacts and replacement retirement tests are ready in T076

---

## Phase 2: Foundational (Shared desktop interaction infrastructure)

**Purpose**: Implement route, viewport, semantic UI, theme, and async-state foundations required
by every user story.

**⚠️ CRITICAL**: No routed user-story workspace begins until this phase passes its tests.

### Failing foundational tests

- [x] T005 [P] Add failing parse/serialize/canonicalization, invalid-route, and safe replacement tests in `tests/unit/components/workspace-location.test.ts`
- [x] T006 [P] Add failing neutral initial-measurement/no-private-controller, direct-load/transition viewport, inert draft preservation, no-request, and focus-return tests in `tests/unit/components/desktop-viewport-gate.test.tsx`
- [x] T007 [P] Add failing semantic table, sortable header, separate row action, full-value, loading/error row, and keyboard reorder tests in `tests/unit/components/data-table.test.tsx`
- [x] T008 [P] Add failing shared async-state, stale-data retention, provenance visibility, unavailable-not-zero, and safe-error tests in `tests/unit/components/async-region.test.tsx`
- [x] T009 [P] Add failing dirty-link/Back Stay/Discard, native `beforeunload`, focus restoration, and draft-preserving version-conflict tests in `tests/unit/components/dirty-navigation.test.tsx`

### Shared implementation

- [x] T010 Implement route unions, pathname validation/canonicalization, safe parent fallbacks, and bounded workspace notices in `src/components/workspace/workspace-location.ts`
- [x] T011 [P] Define centralized provider-neutral client DTOs without authoritative numeric conversion in `src/lib/client/contracts/market-data.ts`, `portfolio.ts`, `planning.ts`, `imports.ts`, `backups.ts`, and `preferences.ts`
- [x] T012 [P] Implement semantic color/spacing/type/layout tokens, reset, desktop base styles, reduced motion, and focus in `src/styles/tokens.css` and `src/styles/base.css`; move the old stylesheet intact to temporary `src/styles/legacy.css` and make `src/app/globals.css` import all three until T078
- [x] T013 [P] Implement desktop buttons, form controls, status badges, panels, feedback/live regions, semantic data table, drawer, dialog, and segmented controls in `src/components/ui/`
- [x] T014 Implement the neutral measuring, direct-load, and mounted-transition viewport state machine that defers feature-controller mounting, uses `inert`, preserves privacy/drafts, and restores focus in `src/components/workspace/desktop-viewport-gate.tsx`
- [x] T015 Implement shared dirty-navigation with a tagged same-URL guard-base/top pair, monotonic app indices, logical retired-pair Back/Forward skipping, guarded Stay/Discard/clean transitions, native `beforeunload`, and concurrency-conflict coordination without serializing drafts/authority in `src/components/workspace/dirty-navigation-provider.tsx` and `src/components/workspace/version-conflict.tsx`
- [x] T016 Relocate the security-preserving Markdown renderer and theme bootstrap/provider into the new presentation boundaries in `src/components/ui/safe-markdown.tsx` and `src/features/preferences/theme-provider.tsx`
- [x] T017 Implement the shared asynchronous-region and provenance presentation contract in `src/components/ui/async-region.tsx` and `src/features/market-data/provenance.tsx`
- [x] T018 Update component test browser shims for match media, viewport observation, inert/focus, and chart resize in `tests/setup/component.ts` without pixel-layout assertions in jsdom
- [x] T019 Make the T001 client-boundary guard and T005–T009 pass, then run `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, and `npm run build`

**Checkpoint**: Shared route, viewport, semantic control, state, and theme primitives are green.

---

## Phase 3: User Story 1 - Operate a Persistent Desktop Workspace (Priority: P1) 🎯 MVP

**Goal**: Deliver the persistent desktop shell, addressable routes/history, global commands, safe
fallbacks, and draft-aware navigation.

**Independent Test**: Open `/watchlist`, navigate through Watchlist/Portfolio and valid selected
resources, reload/deep-link/Back/Forward, exercise invalid selections and dirty navigation, cross
the minimum viewport, and observe stable rail/command/status regions without a mutation replay.

### Tests for User Story 1

- [x] T020 [P] [US1] Add failing shell landmark, active-link, status/disclaimer, search-action, settings-entry, and focus tests in `tests/unit/components/desktop-shell.test.tsx`
- [x] T021 [P] [US1] Add failing route-derived valid non-member research, invalid/deleted parent replacement, announced safe notice, and no raw-ID tests in `tests/unit/components/routed-workspace.test.tsx`
- [x] T022 [P] [US1] Add failing deep-link/reload/Back/Forward, tagged dirty-pair Stay/Discard, save/clean-close retirement, in-app navigation, logical partner skipping with no observable duplicate/request, separate primary histories, no transient URL state, and invalid fallback coverage in Chromium/Firefox/WebKit through `tests/e2e/navigation-history.spec.ts`
- [x] T023 [P] [US1] Add failing persistent shell, exact rail/bar/row/chart/overlay geometry, supported/below-minimum boundary, draft-preserving resize, no-page-overflow, and 1280/1440/1920/2560 layout coverage in `tests/e2e/desktop-layout.spec.ts`

### Implementation for User Story 1

- [x] T024 [US1] Implement the persistent rail, command bar, status strip, skip link, active route context, and bounded notices in `src/components/workspace/desktop-shell.tsx`, `desktop-navigation.tsx`, `workspace-command-bar.tsx`, and `workspace-status-bar.tsx`
- [x] T025 [US1] Implement the shared route-group layout with viewport/dirty/theme boundaries, cease mounting `PwaProvider`, and replace root entry behavior in `src/app/(workspace)/layout.tsx`, `src/app/page.tsx`, and `src/app/layout.tsx`
- [x] T026 [P] [US1] Implement thin routed page adapters and loading/error/not-found boundaries in `src/app/(workspace)/watchlist/page.tsx`, `watchlist/[assetId]/page.tsx`, `portfolio/page.tsx`, `portfolio/[assetId]/page.tsx`, `portfolio/import/page.tsx`, `loading.tsx`, `error.tsx`, and `src/app/not-found.tsx`
- [x] T027 [US1] Implement route-resource validation that permits valid resolved non-members, parent replacement only for missing/inaccessible resources, safe fallback announcements, and focus recovery in `src/components/workspace/routed-workspace.tsx`
- [x] T028 [US1] Implement global asset search with explicit `Open research` versus `Add to Watchlist` actions and exchange/type/currency disclosure in `src/features/watchlist/global-asset-search.tsx`
- [x] T029 [US1] Recompose preference entry, provider/local status, and informational-only notice behavior into the shell without PWA/update semantics in `src/components/workspace/workspace-command-bar.tsx`, `workspace-chrome.tsx`, and `workspace-status-details.tsx`; the final settings editor is owned by T066
- [x] T030 [US1] Make T020–T023 pass and verify US1 with `npm run test:unit -- --run tests/unit/components/desktop-shell.test.tsx tests/unit/components/routed-workspace.test.tsx`, targeted Playwright navigation/layout projects, and `npm run build`

**Checkpoint**: The shell and addressable desktop navigation work independently over placeholder
feature content.

---

## Phase 4: User Story 2 - Scan and Research the Watchlist Efficiently (Priority: P1)

**Goal**: Replace the Watchlist and asset-detail presentation with a dense comparison table and
chart-led routed research workspace while retaining every provider/provenance capability.

**Independent Test**: With deterministic US/SG/FX assets, compare ten rows, sort/reorder/refresh,
open versus explicitly add from search, deep-link to research, operate all chart controls and its
text alternative, and observe independent fresh/stale/unavailable section states.

### Tests for User Story 2

- [x] T031 [P] [US2] Add failing dense Watchlist columns, semantic identity/actions, sorting, keyboard reorder, explicit search mutation, freshness, and unavailable-state tests in `tests/unit/components/desktop-watchlist.test.tsx`
- [x] T032 [P] [US2] Add failing research hierarchy, independent async states, full provenance, safe news, and chart range/interval/indicator/volume/crosshair/tooltip/axis/zoom/pan/insufficient-history/latest-point/table-alternative/lifecycle tests in `tests/unit/components/desktop-research.test.tsx`
- [x] T033 [P] [US2] Rewrite Watchlist and asset research browser acceptance for routed desktop selectors while retaining API/provenance assertions and exercising every chart range/interval/indicator/volume/crosshair/tooltip/axis/zoom/pan/insufficient-history/text-alternative behavior in `tests/e2e/watchlist.spec.ts` and `tests/e2e/asset-detail.spec.ts`
- [x] T034 [P] [US2] Add failing deterministic 1440x900 `watchlist-light`, `watchlist-dark`, `asset-research-light`, and `asset-research-dark` reference cases in `tests/e2e/desktop-visual.spec.ts`
- [x] T035 [P] [US2] Extend the deterministic browser fixture with 12–20 varied US/SG/FX Watchlist rows plus at least eight mixed-currency positions spanning long identity, extended-hours, stale, unavailable, and incomplete-FX scenarios in `tests/e2e/support/functional-app-fixture.ts` and `tests/fixtures/market-data/recorded-market-data.ts`

### Implementation for User Story 2

- [x] T036 [P] [US2] Implement reusable exact-string money/change/session presentation with non-color states in `src/features/market-data/money-value.tsx`, `change-value.tsx`, and `extended-session.tsx`
- [x] T037 [US2] Move Watchlist orchestration behind a feature controller retaining SWR, ETags, polling ceilings, reorder, refresh, remove, and invalidation in `src/features/watchlist/use-watchlist.ts`
- [x] T038 [US2] Implement the full-width Watchlist toolbar/table/rail with 44px rows, sticky/pinned context, labelled inner scroll, and keyboard alternatives in `src/features/watchlist/watchlist-workspace.tsx`, `watchlist-table.tsx`, and `watchlist-rail.tsx`
- [x] T039 [US2] Rebuild the add/search dialog against explicit open/add actions without direct provider access in `src/features/watchlist/asset-search-dialog.tsx`
- [x] T040 [US2] Move asset detail/chart/news orchestration into a route-keyed controller that retains visibility polling and partial capability behavior in `src/features/research/use-asset-research.ts`
- [x] T041 [US2] Implement the chart-led research workspace, quote/provenance strip, 304px facts rail, and lower evidence regions in `src/features/research/asset-research-workspace.tsx`, `fundamentals-panel.tsx`, `analyst-earnings-panel.tsx`, `dividend-panel.tsx`, and `news-panel.tsx`
- [x] T042 [US2] Refactor the retained Lightweight Charts calculations into a single-instance responsive chart, compact toolbar, and accessible latest-point/table alternative in `src/features/research/chart/financial-chart.tsx`, `chart-toolbar.tsx`, and `chart-values-table.tsx`
- [x] T043 [US2] After equivalent new tests pass, migrate/remove imports in `tests/unit/components/asset-detail-polling.test.tsx`, `asset-detail-sections.test.tsx`, `use-watchlist.test.tsx`, and the Watchlist/research portions of `workspace-views.test.tsx`, then remove superseded `src/components/watchlist/` and `src/components/asset-detail/` only after reused security/chart behavior is relocated
- [x] T044 [US2] Make T031–T035 pass, create and review the four Chromium reference baselines under `tests/e2e/desktop-visual.spec.ts-snapshots/`, then run targeted unit/E2E/visual tests and `npm run build`

**Checkpoint**: Watchlist and research are independently usable as the complete P1 research
workflow.

---

## Phase 5: User Story 3 - Understand and Maintain Portfolio History in Context (Priority: P1)

**Goal**: Deliver the dense Portfolio and routed position workspace with authoritative projections,
ledger audit/editor safety, thesis/targets, and complete currency/provenance disclosure.

**Independent Test**: Compare eight mixed-currency positions, inspect native/converted totals,
open one position, create/edit/delete/backdate events, provoke oversell/downstream/concurrency
errors, and manage thesis/targets while exact domain results and focus behavior remain unchanged.

### Tests for User Story 3

- [x] T045 [P] [US3] Add failing Portfolio summary authority, mixed/incomplete FX, semantic position columns, density, and unavailable-state tests in `tests/unit/components/desktop-portfolio.test.tsx`
- [x] T046 [P] [US3] Add failing position split, stable ledger audit, drawer/dialog focus, dirty close, double-submit, exact-string payload, and conflict-preserved draft tests in `tests/unit/components/desktop-ledger.test.tsx`
- [x] T047 [P] [US3] Add failing thesis/personal-target versus provider-analyst distinction, safe Markdown, lifecycle, dirty, and conflict tests in `tests/unit/components/desktop-planning.test.tsx`
- [x] T048 [P] [US3] Rewrite Portfolio/ledger/mixed-currency/planning E2E selectors for routed desktop behavior while retaining exact accounting, ETag, idempotency, oversell, FX, and focus assertions in `tests/e2e/portfolio-ledger.spec.ts`, `multi-currency-portfolio.spec.ts`, and `rationale-targets.spec.ts`
- [x] T049 [P] [US3] Add failing `portfolio-light/dark`, `position-ledger-light/dark`, and `ledger-drawer-light/dark` Chromium reference cases to `tests/e2e/desktop-visual.spec.ts`

### Implementation for User Story 3

- [x] T050 [US3] Move Portfolio/position data and mutation invalidation into route-keyed controllers without client arithmetic in `src/features/portfolio/use-portfolio.ts` and `use-position.ts`
- [x] T051 [US3] Implement the aggregate/native/FX strip and dense semantic positions table with pinned context in `src/features/portfolio/portfolio-workspace.tsx`, `portfolio-summary-strip.tsx`, `currency-breakdown.tsx`, and `positions-table.tsx`
- [x] T052 [US3] After T040 establishes the shared asset-detail controller, implement routed position metrics, provider analyst facts through that existing boundary, the 65/35 ledger/planning workspace, and position rail in `src/features/portfolio/position-workspace.tsx` and `position-rail.tsx` without extending the position projection
- [x] T053 [US3] Move ledger orchestration into a controller preserving full reprojection, ETags, idempotency, stable order, downstream validation, and safe errors in `src/features/ledger/use-ledger.ts`
- [x] T054 [US3] Implement semantic ledger/audit tables and contextual create/edit drawer plus blocking delete/reset dialogs in `src/features/ledger/ledger-table.tsx`, `ledger-audit-panel.tsx`, `ledger-event-drawer.tsx`, and `ledger-confirmation-dialog.tsx`
- [x] T055 [US3] Move planning orchestration and implement thesis/personal-target desktop panels/editors with explicit provider-analyst distinction and version recovery in `src/features/planning/use-position-plan.ts`, `thesis-panel.tsx`, `targets-table.tsx`, and `planning-editors.tsx`
- [x] T056 [US3] After new equivalents pass, migrate/remove imports in `tests/unit/components/crud-ui.test.tsx`, `interactive-dialogs.test.tsx`, and the Portfolio/ledger/planning portions of `presentation-workflows.test.tsx` and `workspace-views.test.tsx`, then remove superseded Portfolio/ledger/planning files under `src/components/portfolio/` while retaining import/backup until US4
- [x] T057 [US3] Make T045–T049 pass, create/review all six Portfolio/position/ledger-drawer light/dark baselines, rerun exact accounting/currency/application tests, targeted E2E/visual tests, and `npm run build`

**Checkpoint**: The complete position-maintenance workflow remains exact and independently
testable in the desktop workspace.

---

## Phase 6: User Story 4 - Import and Protect Data Deliberately (Priority: P2)

**Goal**: Move import to a safe dedicated route and rebuild backup/restore/settings workflows
without persisting authority or changing any transaction/data contract.

**Independent Test**: Preview/confirm the exact checked-in CSV, reload an ephemeral stage, re-import
safe/reset, provoke drift/invalid rollback, export/restore into non-empty data, and persist
preferences with the exact prior results and safe focus/error behavior.

### Tests for User Story 4

- [x] T058 [P] [US4] Add failing Source-only restoration, prohibited persistence, preview table semantics, exact-source reuse, busy/error, and safe fallback tests in `tests/unit/components/desktop-import.test.tsx`
- [x] T059 [P] [US4] Add failing backup preview/acknowledgment/atomic result/focus and settings theme/timezone/base-currency/ETag-conflict tests in `tests/unit/components/desktop-data-safety.test.tsx`
- [x] T060 [P] [US4] Extend exact sample-import regression with a fixture SHA-256 guard and unchanged 14-position/native-basis assertions in `tests/integration/imports/sample-import.test.ts`
- [x] T061 [P] [US4] Rewrite dedicated-route import and focused backup/restore E2E flows while retaining exact bytes, decisions, drift, rollback, checksum, and replacement assertions in `tests/e2e/bulk-import.spec.ts` and `tests/e2e/backup-restore.spec.ts`
- [x] T062 [P] [US4] Add failing `import-preview-light/dark` and `restore-confirmation-light/dark` Chromium reference cases to `tests/e2e/desktop-visual.spec.ts`

### Implementation for User Story 4

- [x] T063 [US4] Implement the in-memory Source/Preview/Confirm/Result controller with no URL/browser persistence and unchanged preview/confirm request boundaries in `src/features/import/use-import-workflow.ts`
- [x] T064 [US4] Implement the 184px-step-rail import workspace, semantic preview table, sticky counts/actions, decision controls, and safe reload explanation in `src/features/import/import-workspace.tsx`, `import-source-panel.tsx`, `import-preview-table.tsx`, `import-confirmation.tsx`, and `import-result.tsx`
- [x] T065 [US4] Implement backup/restore orchestration and the bounded focused data-safety dialog with checksum/count/acknowledgment/focus behavior in `src/features/data-management/use-backup-restore.ts` and `backup-restore-dialog.tsx`
- [x] T066 [US4] Implement compact preference orchestration/settings drawer with dirty and ETag-conflict recovery in `src/features/preferences/use-preferences.ts` and `settings-drawer.tsx`
- [x] T067 [US4] After new equivalents pass, migrate/remove imports in `tests/unit/components/investor-workspace-preferences.test.tsx` and remaining import/backup/settings cases in `interactive-dialogs.test.tsx` and `presentation-workflows.test.tsx`, then remove `src/components/portfolio/import/`, `src/components/portfolio/backup-restore-dialog.tsx`, and `src/components/app-shell/settings-drawer.tsx`
- [x] T068 [US4] Make T058–T062 pass, create/review all four import/restore light/dark baselines, rerun exact import/backup/preferences/AI-context layers, targeted E2E/visual tests, and `npm run build`

**Checkpoint**: Import/data-safety/preferences are complete without durable confirmation authority.

---

## Phase 7: User Story 5 - Use an Accessible Desktop Product Without PWA State (Priority: P1; mandatory release gate)

**Goal**: Complete desktop accessibility, provider-degradation behavior, scoped legacy retirement,
and removal of every mobile/PWA surface.

**Independent Test**: Operate all action classes by keyboard in light/dark themes across desktop
engines, simulate provider failure while the local server remains online, and prove exact old
worker/cache cleanup plus survival of unrelated browser/application state.

### Tests for User Story 5

- [x] T069 [P] [US5] Add failing every-present-slot exact scope/script/cache-prefix, mixed-worker preservation, no-registration, API-failure, idempotency, CSP-denial, and one-reload-guard tests in `tests/unit/components/legacy-pwa-cleanup.test.ts` and `tests/unit/security/desktop-client-boundaries.test.ts`
- [x] T070 [P] [US5] Replace mobile/touch assertions with the complete primary-action desktop landmark, keyboard, focus, theme, contrast, reduced-motion, and below-minimum matrix in `tests/e2e/accessibility-desktop.spec.ts`; retain the old mobile test only until T076 switches projects
- [x] T071 [P] [US5] Add deterministic fresh/stale-provider-error/unavailable scenarios covering Watchlist, Portfolio, position, ledger, import, backup, and incomplete FX in `tests/e2e/provider-outage.spec.ts`; in `tests/e2e/desktop-performance.spec.ts`, validate/attach the exact Windows 11/i7-14650HX/31.6GiB/NVMe/Performance-plan/Node 24.18/Playwright 1.61.1 Chromium 1228 profile, prime once, measure five cached navigations per workspace, measure 20 fixed interactions using nearest-rank Event Timing p95 and a buffered Long Tasks observer, and assert <=1s/<=100ms/no >200ms without throttling or recording
- [x] T072 [P] [US5] Add pre-application Service Worker/Cache Storage API doubles proving exact root cleanup invocation, unrelated-state survival, absent manifest/offline/worker resources, and no `register` call in `tests/e2e/legacy-pwa-retirement.spec.ts`, while leaving real identity matching to T069 unit tests
- [x] T073 [P] [US5] Run the complete keyboard action-class workflow in both light and dark themes in Chromium, Firefox, and WebKit and remove PWA-only assertions in `tests/e2e/cross-browser.spec.ts`; retain `tests/e2e/pwa.spec.ts` only until T076 replacement evidence passes

### Implementation for User Story 5

- [x] T074 [US5] Implement pure conservative cleanup requiring at least one worker and every present slot to match exact root `/sw.js`, exact cache-prefix deletion, idempotent bounded failure, and guarded reload in `src/components/workspace/legacy-pwa-cleanup.ts`
- [x] T075 [US5] Mount cleanup before interactive editors and surface only bounded retry/manual guidance in `src/components/workspace/legacy-pwa-retirement.tsx` and `src/app/(workspace)/layout.tsx`
- [x] T076 [US5] After T069–T073 replacement evidence passes, remove mobile/PWA projects and `test:pwa`/`icons:generate` from `playwright.config.ts`, `scripts/run-playwright.ts`, and `package.json`; delete `src/components/providers/pwa-provider.tsx`, `src/app/manifest.ts`, `src/app/offline/`, `public/sw.js`, `public/offline.html`, `public/icons/`, `scripts/generate-icons.ts`, `tests/e2e/accessibility-mobile.spec.ts`, `tests/e2e/pwa.spec.ts`, `tests/unit/security/service-worker-policy.test.ts`, and `tests/unit/components/provider-behavior.test.tsx`; remove PWA cases from `tests/unit/components/providers-chart.test.tsx`; clean `.prettierignore`/`eslint.config.mjs`; add ordinary `public/favicon.svg` metadata; remove `/sw.js` headers; and set CSP `worker-src 'none'` plus `manifest-src 'none'` in `next.config.ts` without touching provider-offline behavior
- [x] T077 [US5] Finalize full inline provenance, last-success/session/timezone disclosures, missing-as-unavailable behavior, and provider-degraded shell status across `src/features/market-data/` and all workspace tables/headers
- [x] T078 [US5] Migrate remaining imports in `tests/unit/components/accessibility.test.tsx`, `market-data-provenance.test.tsx`, `providers-chart.test.tsx`, and `safe-markdown.test.tsx`; finalize keyboard/focus/contrast/reduced-motion/non-color behavior; then remove old `src/components/app-shell/`, `src/components/common/`, `src/components/providers/`, temporary `src/styles/legacy.css`, and its import only after every replacement passes
- [x] T079 [US5] Make T069–T073 pass, run the complete component/security/provider suites, all desktop Playwright/action/performance projects, verify CSP denial and legacy-resource not-found responses, and run `npm run build`

**Checkpoint**: The supported product is accessible desktop-only, non-PWA, and honest under
provider degradation.

---

## Phase 8: Polish, documentation, and complete regression

**Purpose**: Synchronize operator/developer guidance, generate reviewed visual evidence, and run
every release gate without erasing historical `001` evidence.

- [x] T080 [P] Replace mobile/PWA guidance with the supported desktop layout, route, viewport, and manual old-shortcut removal guide in `docs/desktop-workspace.md` and remove `docs/pwa-and-mobile.md`
- [x] T081 [P] Synchronize presentation boundaries, App Router ownership, non-PWA browser state, and unchanged domain/API dependencies in `docs/architecture.md` and `docs/future-hosting.md`
- [x] T082 [P] Synchronize desktop project matrix, visual baseline workflow, provider-outage separation, removed PWA command, and complete gates in `docs/testing.md` and `docs/regression-test.md`
- [x] T083 [P] Synchronize exact legacy-cleanup allow/deny list, no-offline-shell behavior, provenance, and private-state boundaries in `docs/security.md`, `docs/market-data-caching.md`, and `docs/data-sources.md`
- [x] T084 [P] Synchronize dedicated import route, ephemeral stage authority, desktop workflow, and unchanged fixture outcomes in `docs/bulk-import.md`
- [x] T085 Update `README.md`, `AGENTS.md`, and active feature references for final desktop-only commands/behavior while retaining the trusted-LAN warning and historical `001` artifacts
- [x] T086 Reconcile `spec.md`, `plan.md`, `tasks.md`, both checklists, `quickstart.md`, and `verification.md` against the final routes/files and mark only proven tasks/checks complete under `specs/002-desktop-workspace-redesign/`
- [x] T087 Run and record `npm run format:check`, `npm run lint`, `npm run typecheck`, all Vitest unit/integration/contract/security-boundary layers, `npm run test:coverage`, and `npm run build` in `specs/002-desktop-workspace-redesign/verification.md`
- [x] T088 Run and record `npm run test:visual`, the complete `npm run test:e2e` desktop action/layout/provider/retirement/performance matrix, attach/verify the exact reference profile and raw five-navigation/20-interaction 1s/100ms/200ms evidence, and inspect every affected production flow with no unexpected console/network error in `specs/002-desktop-workspace-redesign/verification.md`
- [x] T089 Run and record `npm run verify`, production/development dependency audits, the optional live-provider observation as separately classified, and `npm run ai:context -- --pretty` privacy inspection in `specs/002-desktop-workspace-redesign/verification.md`
- [x] T090 Review the final diff/status for unintended or private artifacts, recheck the sample CSV hash, prove every FR/QR/SC has evidence, and document only genuine residual risks in `specs/002-desktop-workspace-redesign/verification.md`

---

## Dependencies & Execution Order

### Phase dependencies

1. **Setup (Phase 1)**: Starts immediately; T003/T004 establish the test command surface.
2. **Foundational (Phase 2)**: Depends on Setup and blocks every story.
3. **US1 (Phase 3)**: Depends on Foundation; establishes shell/routes used by all later stories.
4. **US2 and US3 (Phases 4–5)**: Depend on US1 routing/shell and shared primitives. Their failing
   test files may be authored in parallel; T052 additionally depends on T040 for analyst facts.
5. **US4 (Phase 6)**: Depends on US1 shell/route and US3 Portfolio destination, but retains an
   independently testable import/data-safety workflow.
6. **US5 (Phase 7, P1 mandatory)**: Depends on all final user-facing surfaces so accessibility,
   provenance, performance, security-boundary, and PWA-retirement evidence covers the complete
   product. No release or MVP is complete without this phase.
7. **Polish (Phase 8)**: Depends on every selected story and performs final reconciliation.

### Within each story

- Write the named tests first and observe the intended failure.
- Implement controllers/contracts before composing their dependent workspaces.
- Keep exact-string/domain/API behavior behind the existing client boundary.
- Do not delete old presentation files until replacement behavior and tests pass.
- Run the story's targeted source, browser, visual, and build gate before its checkpoint.

### Parallel opportunities

- Setup T002/T003 target separate source and test configuration files.
- Foundation tests T005–T009 can be authored in parallel; T011–T018 begin only after their named
  tests have been observed failing.
- US1 tests T020–T023 can proceed in parallel; implementation T024–T029 begins afterward.
- US2 tests T031–T035 are independent; implementation T036–T043 begins afterward.
- US3 tests T045–T049 are independent; portfolio, ledger, and planning implementation begins only
  after those failures are recorded, and T052 waits for T040.
- US4 tests T058–T062 are independent; import, backup, and preference implementation begins only
  after those failures are recorded.
- US5 tests T069–T073 are independent; cleanup/accessibility/provenance implementation begins only
  after those failures are recorded.
- Documentation T080–T084 targets separate files before the single consistency pass T085–T086.

## Parallel examples

```text
Foundation: T005 route tests | T006 viewport tests | T007 table tests | T008 async tests | T009 dirty tests
US2: T031 Watchlist tests | T032 research tests | T033 functional E2E | T034 visual spec | T035 fixtures
US3: T045 Portfolio tests | T046 ledger tests | T047 planning tests | T048 functional E2E | T049 visuals
US4: T058 import tests | T059 data-safety tests | T060 exact fixture guard | T061 E2E | T062 visuals
US5: T069 cleanup unit | T070 accessibility | T071 outage | T072 retirement | T073 cross-browser
```

## Implementation strategy

### MVP first

1. Complete Setup and Foundation.
2. Complete US1 to establish the reliable desktop shell and addressable navigation.
3. Complete US2 and US3 as the P1 daily research/ledger workstation.
4. Complete mandatory P1 US5 retirement/accessibility/security/performance before calling any
   increment an MVP or release; US4 remains required for this user's complete requested delivery.

### Completion discipline

- Preserve the dirty/untracked user-authored worktree; never discard unrelated changes.
- Never mark a task complete before its named files and evidence exist.
- Do not weaken a financial, import, backup, security, or provider contract to make a UI test pass.
- Keep normal tests deterministic and offline; classify live Yahoo observation separately.
- Snapshot updates are explicit and visually reviewed, never automatic in `verify`.
- A failed gate remains visible and incomplete until its in-scope cause is fixed.
