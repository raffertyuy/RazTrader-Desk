# Tasks: Reliable Local Runtime Defaults

**Input**: Design documents from `specs/003-fix-local-runtime/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`,
`quickstart.md`

**Tests**: Tests are required and precede implementation. Every task names its repeatable command or
observable evidence.

**Organization**: Tasks are grouped by user story so port/origin defaults, development CSP
compatibility, and runtime recovery remain independently testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel because it touches different files and has no incomplete dependency.
- **[Story]**: Maps work to the specification's user story.
- Every task includes exact file paths.

## Phase 1: Setup and Baseline

**Purpose**: Preserve the reproduced failure and the data invariant before behavioral edits.

- [x] T001 Record the Node/native-ABI failure, development CSP console error, current command defaults, and exact sample CSV SHA-256 baseline in `specs/003-fix-local-runtime/verification.md`
- [x] T002 [P] Verify runtime outputs remain ignored and source paths remain visible in `.gitignore`, `.prettierignore`, and `eslint.config.mjs`; change only if a required pattern is missing

---

## Phase 2: User Story 1 - Start on the Documented Local Address (Priority: P1) 🎯 MVP

**Goal**: Make 3100 the coherent default port/origin for local, production, and warned LAN entry
points while retaining intentional overrides.

**Independent Test**: With no override, development and production bind to `127.0.0.1:3100`; a
default-origin mutation passes; a mismatch fails; an intentional later CLI port plus matching origin
uses the custom value and does not retry.

### Tests for User Story 1

- [x] T003 [P] [US1] Add failing default-origin and explicit-origin validation assertions to `tests/unit/lib/config.test.ts`
- [x] T004 [P] [US1] Add failing command-contract tests for dev/start/LAN port 3100 defaults, loopback/LAN hosts, warnings, and custom CLI precedence in `tests/unit/scripts/local-runtime.test.ts`

### Implementation for User Story 1

- [x] T005 [US1] Set explicit port 3100 defaults for `dev`, `start`, `dev:lan`, and `start:lan` while preserving hosts/warnings and custom trailing CLI overrides in `package.json` and `package-lock.json`
- [x] T006 [P] [US1] Change the public and server-side accepted-origin defaults to `http://127.0.0.1:3100` in `.env.example` and `src/lib/config/env.ts`
- [x] T007 [US1] Align only the ignored `RAZ_APP_ORIGIN` line in `.env.local` to port 3100 without exposing or tracking the file
- [x] T008 [US1] Make T003–T004 pass and exercise no-override plus custom-port command probes on isolated databases, recording results in `specs/003-fix-local-runtime/verification.md`

**Checkpoint**: Default and custom addresses are coherent without any CSP or diagnostic change.

---

## Phase 3: User Story 2 - Develop Without False Runtime Errors (Priority: P1)

**Goal**: Permit React's development-only debugging capability while retaining the strict
production policy and every other security directive.

**Independent Test**: Generate both CSP profiles in one process, then load a primary workspace in a
real development browser with zero policy/runtime errors and prove production excludes
`unsafe-eval`.

### Tests for User Story 2

- [x] T009 [P] [US2] Add failing deterministic development/production CSP delta and invariant-header tests in `tests/unit/security/runtime-headers.test.ts`
- [x] T010 [P] [US2] Add failing browser assertions for development console/page/request errors and development/production CSP profiles in `tests/e2e/runtime-security.spec.ts`

### Implementation for User Story 2

- [x] T011 [US2] Generate security headers from the runtime mode and add `'unsafe-eval'` only to development `script-src` in `next.config.ts`
- [x] T012 [US2] Add an isolated deterministic development Playwright suite and `test:runtime` command in `scripts/run-playwright.ts`, `playwright.config.ts`, `package.json`, and `package-lock.json`
- [x] T013 [US2] Make T009–T010 pass in development and production, prove other CSP/security headers remain identical, and record browser/server-log evidence in `specs/003-fix-local-runtime/verification.md`

**Checkpoint**: Development is clean and production security is unchanged.

---

## Phase 4: User Story 3 - Correct Runtime Problems Before Startup (Priority: P2)

**Goal**: Stop unsupported Node/native ABI paths early with safe recovery guidance and document a
successful PowerShell sequence.

**Independent Test**: Supported versions pass silently; unsupported/native mismatch simulations
return one bounded actionable message before database loading; the documented clean start works on
an isolated database.

### Tests for User Story 3

- [x] T014 [P] [US3] Add failing supported/unsupported version, safe-message, and no-path/no-stack tests in `tests/unit/scripts/require-runtime.test.ts`
- [x] T015 [P] [US3] Add failing native-runtime versus generic migration failure mapping tests in `tests/unit/scripts/migrate.test.ts`

### Implementation for User Story 3

- [x] T016 [US3] Add the exact `.nvmrc` runtime preflight and wire install/build/migrate/dev/start/LAN guard boundaries in `scripts/require-runtime.ts`, `package.json`, `package-lock.json`, and `.npmrc`
- [x] T017 [US3] Map migration failures to bounded actionable native-runtime or generic guidance without stacks/paths in `scripts/migrate.ts`
- [x] T018 [US3] Make T014–T015 pass and validate the clean PowerShell startup sequence from `specs/003-fix-local-runtime/quickstart.md` against an isolated database

**Checkpoint**: Wrong-runtime failures are early and actionable; the supported path is silent.

---

## Phase 5: Documentation and Complete Regression

**Purpose**: Synchronize every operator surface and close all repository gates.

- [x] T019 [P] Replace active port 3000, runtime activation, custom-port, and development CSP guidance in `README.md`, `AGENTS.md`, `docs/desktop-workspace.md`, `docs/regression-test.md`, `docs/security.md`, and `docs/testing.md` while preserving historical `001`/`002` evidence
- [x] T020 Run and record `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:integration`, `npm run test:contract`, `npm run test:coverage`, `npm run db:check`, `npm run db:migrate`, and `npm run build` in `specs/003-fix-local-runtime/verification.md`
- [x] T021 Run and record `npm run test:runtime`, focused default/custom startup probes, and the complete `npm run test:e2e` production desktop matrix with zero unexpected errors in `specs/003-fix-local-runtime/verification.md`
- [x] T022 Run and record `npm run verify`, `npm audit --omit=dev --audit-level=high`, and `npm audit --audit-level=high` with advisory dispositions in `specs/003-fix-local-runtime/verification.md`
- [x] T023 Recheck the sample CSV hash, inspect final status/diff and ignored artifacts, reconcile 23/23 tasks and both checklists, map every FR/QR/SC to passing evidence, and record the final read-only Spec Kit analysis in `specs/003-fix-local-runtime/verification.md`

---

## Dependencies & Execution Order

### Phase dependencies

1. **Setup (Phase 1)**: Starts immediately and preserves baseline evidence.
2. **US1 (Phase 2)**: Depends on Setup; establishes the port/origin contract used by later browser
   work.
3. **US2 (Phase 3)**: Depends on US1 so the development browser runs at the final default.
4. **US3 (Phase 4)**: Depends on US1 package-script ownership but is otherwise independently
   testable.
5. **Regression (Phase 5)**: Depends on all stories.

### Within each user story

- Tests MUST be written and observed failing before implementation.
- Implementation follows the named failing tests.
- Focused tests and independent runtime evidence must pass before the story checkpoint.
- Files shared by multiple stories (`package.json`, `verification.md`) are edited sequentially.

### Parallel opportunities

- T002 can run beside baseline evidence capture.
- T003 and T004 can run in parallel.
- T009 and T010 can run in parallel.
- T014 and T015 can run in parallel.
- T019 documentation can begin after behavior stabilizes while focused regression runs.

## Parallel Example: User Story 2

```text
Task: "Add deterministic CSP profile tests in tests/unit/security/runtime-headers.test.ts"
Task: "Add development/production browser assertions in tests/e2e/runtime-security.spec.ts"
```

## Implementation Strategy

### MVP first

1. Capture the baseline.
2. Add failing US1 tests.
3. Change the four command/default-origin surfaces to 3100.
4. Prove default and custom startup independently.

### Incremental delivery

1. US1 makes the address coherent.
2. US2 makes development clean without weakening production.
3. US3 makes prerequisite failures actionable.
4. Phase 5 synchronizes docs and completes all gates.

## Notes

- No task changes database schema, provider behavior, financial logic, user data, or UI layout.
- `.env.local` is an explicitly requested local alignment and remains ignored/uncommitted.
- Optional Spec Kit auto-commit hooks remain disabled; no commit is created unless requested.
