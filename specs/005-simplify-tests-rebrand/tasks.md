---
description: "Dependency-ordered tasks for lean tests, RazTrader Desk branding, and initial GitHub publication"
---

# Tasks: Lean Tests and RazTrader Desk Rebrand

**Input**: Design documents from `/specs/005-simplify-tests-rebrand/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/lean-test-brand.md](contracts/lean-test-brand.md), [quickstart.md](quickstart.md)

**Tests**: This feature deliberately deletes low-value automation but requires retained deterministic evidence for protected invariants, concise browser evidence for major journeys, and one non-duplicative final command set.

**Organization**: User Story 1 owns the lean evidence portfolio and User Story 2 owns compatible branding. Verification/reconciliation finishes the feature before the separately authorized GitHub publishing workflow begins.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel because it touches different files after stated dependencies
- **[Story]**: Maps the task to a user story from [spec.md](spec.md)
- Every task names its owning file or exact file set

## Phase 1: Setup and Baseline

**Purpose**: Establish truthful inventories and publication scope before destructive test deletion or Git mutation.

- [x] T001 Confirm Node 24.18.0, branch `005-simplify-tests-rebrand`, dirty-worktree preservation, empty target-repository state, authenticated GitHub owner, and no configured remote in `specs/005-simplify-tests-rebrand/verification.md`
- [x] T002 Record the 92-file/642-case Vitest baseline, 16-spec/100-instance Playwright baseline, 14 visual snapshots, protected-invariant owner map, current brand surfaces, compatibility identifiers, intended initial-import scope, and immutable historical/dependency/compatibility manifests in `specs/005-simplify-tests-rebrand/verification.md`

---

## Phase 2: Foundational Evidence Ownership

**Purpose**: Remove duplication only after protected tests and residual risks have explicit owners.

**⚠️ CRITICAL**: Complete this phase before browser/config cleanup; numeric targets never authorize deleting the last protected-invariant test.

- [x] T003 [P] Delete duplicated component test files `tests/unit/components/accessibility.test.tsx`, `component-test-environment.test.tsx`, `crud-ui.test.tsx`, `data-table.test.tsx`, `desktop-data-safety.test.tsx`, `desktop-import.test.tsx`, `desktop-ledger.test.tsx`, `desktop-planning.test.tsx`, `desktop-portfolio.test.tsx`, `desktop-research.test.tsx`, `desktop-shell.test.tsx`, `desktop-viewport-gate.test.tsx`, `desktop-watchlist.test.tsx`, `dirty-navigation.test.tsx`, `drawer.test.tsx`, `legacy-pwa-retirement.test.tsx`, `market-data-presentation-context.test.tsx`, `market-data-provenance.test.tsx`, `presentation-workflows.test.tsx`, `provenance.test.tsx`, `routed-workspace.test.tsx`, `theme-provider.test.tsx`, `use-asset-research.test.tsx`, `use-watchlist.test.tsx`, `workspace-notice.test.tsx`, and `workspace-resource-boundary.test.tsx`
- [x] T004 [P] Delete redundant/meta test files `tests/unit/application/planning-preferences-services.test.ts`, `tests/unit/components/workspace-location.test.ts`, `tests/unit/planning/thesis-targets.test.ts`, `tests/unit/scripts/migrate.test.ts`, `tests/unit/scripts/require-runtime.test.ts`, `tests/unit/scripts/run-playwright.test.ts`, `tests/integration/application/user-domain-services.test.ts`, `tests/integration/repositories/preferences-planning.test.ts`, and `tests/integration/performance/supported-scale.test.ts`
- [x] T005 Trim exhaustive equivalence tables to representative happy/boundary/hostile cases without dropping protected ownership in `tests/unit/imports/import-preview.test.ts`, `tests/unit/backup/backup-schema.test.ts`, `tests/integration/api/security-boundaries.test.ts`, `tests/unit/lib/time.test.ts`, `tests/unit/imports/csv-parser.test.ts`, `tests/unit/security/urls.test.ts`, `tests/unit/components/legacy-pwa-cleanup.test.ts`, and `tests/unit/lib/client-api.test.ts`
- [x] T006 Remove global and glob-specific numeric coverage pressure while retaining optional coverage-report configuration in `vitest.config.ts`

**Checkpoint**: The deterministic suite is materially smaller and every protected contract group still has at least one owner.

---

## Phase 3: User Story 1 - Maintain a Lean Safety-Focused Test Portfolio (Priority: P1) 🎯 MVP

**Goal**: Keep no more than 300 deterministic cases/60 files and 14 production Chromium cases while protecting major financial/data/security workflows.

**Independent Test**: List both test systems, inspect the protected-owner map, and run retained focused cases; the inventory meets the numeric limits with no orphaned protected invariant.

### Implementation for User Story 1

- [x] T007 [P] [US1] Delete `tests/e2e/accessibility-desktop.spec.ts`, `cross-browser.spec.ts`, `desktop-layout.spec.ts`, `desktop-performance.spec.ts`, `desktop-visual.spec.ts`, `legacy-pwa-retirement.spec.ts`, `navigation-history.spec.ts`, `rationale-targets.spec.ts`, and all files under `tests/e2e/desktop-visual.spec.ts-snapshots/`
- [x] T008 [US1] Trim retained production browser cases to watchlist 1, asset detail 1, ledger 3, multi-currency 2, import 2, restore 1, provider outage 1, and runtime security 2, including an exact `RazTrader Desk` browser-title/workspace-brand assertion, in `tests/e2e/watchlist.spec.ts`, `asset-detail.spec.ts`, `portfolio-ledger.spec.ts`, `multi-currency-portfolio.spec.ts`, `bulk-import.spec.ts`, `backup-restore.spec.ts`, `provider-outage.spec.ts`, and `runtime-security.spec.ts`
- [x] T009 [P] [US1] Collapse browser configuration to `desktop-chromium` and `runtime-chromium`, remove visual/min/wide/Firefox/WebKit routing, and preserve isolated production/development servers in `playwright.config.ts`
- [x] T010 [US1] Simplify the browser runner to `e2e` and `runtime`, retain one production Chromium project, remove the visual suite/command, and make browser installation Chromium-only in `scripts/run-playwright.ts` and `package.json`
- [x] T011 [US1] Run deterministic and browser list commands, prove ≤300 cases/≤60 files, ≤14 production cases, exactly two browser projects, no visual artifacts/command, and record the final protected-owner map in `specs/005-simplify-tests-rebrand/verification.md`
- [x] T012 [US1] Reconcile lean commands, retained guarantees, removed automated guarantees, and manual residual risks in `README.md`, `docs/testing.md`, and `docs/regression-test.md`

**Checkpoint**: User Story 1 independently delivers a smaller maintainable portfolio with constitution-required evidence intact.

---

## Phase 4: User Story 2 - Use the RazTrader Desk Product Name (Priority: P2)

**Goal**: Present one exact current display name without breaking stored data or legacy cleanup.

**Independent Test**: Scan active brand surfaces and inspect the built app; all current visible identity is `RazTrader Desk`, package identity is `raztrader-desk`, and compatibility IDs are byte-for-byte unchanged.

### Implementation for User Story 2

- [x] T013 [P] [US2] Rename package metadata to `raztrader-desk` in `package.json` and `package-lock.json` without changing dependency versions
- [x] T014 [P] [US2] Rename browser metadata, navigation/current-workspace branding, favicon title, and runtime error branding in `src/app/layout.tsx`, `src/components/workspace/desktop-navigation.tsx`, `src/components/workspace/legacy-pwa-retirement.tsx`, `public/favicon.svg`, `scripts/require-runtime.ts`, and `scripts/migrate.ts`
- [x] T015 [US2] Rename current product references in `README.md`, `AGENTS.md`, `.specify/memory/constitution.md`, `docs/architecture.md`, `docs/desktop-workspace.md`, `docs/ai-integration.md`, `docs/data-sources.md`, `docs/database-schema.md`, `docs/market-data-caching.md`, and `docs/testing.md` while retaining exact legacy/historical compatibility references
- [x] T016 [US2] Scan active surfaces for obsolete display branding, reproduce the immutable historical/dependency/compatibility manifest digests, and record exact intentional old-name exceptions in `specs/005-simplify-tests-rebrand/verification.md`

**Checkpoint**: User Story 2 independently delivers the RazTrader Desk visible identity with no data-contract migration.

---

## Phase 5: Verification and Reconciliation

**Goal**: Establish a fully verified and reconciled feature state ready for the separate GitHub publishing workflow.

**Independent Test**: Every retained gate passes, every requirement has evidence, every checklist/task is complete, and the feature artifacts make no self-referential commit/push claim.

### Final Verification

- [x] T017 Run the single aggregate `npm run verify` gate and record formatting, lint, strict type, retained deterministic test, and production-build evidence in `specs/005-simplify-tests-rebrand/verification.md`
- [x] T018 [P] Run the distinct `npm run test:runtime` development server/CSP/request-security flow and record browser/network/server evidence in `specs/005-simplify-tests-rebrand/verification.md`
- [x] T019 Run the distinct `npm run test:e2e` retained production Chromium journeys and record case counts/browser problems in `specs/005-simplify-tests-rebrand/verification.md`
- [x] T020 [P] Run `npm audit --audit-level=high` without changing dependencies and record applicable residual findings in `specs/005-simplify-tests-rebrand/verification.md`
- [x] T021 Reconcile all requirements, checklist/task boxes, retained-risk mapping, final spec status, all three immutable baseline digests, `git diff --check`, and scoped final review in `specs/005-simplify-tests-rebrand/spec.md`, `tasks.md`, `checklists/*.md`, and `verification.md`, then hand the complete feature to the separately authorized GitHub publish workflow

**Checkpoint**: The Spec Kit feature is complete and publication may begin without self-referential evidence.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup**: Starts immediately and is read-only.
- **Foundational**: Depends on T001–T002 and blocks browser/config deletion.
- **US1**: Depends on protected ownership from T003–T006.
- **US2**: Can run in parallel with US1 after setup except for shared README/AGENTS/docs files, which follow T012.
- **Verification**: Depends on US1 and US2. The external publishing workflow is strictly after T021.

### Parallel Opportunities

- T003 and T004 delete disjoint test groups.
- T007 and T013/T014 touch disjoint browser/branding files.
- T018 and T020 are distinct after the successful aggregate gate; T019 follows T018 to avoid concurrent server/process ambiguity.

## Parallel Example: Lean Tests and Branding

```text
Task T003: Delete duplicated component test files
Task T004: Delete redundant unit/integration/meta test files

After foundational ownership:
Task T007: Delete obsolete browser specs and snapshots
Task T013: Rename package metadata
Task T014: Rename active source/runtime branding
```

## Implementation Strategy

### MVP First (User Story 1)

1. Record baseline and protected owners.
2. Delete duplicate observers and trim exhaustive matrices.
3. Collapse browser projects/specs.
4. Prove the lean inventory limits and retained ownership.

### Incremental Delivery

1. **Lean evidence**: fewer tests without orphaning protected contracts.
2. **Compatible rebrand**: current visible identity only.
3. **Verified handoff**: full gates and reconciled evidence, followed by the separately authorized staged audit/commit/direct `main` push.

## Requirement-to-Task Traceability

| Requirements                 | Owning tasks          |
| ---------------------------- | --------------------- |
| FR-001–FR-005, QR-001–QR-003 | T002–T012, T017–T021  |
| FR-006–FR-009                | T013–T016, T017, T021 |
| QR-004                       | T013, T017, T021      |

## Notes

- No migration, database, API, provider-live, mobile, deployment, or dependency-update task is applicable.
- Completed specs 001–004 are historical evidence and are not mechanically rebranded.
- After T021, the explicitly authorized GitHub workflow reviews/stages the complete initial import, keeps `.env.local` and generated/private data ignored, creates one commit, and pushes `main` without a PR.
