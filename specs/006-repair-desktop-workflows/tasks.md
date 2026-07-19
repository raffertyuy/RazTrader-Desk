# Tasks: Reliable Desktop Workflows and Table UX

**Input**: Design documents from `specs/006-repair-desktop-workflows/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, and `quickstart.md`

**Tests**: Durable behavior, provider trust, optimistic concurrency, financial-result presentation, and persisted browser layout all receive the smallest deterministic regression. Existing browser journeys are extended rather than duplicated.

**Organization**: Tasks are grouped by user story so each repaired workflow remains independently testable. No dependency, schema, accounting, provider-host, or authentication change is permitted.

## Phase 1: Setup and Safety Baseline

**Purpose**: Preserve the operator's dirty worktree and pre-existing application/browser processes before implementation.

- [x] T001 Confirm Node 24.18.0, record the current Git/process/listener baseline, and follow the isolation rules in specs/006-repair-desktop-workflows/quickstart.md

---

## Phase 2: Foundational Review

**Purpose**: Confirm the existing boundaries shared by the stories; no new schema, package, or infrastructure is needed.

- [x] T002 Verify the fixed-provider, isolated-database, decimal-string, same-origin, and browser-storage constraints against specs/006-repair-desktop-workflows/contracts/watchlist-mutations.md and specs/006-repair-desktop-workflows/contracts/table-layout.md before changing shared code

**Checkpoint**: Existing architecture and deterministic fixtures are ready; story work may proceed.

---

## Phase 3: User Story 1 - Dependable Watchlist Actions (Priority: P1) 🎯 MVP

**Goal**: Add, reorder, and remove Watchlist items without repeated search, false ETag conflicts, overlapping moves, or premature success announcements.

**Independent Test**: With a deterministic partial candidate, add once, refresh quote metadata, move down/up, reload, remove, and separately prove a real membership conflict returns 412.

### Tests for User Story 1

- [x] T003 [P] [US1] Add failing original-query cache reuse, partial-candidate, and idempotent-add service regressions in tests/unit/application/market-workspace-service.test.ts
- [x] T004 [P] [US1] Add failing membership-only ETag, stale-quote-age, and genuine-concurrency regressions in tests/integration/api/user-domain-routes.test.ts
- [x] T005 [P] [US1] Extend Watchlist add/reorder/remove browser assertions, including pending-button and manual-sort behavior, in tests/e2e/watchlist.spec.ts

### Implementation for User Story 1

- [x] T006 [US1] Validate the original bounded query, reuse its trusted SEARCH result, and perform at most one exact QUOTE currency confirmation in src/lib/client/contracts/market-data.ts, src/app/api/v1/assets/handlers.ts, and src/application/services/market-workspace-service.ts
- [x] T007 [P] [US1] Derive the Watchlist revision only from stable ordered membership fields in src/application/services/watchlist-service.ts
- [x] T008 [US1] Generate and validate membership-only Watchlist ETags for GET, reorder, and remove in src/app/api/v1/watchlist/handlers.ts
- [x] T009 [US1] Submit original-query candidate resolution, add the shared async reorder callback contract, await confirmed success, block overlapping moves, and handle 412 recovery in src/features/watchlist/global-asset-search.tsx, src/features/watchlist/use-watchlist.ts, src/features/watchlist/watchlist-table.tsx, and src/components/ui/data-table.tsx

**Checkpoint**: Watchlist membership actions work independently and volatile quote changes no longer cause conflicts.

---

## Phase 4: User Story 2 - Understand Asset Identity (Priority: P1)

**Goal**: Enrich pending assets in place from exact fixed-provider evidence and label unresolved metadata honestly.

**Independent Test**: Resolve an existing pending imported asset with a matching deterministic provider, then repeat with an unavailable provider and verify identity/financial history are preserved in both cases.

### Tests for User Story 2

- [x] T010 [P] [US2] Add pending-to-resolved, existing-ID preservation, provider-failure, and currency-conflict regressions in tests/unit/application/market-workspace-service.test.ts
- [x] T011 [P] [US2] Add refresh-driven enrichment contract coverage without ledger mutation in tests/integration/api/asset-routes.test.ts and tests/integration/api/user-domain-routes.test.ts

### Implementation for User Story 2

- [x] T012 [US2] Add an explicit pending-asset enrichment operation that preserves canonical ID and ledger authority in src/application/services/market-workspace-service.ts
- [x] T013 [US2] Invoke bounded enrichment before manual quote refresh for requested pending assets in src/infrastructure/composition-root.ts
- [x] T014 [P] [US2] Replace indiscriminate “Name unavailable” copy with confirmed, pending, and unavailable metadata states in src/features/watchlist/watchlist-table.tsx and src/features/portfolio/positions-table.tsx

**Checkpoint**: Confirmed names appear when evidence exists; unresolved assets remain usable and truthful.

---

## Phase 5: User Story 3 - Fit Tables to the Work (Priority: P2)

**Goal**: Provide bounded pointer/keyboard column resizing, per-table local persistence, reset, useful defaults, and contained overflow.

**Independent Test**: Resize Watchlist, Portfolio, and Ledger columns with pointer and keyboard, reload and switch routes, verify isolated persistence, inject malformed storage, then reset to defaults.

### Tests for User Story 3

- [x] T015 [P] [US3] Add failing validation, clamping, storage-failure, pointer, keyboard, per-table isolation, and reset component tests in tests/unit/components/data-table.test.tsx
- [x] T016 [P] [US3] Add persisted-width, malformed-storage, pinned-control reachability, and page-overflow browser assertions in tests/e2e/watchlist.spec.ts and tests/e2e/portfolio-ledger.spec.ts

### Implementation for User Story 3

- [x] T017 [US3] Implement versioned exception-safe table-layout parsing, clamping, persistence, and reset in src/components/ui/table-layout.ts
- [x] T018 [US3] Implement computed column geometry, accessible separator handles, and width announcements in src/components/ui/data-table.tsx and src/components/ui/data-table.module.css
- [x] T019 [US3] Declare reviewed Watchlist widths, merge extended provenance into a resizable Data status column, and unpin status in src/features/watchlist/watchlist-table.tsx and src/features/watchlist/watchlist-workspace.module.css
- [x] T020 [P] [US3] Declare reviewed Portfolio position widths and keep Freshness scrollable in src/features/portfolio/positions-table.tsx and src/features/portfolio/portfolio-workspace.module.css
- [x] T021 [P] [US3] Declare reviewed full-width Ledger columns and bounded table overflow in src/features/ledger/ledger-table.tsx and src/features/ledger/ledger.module.css

**Checkpoint**: Each primary table is independently customizable and never makes the page itself scroll horizontally.

---

## Phase 6: User Story 4 - Read Financial Direction at a Glance (Priority: P2)

**Goal**: Apply decimal-safe gain/loss/unchanged/unavailable semantics to Portfolio result fields while leaving neutral financial inputs neutral.

**Independent Test**: Render positive, negative, zero, and unavailable fixture results at row, native subtotal, and converted-total levels and verify text/icon meaning plus light/dark color treatment.

### Tests for User Story 4

- [x] T022 [P] [US4] Extend decimal-safe direction and accessible-label component coverage in tests/unit/components/market-data-values.test.tsx
- [x] T023 [P] [US4] Add Portfolio positive, negative, zero, unavailable, and neutral-field browser assertions in tests/e2e/multi-currency-portfolio.spec.ts

### Implementation for User Story 4

- [x] T024 [US4] Use ChangeValue only for unrealized, realized, and daily result fields in src/features/portfolio/positions-table.tsx, src/features/portfolio/portfolio-summary-strip.tsx, src/features/portfolio/currency-breakdown.tsx, and src/features/portfolio/position-workspace.tsx
- [x] T025 [US4] Align Portfolio directional spacing, icon, gain/loss/unchanged, and theme contrast styles in src/features/portfolio/portfolio-workspace.module.css and src/features/portfolio/position-workspace.module.css

**Checkpoint**: Portfolio result direction is readable without color and neutral amounts remain neutral.

---

## Phase 7: User Story 5 - Make Saved Settings Take Effect (Priority: P2)

**Goal**: Drive mounted refresh schedulers and Portfolio projection from successfully persisted preferences, and reset imports to the current saved timezone.

**Independent Test**: Save base currency and both refresh intervals, observe mounted consumers update once, then exercise failed save and import reset without leaking draft values.

### Tests for User Story 5

- [x] T026 [P] [US5] Add consumer scheduling, successful-cache update, failed-save isolation, Portfolio invalidation, and import-reset component tests in tests/unit/components/preferences-consumers.test.tsx
- [x] T027 [P] [US5] Extend settings, base-currency reprojection, theme, and import-timezone browser coverage in tests/e2e/multi-currency-portfolio.spec.ts and tests/e2e/bulk-import.spec.ts

### Implementation for User Story 5

- [x] T028 [P] [US5] Feed persisted Watchlist refresh seconds into the mounted scheduler in src/features/watchlist/watchlist-workspace.tsx
- [x] T029 [P] [US5] Feed persisted selected-asset refresh seconds into research and position schedulers in src/features/research/asset-research-workspace.tsx and src/features/portfolio/position-workspace.tsx
- [x] T030 [US5] Invalidate the open Portfolio resource only after a successful changed base-currency save in src/features/preferences/settings-drawer.tsx
- [x] T031 [US5] Reset the import draft to the current saved timezone and clear the draft override in src/features/import/use-import-workflow.ts

**Checkpoint**: Saved settings affect every intended mounted consumer; failed drafts affect none.

---

## Phase 8: User Story 6 - Use the Desktop Canvas Efficiently (Priority: P3)

**Goal**: Recover the side-rail width, reduce permanent raw-data expansion and nested horizontal rails, and validate every primary desktop journey at 1280×720.

**Independent Test**: Inspect all primary routes at 1280×720 and a wider desktop, exercise navigation/history and critical success/error states, and confirm no page overflow, unhandled console error, or unexplained failed local request.

### Tests for User Story 6

- [x] T032 [P] [US6] Set the supported 1280×720 acceptance viewport and add top-navigation/history/overflow checks in tests/e2e/support/functional-app-fixture.ts and tests/e2e/runtime-security.spec.ts
- [x] T033 [P] [US6] Extend ledger, research, import, backup/restore, loading, empty, and error journey coverage in tests/e2e/portfolio-ledger.spec.ts, tests/e2e/asset-detail.spec.ts, tests/e2e/bulk-import.spec.ts, tests/e2e/backup-restore.spec.ts, and tests/e2e/provider-outage.spec.ts

### Implementation for User Story 6

- [x] T034 [US6] Integrate brand, Watchlist, Portfolio, Import, search, and Settings into one persistent top bar in src/components/workspace/desktop-shell.tsx, src/components/workspace/desktop-navigation.tsx, src/components/workspace/workspace-command-bar.tsx, and src/components/workspace/desktop-shell.module.css
- [x] T035 [P] [US6] Give the position ledger a full-width row and wrap audit cards without a second horizontal rail in src/features/portfolio/position-workspace.module.css and src/features/ledger/ledger.module.css
- [x] T036 [P] [US6] Collapse raw chart values by default and balance research evidence into explicit columns in src/features/research/asset-research-workspace.tsx, src/features/research/chart/chart-values-table.tsx, and src/features/research/research-workspace.module.css

**Checkpoint**: The desktop canvas is proportionate and every primary workflow remains reachable and keyboard operable.

---

## Phase 9: Polish, Acceptance, and Reconciliation

**Purpose**: Reconcile shared assertions, execute non-duplicative verification, and report any environment-only gap truthfully.

- [x] T037 [P] Reconcile existing browser assertions with the pre-existing decimal display-format changes without weakening exact mutation assertions in tests/e2e/portfolio-ledger.spec.ts and tests/e2e/multi-currency-portfolio.spec.ts
- [x] T038 Run the story-focused Vitest commands and record red/green evidence from specs/006-repair-desktop-workflows/quickstart.md
- [ ] T039 Run the requested Playwright MCP matrix at 1280×720 and a wider desktop, recording console/page/request evidence against specs/006-repair-desktop-workflows/quickstart.md
- [x] T040 Run npm run verify, npm run test:runtime, npm run test:e2e, and npm audit --audit-level=high exactly once when no pre-existing process owns .next, as constrained by specs/006-repair-desktop-workflows/plan.md
- [x] T041 Reconcile completed task checkboxes, requirements, UX checklist, Git diff, and final process/listener inventory in specs/006-repair-desktop-workflows/tasks.md

**Environment note (T039)**: The in-app Playwright MCP connection was retried after implementation and returned `No browser is available`; it therefore could not own a manual 1280×720/wide-browser session in this run. The isolated repository Playwright fallback completed all 14 production journeys at 1280×720 plus both development-runtime journeys without using operator data.

**Verification evidence**: The focused red/green owners finished with 50 passing checks. `npm run verify` passed formatting, zero-warning lint, strict TypeScript, 293 deterministic tests (plus one intentional skip), and the production build. Runtime Playwright passed 2/2 and production Playwright passed 14/14 after the failing assertions exposed during the first acceptance pass were corrected without weakening raw decimal or mutation checks. `npm audit --audit-level=high` passed while reporting six moderate transitive advisories whose automatic fix requires breaking dependency changes. Final reconciliation found no repository app/build/test/browser worker, temporary listener, or newly retained isolated test directory; the pre-existing MCP process chains and the response-scoped in-app browser kernel were preserved.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup and safety (Phase 1)**: Starts immediately and remains the cleanup baseline.
- **Foundational review (Phase 2)**: Depends on Phase 1 and blocks code changes.
- **US1 and US2 (Phases 3–4)**: Share `MarketWorkspaceService`; complete US1 resolution before US2 reuses it for pending enrichment.
- **US3, US4, and US5 (Phases 5–7)**: Can proceed in parallel after Phase 2; US3 owns shared table geometry before its table adopters are complete.
- **US6 (Phase 8)**: Can begin after Phase 2, but final overflow evidence depends on US3 table geometry.
- **Polish (Phase 9)**: Depends on all selected stories; process-spawning gates also depend on safe `.next` ownership.

### User Story Dependencies

- **US1 (P1)**: No story dependency; MVP repair.
- **US2 (P1)**: Uses US1's trusted candidate confirmation path but remains independently testable through pending assets.
- **US3 (P2)**: No dependency on server stories.
- **US4 (P2)**: No dependency on server stories; reuses existing decimal-safe `ChangeValue`.
- **US5 (P2)**: No dependency on server stories; reuses the existing preferences SWR resource.
- **US6 (P3)**: Navigation/research/ledger layout is independent; final overflow acceptance follows US3.

### Parallel Opportunities

- T003–T005 can be authored in parallel before T006–T009.
- T010–T011 can be authored in parallel before T012–T014.
- T015–T016 can be authored in parallel; T020 and T021 can proceed together after T018.
- US4 and US5 can proceed concurrently because they own separate components.
- T032–T033 and T035–T036 own separate files and can proceed concurrently.
- T037 can proceed beside focused story verification once implementation settles.

## Parallel Examples

### Watchlist server and table work

```text
Task A: T003–T008 (trusted resolution and membership-only concurrency)
Task B: T015–T021 (generic table layout and primary table adoption)
```

### Portfolio/preferences and workspace layout

```text
Task A: T022–T025 (Portfolio direction)
Task B: T026–T031 (reactive preferences)
Task C: T032–T036 (desktop chrome, ledger, and research density)
```

## Implementation Strategy

### MVP First

1. Complete safety/foundational checks.
2. Capture failing US1 regressions.
3. Repair candidate confirmation and membership-only concurrency.
4. Validate add/reorder/remove independently before broader visual work.

### Incremental Delivery

1. US1 restores core Watchlist mutations.
2. US2 completes truthful asset enrichment.
3. US3 makes information density operator-adjustable.
4. US4 and US5 repair Portfolio readability and settings behavior.
5. US6 recovers canvas and completes the requested workflow audit.
6. Final acceptance executes each relevant gate once and preserves every pre-existing process/user edit.

## Notes

- `[P]` means different-file work that can proceed without an incomplete dependency.
- Logic-defect tests are written to fail before their implementation.
- Browser mutation flows use deterministic isolated data, never the operator database.
- No commits, deployment, publishing, paid resources, or destructive real-data actions are authorized.
