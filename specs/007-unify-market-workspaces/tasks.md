---
description: "Dependency-ordered implementation tasks for unified market workspaces"
---

# Tasks: Unified Market Workspaces

**Input**: Design documents from `specs/007-unify-market-workspaces/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Focused component/security regressions and updates to existing Playwright journeys are required because route selection, persistent state, dirty drafts, and selected-identity honesty are durable desktop behavior. No API, database, migration, financial-domain, import, backup-contract, or provider-normalization tests are added because those boundaries do not change.

**Organization**: Tasks are grouped by user story. Shared frame/resource ownership is foundational; Watchlist and Portfolio canvases can then progress independently before density/history reconciliation.

## Phase 1: Setup and Safety

**Purpose**: Preserve user state and establish the non-duplicative evidence baseline.

- [x] T001 Capture the clean worktree, exact Node 24.18.0, deterministic/browser test inventory, repository-related process tree, and listener baseline before process-spawning work as specified in specs/007-unify-market-workspaces/quickstart.md

---

## Phase 2: Foundational Persistent Frame

**Purpose**: Establish the shared resource, route, and layout boundary that blocks every user story.

**⚠️ CRITICAL**: Complete this phase before story-specific canvases so the navigator mounts only once and no page-local duplicate state survives.

- [x] T002 [P] Extend deterministic multi-asset research/position responses, controllable response delay, long values, and empty-list options without touching operator data in tests/e2e/support/functional-app-fixture.ts and tests/e2e/support/local-app-fixture.ts
- [x] T003 Implement route-derived workspace context, one Watchlist/Portfolio snapshot owner, membership state, manual-sort state, and bounded action state in src/features/market-workspace/market-workspace-context.tsx
- [x] T004 [P] Implement compact Portfolio Overview, current-position, and Watchlist row views using only existing DTO fields and non-color state semantics in src/features/market-workspace/navigator-rows.tsx
- [x] T005 Implement both labelled navigation groups, exactly one route-context `aria-current`, independent list regions, and real link destinations in src/features/market-workspace/unified-market-navigator.tsx
- [x] T006 Implement the route-aware persistent frame that excludes Portfolio Import, preserves navigator mount/scroll state, and supplies a labelled detail viewport in src/features/market-workspace/market-workspace-frame.tsx and src/features/market-workspace/market-workspace.module.css
- [x] T007 Mount the market frame inside the existing persistent layout without altering public routes or legacy-PWA/viewport providers in src/components/workspace/workspace-chrome.tsx and src/components/workspace/desktop-shell.module.css

**Checkpoint**: Both groups and the route-keyed detail slot share one persistent client frame; no new API, storage, or dependency exists.

---

## Phase 3: User Story 1 - Inspect a Watchlist Without Leaving It (Priority: P1) 🎯 MVP

**Goal**: A non-empty Watchlist opens directly into useful selected research while both Portfolio and Watchlist groups remain available for in-place selection and membership management.

**Independent Test**: Open a fixture Watchlist, observe first-member research without a click, select three members and one position with no Back action, open non-member research, add/remove it, reorder manually, refresh, and retain the unified navigator throughout.

### Tests for User Story 1

- [x] T008 [US1] Add component matrix cases 1–2 for both groups, first manual member, member/non-member current semantics, unavailable values, and Watchlist action states to the existing owner in tests/unit/components/preferences-consumers.test.tsx
- [x] T009 [P] [US1] Rewrite the existing Watchlist and research browser owners for automatic and multi-row selection plus keyboard-complete Find, add/remove, manage-order conflict recovery, refresh, and zero Back actions without adding a production case in tests/e2e/watchlist.spec.ts and tests/e2e/asset-detail.spec.ts

### Implementation for User Story 1

- [x] T010 [US1] Centralize idempotent add, ETag remove/reorder, refresh, sort, busy locking, announcements, and targeted cache invalidation for navigator consumers in src/features/watchlist/use-watchlist.ts and src/features/market-workspace/market-workspace-context.tsx
- [x] T011 [US1] Add Find, Refresh, sort/manual-order, and manage-order controls with bounded move/remove labels and focus recovery to src/features/market-workspace/unified-market-navigator.tsx and src/features/market-workspace/navigator-rows.tsx
- [x] T012 [US1] Replace the bare non-empty `/watchlist` entry exactly once with the first manual-order member while retaining a truthful empty/search canvas in src/features/watchlist/watchlist-workspace.tsx and src/features/market-workspace/market-workspace-frame.tsx
- [x] T013 [US1] Convert asset research to an embedded canvas with no Back chrome, explicit member/non-member classification, Add/Remove actions, and matching-identity loading states in src/features/research/asset-research-workspace.tsx
- [x] T014 [US1] Revalidate visible Watchlist/Portfolio snapshots after selected research refresh while rejecting prior asset/chart/news payloads whose embedded IDs do not match in src/features/research/use-asset-research.ts
- [x] T015 [US1] Retire the obsolete table-first master and temporary metadata rail only after their add/reorder/remove/provenance behavior is owned by the navigator in src/features/watchlist/watchlist-table.tsx, src/features/watchlist/watchlist-rail.tsx, and src/features/watchlist/watchlist-workspace.module.css

**Checkpoint**: User Story 1 is independently functional: Watchlist scanning, research, membership, ordering, and refresh no longer require leaving the list context.

---

## Phase 4: User Story 2 - Move Between Portfolio Overview and Positions In Place (Priority: P1)

**Goal**: Portfolio Overview and current positions share the persistent two-group navigator; position selection retains aggregate context and all exact ledger/planning behavior.

**Independent Test**: Open Overview, select two positions, mutate one ledger safely, return to Overview, and verify native/FX authority plus updated compact/detail projections without Back navigation or stale identity crossover.

### Tests for User Story 2

- [x] T016 [US2] Add component matrix case 3 for current-position identity guard, Overview completeness, and selected-position closure/fallback to the existing owner in tests/unit/components/preferences-consumers.test.tsx
- [x] T017 [P] [US2] Rewrite existing multi-currency, ledger, and backup/restore browser owners for persistent groups, keyboard-complete Overview/position switching and create/edit/delete/snapshot controls, exact mutation refresh, incomplete FX, retained Backup/Restore/Import/Settings entry points, and zero Back controls without adding cases in tests/e2e/multi-currency-portfolio.spec.ts, tests/e2e/portfolio-ledger.spec.ts, tests/e2e/backup-restore.spec.ts, and tests/e2e/runtime-security.spec.ts

### Implementation for User Story 2

- [x] T018 [US2] Consume the frame-owned Portfolio snapshot and recompose aggregate, native subtotal, FX provenance, actions, and detailed holdings as the Overview canvas in src/features/portfolio/portfolio-workspace.tsx
- [x] T019 [P] [US2] Prevent `keepPreviousData` from exposing a prior position under a new route ID and preserve targeted position/Portfolio/Watchlist invalidation in src/features/portfolio/use-position.ts
- [x] T020 [US2] Convert the position page to an embedded metrics/audit/intelligence canvas without Back chrome and render the already-requested quote/chart/facts beside ledger, thesis, targets, and analyst evidence in src/features/portfolio/position-workspace.tsx and src/features/portfolio/position-rail.tsx
- [x] T021 [US2] Keep exact ledger mutation reprojection and update every visible selected row/Overview resource after create, edit, delete, or snapshot in src/features/ledger/use-ledger.ts, src/features/portfolio/use-position.ts, and src/features/market-workspace/market-workspace-context.tsx
- [x] T022 [US2] Detect a selected position that disappears only after a successful settled Portfolio revalidation, replace it with Overview, and announce bounded recovery in src/features/market-workspace/market-workspace-frame.tsx

**Checkpoint**: User Story 2 is independently functional: Overview, current positions, ledger audit, planning, native totals, and sourced conversions remain available in one continuous workspace.

---

## Phase 5: User Story 3 - Use a Dense but Legible Desktop Canvas (Priority: P2)

**Goal**: Fit both groups and multiple substantive panels at 1280×720, expand content at wider sizes, and keep all overflow/degraded/provenance states honest.

**Independent Test**: Inspect research, Portfolio Overview, and a position at 1280×720 plus a wider desktop in both themes; both groups, headline detail, and one substantive panel coexist without whole-shell overflow, clipped primary controls, or unexplained empty cards.

### Tests for User Story 3

- [x] T023 [US3] Add component matrix case 4 for long labels/values, current-versus-focus styling, concise freshness, labelled group regions, and unchanged/unavailable/incomplete/stale-cached/calculated/provider-sourced/user-authored non-color semantics in tests/unit/components/preferences-consumers.test.tsx and tests/unit/components/async-region.test.tsx
- [x] T024 [P] [US3] Adapt existing provider-outage and runtime browser owners for compact plus detail degraded states, minimum-viewport geometry, light/dark/system preservation, the honest below-minimum notice, console/network health, and shell overflow without adding cases in tests/e2e/provider-outage.spec.ts and tests/e2e/runtime-security.spec.ts

### Implementation for User Story 3

- [x] T025 [US3] Implement the reviewed 296–344px navigator width, active-context group allocation, stable scrollbars, min-height/min-width zero, compact 50–52px rows, and focus/current/theme states in src/features/market-workspace/market-workspace.module.css
- [x] T026 [P] [US3] Remove the research hard minimum, provide flexible chart/facts/evidence columns, and add a bounded embedded chart height without weakening its keyboard/table alternative in src/features/research/research-workspace.module.css and src/features/research/chart/financial-chart.tsx
- [x] T027 [P] [US3] Reflow Portfolio aggregate metrics, native/FX regions, headings, and contained holdings table within the narrowed detail canvas in src/features/portfolio/portfolio-workspace.module.css
- [x] T028 [P] [US3] Reflow position metrics plus audit/intelligence panels with contained ledger overflow and wider-screen content growth in src/features/portfolio/position-workspace.module.css and src/features/ledger/ledger.module.css
- [x] T029 [US3] Reconcile compact and full reporting so positive/negative/unchanged direction, unavailable, fresh/cached/stale/fixture, calculated, provider-sourced, user-authored, session, and source evidence remains truthful without color-only meaning or duplicate polling in src/features/market-workspace/market-workspace-context.tsx and src/features/market-data/presentation-context.tsx

**Checkpoint**: User Story 3 is independently demonstrable at minimum and wide desktop sizes with honest states and no wasted outer canvas.

---

## Phase 6: User Story 4 - Preserve Selection, History, and Keyboard Flow (Priority: P2)

**Goal**: Keep direct links, Back/Forward, rapid selection, invalid recovery, focus, and every protected draft correct within the persistent frame.

**Independent Test**: Direct-open research and position routes, use Back/Forward across both groups, switch quickly under delayed responses, exercise an invalid asset/closed position, and attempt selection while ledger/thesis/target drafts are dirty.

### Tests for User Story 4

- [x] T030 [US4] Add component matrix cases 5–7 for route/history/current-link restoration, private-state-negative URL/history assertions, delayed-response identity, invalid-resource error/retry, coordinated refresh, and guarded programmatic navigation to the existing owner in tests/unit/components/preferences-consumers.test.tsx
- [x] T031 [P] [US4] Fold direct/reload/Back/Forward, URL/history exclusion of notes/drafts/financial values/mutation authority/provider payloads, rapid selection, invalid fallback, keyboard focus, and ledger/thesis/target/Import/Settings dirty selection protection into existing cases without adding production cases in tests/e2e/watchlist.spec.ts, tests/e2e/asset-detail.spec.ts, tests/e2e/multi-currency-portfolio.spec.ts, tests/e2e/portfolio-ledger.spec.ts, tests/e2e/bulk-import.spec.ts, and tests/e2e/runtime-security.spec.ts

### Implementation for User Story 4

- [x] T032 [US4] Distinguish missing/closed resource resolution from transient local read failure, retain a bounded retry state, and target fallback focus inside the detail viewport in src/components/workspace/routed-workspace.tsx and src/components/workspace/workspace-resource-boundary.tsx
- [x] T033 [P] [US4] Update fallback terminology for valid non-member research and preserve one-way replace transitions without redirect loops in src/components/workspace/workspace-location.ts
- [x] T034 [US4] Extend the established dirty-navigation contract to guarded programmatic destinations, keep global asset search from bypassing a protected draft, and preserve the existing Import and Settings provider behavior in src/components/workspace/dirty-navigation-provider.tsx, src/features/watchlist/global-asset-search.tsx, src/features/import/import-workspace.tsx, and src/features/preferences/settings-drawer.tsx
- [x] T035 [US4] Give thesis and target drafts route-level Stay/Discard/Back/unload protection and pass client-side navigation through ledger discard completion in src/features/planning/planning-editors.tsx, src/features/ledger/ledger-table.tsx, and src/features/portfolio/position-workspace.tsx
- [x] T036 [US4] Preserve navigator focus and scroll on ordinary selection/history changes, scroll restored current rows into view without forcing focus, and announce detail/fallback identity changes in src/features/market-workspace/unified-market-navigator.tsx and src/features/market-workspace/market-workspace-frame.tsx

**Checkpoint**: All four user stories are functional with route-derived selection, no mixed identity, safe drafts, and deterministic recovery.

---

## Phase 7: Documentation, Acceptance, and Reconciliation

**Purpose**: Reconcile authoritative guidance, retained test limits, visual evidence, final gates, and cleanup without duplicating builds or suites.

- [x] T037 [P] Replace table-first/obsolete-rail descriptions with the dual-group frame, context defaults, and route behavior in README.md and docs/desktop-workspace.md
- [x] T038 [P] Document the shared layout/resource boundary and the actual non-duplicative gate set in docs/architecture.md, docs/testing.md, and src/app/(workspace)/README.md
- [x] T039 [P] Update the manual release checklist for minimum/wide density, both-group history, rapid selection, non-member research, and dirty drafts in docs/regression-test.md
- [x] T040 Inventory the final Vitest and Playwright cases and retain at most 300 deterministic cases without increasing the measured 62-file baseline plus exactly 14 production browser cases; reconcile the stale 60-file statement in docs/testing.md without deleting unrelated evidence
- [x] T041 Run the focused jsdom/security commands from specs/007-unify-market-workspaces/quickstart.md and resolve only in-scope failures
- [ ] T042 Use the browser:control-in-app-browser skill for the distinct isolated 1440×900-or-wider light/dark visual hierarchy pass, explicitly inspecting unchanged, unavailable, stale/cached, calculated, provider-sourced, and user-authored non-color distinctions from specs/007-unify-market-workspaces/quickstart.md without repeating mutation acceptance

  **Pending evidence (2026-07-14)**: The required skill was initialized, but its browser inventory was empty in this session. No alternate browser-control surface was substituted. The automated 1280×720 geometry/theme/state checks passed; the distinct wider visual hierarchy review remains manual follow-up.

- [x] T043 Capture the process/listener baseline, then run format check, lint, typecheck, deterministic tests, development runtime, and the production build/browser wrapper exactly once as listed in specs/007-unify-market-workspaces/plan.md; finish with git diff --check
- [x] T044 Reconcile every requirement, both checklists, task boxes, final diff, spec status, temporary artifacts, and the final process/listener inventory in specs/007-unify-market-workspaces/tasks.md and specs/007-unify-market-workspaces/checklists/workspace-ux.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Starts immediately and establishes process/test ownership.
- **Foundation (Phase 2)**: Depends on Setup and blocks all story implementation.
- **US1 and US2 (Phases 3–4)**: Depend on the shared frame; their detail canvases and primary tests can progress in parallel, but edits to the shared context/navigator must be serialized.
- **US3 (Phase 5)**: Depends on the US1/US2 component structures so final geometry styles real panels rather than placeholders.
- **US4 (Phase 6)**: Route/error helpers can begin after Foundation; final history/dirty assertions depend on the US1/US2 canvases.
- **Documentation/Acceptance (Phase 7)**: Depends on all selected stories and stable source/test behavior.

### User Story Dependencies

- **US1 (P1)**: Starts after Foundation; independently delivers continuous Watchlist research and membership management.
- **US2 (P1)**: Starts after Foundation; independently delivers continuous Portfolio Overview/current-position work and may proceed beside US1 except where the shared context changes.
- **US3 (P2)**: Depends on the completed US1/US2 visible structures; its layout remains independently testable at fixed viewports.
- **US4 (P2)**: Uses Foundation's route-backed links; final completion depends on the story canvases that contain dirty editors and delayed resources.

### Within Each User Story

- Add or rewrite the smallest failing durable-behavior assertion before its implementation.
- Keep server DTO/domain authority unchanged; presentation models precede composed canvases.
- Keep shared-context edits serialized even when story-specific CSS/tests are parallel.
- Complete the independent story checkpoint before final cross-story acceptance.

### Parallel Opportunities

- T002 and T004 own fixture and row-view files and can proceed together.
- After Foundation, T008–T009 (US1 tests) and T016–T017 (US2 tests) own separate files except the shared component owner, whose edits must be serialized.
- T019 can proceed beside T018/T020 because it owns the position hook.
- T026–T028 own separate research, Portfolio, and position/ledger styles.
- T024 and T031 are phase-ordered because both update the retained runtime-security browser owner; do not run those edits concurrently.
- T037–T039 own different documentation files.

## Parallel Example: Primary Workspaces

```text
Task A: T008–T015 (Watchlist navigator actions and embedded research)
Task B: T016–T022 (Portfolio Overview, position identity, ledger/intelligence canvas)
```

## Parallel Example: Dense Layout

```text
Task A: T026 (research/chart geometry)
Task B: T027 (Portfolio Overview geometry)
Task C: T028 (position/ledger geometry)
```

## Implementation Strategy

### MVP First (User Story 1)

1. Complete Setup and Foundation.
2. Add US1 failing component/browser evidence.
3. Deliver first-member selection, both groups, in-place research, and Watchlist actions.
4. Run the US1 focused checkpoint before expanding position presentation.

### Incremental Delivery

1. Foundation establishes one persistent route/resource owner.
2. US1 removes Watchlist table-to-detail-to-back friction.
3. US2 removes Portfolio-to-position-to-back friction without touching financial authority.
4. US3 fills minimum and wide desktop canvases with legible substantive evidence.
5. US4 closes history, identity, fallback, focus, and dirty-draft gaps.
6. Final acceptance runs each underlying gate once and reconciles all agent-started processes.

## Notes

- `[P]` means different-file work that can proceed without an incomplete dependency; shared context/navigator edits are intentionally serialized.
- Browser owners are rewritten, not added; the production case cap remains 14.
- The existing component owner receives exactly the seven consolidated cases enumerated in plan.md so the deterministic inventory stays at or below 300 cases without increasing the measured 62-file baseline.
- No contract change warrants API, integration, migration, accounting, import, backup, or live-provider test tasks.
- No commit, deployment, publishing, paid resource, or destructive operator-data action is authorized.
