---
description: "Dependency-ordered implementation tasks for flexible local runtime access"
---

# Tasks: Flexible Local Runtime Access

**Input**: Design documents from `/specs/004-local-network-runtime/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/local-runtime-security.md](contracts/local-runtime-security.md), [quickstart.md](quickstart.md)

**Tests**: Deterministic unit and contract regressions are required because the feature changes durable runtime behavior and a mutation security boundary. One development-runtime Playwright flow and direct package-script smokes provide distinct server/address evidence.

**Organization**: Tasks are grouped by user story. Shared request/configuration cleanup is foundational because every mutation route and every address form depends on it.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel because it touches different files after its stated dependencies
- **[Story]**: Maps the task to a user story from [spec.md](spec.md)
- Every task names its owning file or exact file set

## Phase 1: Setup and Evidence Baseline

**Purpose**: Establish an isolated, truthful baseline without modifying dependencies or stopping unrelated processes.

- [x] T001 Confirm Node 24.18.0, record the current branch/worktree preservation scope, and record the existing port-3000 listener without stopping it in `specs/004-local-network-runtime/verification.md`

---

## Phase 2: Foundational Request and Configuration Contract

**Purpose**: Replace the fixed-origin dependency once for all mutation handlers before address-specific stories are implemented.

**⚠️ CRITICAL**: Complete this phase before user-story work; otherwise individual handlers could enforce inconsistent origin policies.

- [x] T002 [P] Add a failing regression that runtime configuration no longer parses, defaults, exposes, or diagnoses `RAZ_APP_ORIGIN` in `tests/unit/lib/config.test.ts`
- [x] T003 [P] Add failing accepted-origin regressions for framework-normalized `127.0.0.1` URL plus preserved `Host`, `localhost`, LAN IP-literal, and custom-port targets in `tests/integration/api/security-boundaries.test.ts`
- [x] T004 Remove `RAZ_APP_ORIGIN`, `RuntimeConfig.appOrigin`, origin parsing, and public origin diagnostics in `src/lib/config/env.ts` after T002
- [x] T005 Replace configured-origin comparison with exact normalized `Origin` versus fixed local HTTP semantics plus parsed incoming `Host` authority in `src/lib/security/requests.ts` after T003
- [x] T006 [P] Remove `appOrigin` dependency fields and guard arguments from `src/app/api/v1/assets/handlers.ts`, `src/app/api/v1/backups/handlers.ts`, `src/app/api/v1/imports/positions/preview/handler.ts`, `src/app/api/v1/imports/positions/confirm/handler.ts`, `src/app/api/v1/ledger-events/handlers.ts`, `src/app/api/v1/planning/handlers.ts`, `src/app/api/v1/preferences/handlers.ts`, and `src/app/api/v1/watchlist/handlers.ts` after T004–T005
- [x] T007 [P] Remove obsolete `appOrigin` route wiring from all `src/app/api/v1/**/route.ts` mutation composition sites after T004–T005
- [x] T008 Remove obsolete `appOrigin` test dependencies in `tests/integration/api/asset-routes.test.ts`, `tests/integration/api/backup-context-routes.test.ts`, `tests/integration/api/import-routes.test.ts`, and `tests/integration/api/user-domain-routes.test.ts`, then run `npm run test:contract`

**Checkpoint**: All mutation handlers share one request-derived origin authority, and no runtime/test composition requires a configured origin.

---

## Phase 3: User Story 1 - Start on the Conventional Local Port (Priority: P1) 🎯 MVP

**Goal**: Normal development and production commands default to loopback port 3000 and work through loopback/localhost or a custom port without an origin setting.

**Independent Test**: With no origin setting, assert the normal command strings/defaults and complete a read plus mutation through both loopback names on an isolated unoccupied port; use port 3000 directly only if it is free.

### Tests for User Story 1

- [x] T009 [US1] Update the normal `dev`/`start` port, fixed-origin absence, and browser-runner fallback expectations in `tests/unit/scripts/local-runtime.test.ts` and `tests/unit/lib/config.test.ts`

### Implementation for User Story 1

- [x] T010 [US1] Change normal `dev`/`start` defaults to `127.0.0.1:3000`, remove the origin example, and remove the browser-runner origin injection while changing its fallback port in `package.json`, `.env.example`, and `playwright.config.ts`
- [x] T011 [US1] Run the focused US1 unit cases and record loopback plus `localhost` custom-port read/mutation evidence, or the precise environment limitation, in `specs/004-local-network-runtime/verification.md`

**Checkpoint**: User Story 1 is independently usable on normal loopback startup without a fixed origin.

---

## Phase 4: User Story 2 - Use a Trusted LAN Address Explicitly (Priority: P2)

**Goal**: Warning-bearing LAN development/production commands default to port 3000, and current machine interface IPs can load development internals and use the API without a configured origin.

**Independent Test**: Assert exact non-wildcard development-origin entries and LAN command strings, then start warned LAN mode on an isolated port and complete one read plus mutation through a current IP-literal address.

### Tests for User Story 2

- [x] T012 [P] [US2] Add IPv4/IPv6 current-interface hostname normalization plus no-wildcard/no-arbitrary-DNS requirements to `tests/unit/security/runtime-headers.test.ts`
- [x] T013 [US2] Update warned `dev:lan`/`start:lan` port-3000 expectations while retaining warning assertions in `tests/unit/scripts/local-runtime.test.ts`

### Implementation for User Story 2

- [x] T014 [US2] Enumerate loopback and current machine interface IPs into exact URL-hostname-form `allowedDevOrigins`, including bracketed IPv6, without changing CSP or CORS in `next.config.ts`
- [x] T015 [US2] Change warned LAN command defaults to `0.0.0.0:3000` without changing `scripts/warn-lan.ts` in `package.json`
- [x] T016 [US2] Run the focused US2 unit cases and record warning plus LAN-IP read/mutation evidence, interface details, or a precise firewall/environment limitation in `specs/004-local-network-runtime/verification.md`

**Checkpoint**: User Story 2 is independently usable through an explicit trusted-network command and a startup-time interface IP.

---

## Phase 5: User Story 3 - Reject Cross-Origin Mutations (Priority: P3)

**Goal**: Flexible local addressing retains fail-closed mutation intent for unsafe origins, targets, and fetch metadata.

**Independent Test**: Matching origins for supported targets pass; missing/malformed/opaque/cross-scheme/cross-host/cross-port origins, arbitrary DNS targets, forwarded-host attempts, forwarded-protocol scheme selection, and non-same-origin fetch metadata fail before service invocation.

### Tests for User Story 3

- [x] T017 [P] [US3] Expand the rejection matrix for missing/malformed `Host`, unsafe origins, arbitrary DNS targets, and forwarded-header cases in `tests/integration/api/security-boundaries.test.ts`
- [x] T018 [P] [US3] Strengthen one representative route rejection to prove its mutation service is not called in `tests/integration/api/user-domain-routes.test.ts`

### Implementation for User Story 3

- [x] T019 [US3] Restrict fixed-local-HTTP/`Host` mutation targets to `localhost` or IP literals, reject invalid authority/origin/fetch metadata with the bounded existing error, and ignore forwarded host/protocol inputs in `src/lib/security/requests.ts`
- [x] T020 [US3] Run `npm run test:contract` and record the accepted/rejected requirement evidence in `specs/004-local-network-runtime/verification.md`
- [x] T021 [P] [US3] Reconcile the request-flow, CSRF, LAN residual-risk, and future-hosting descriptions in `docs/architecture.md`, `docs/security.md`, and `docs/future-hosting.md`

**Checkpoint**: All user stories work without a fixed origin while unsafe mutation intent remains rejected.

---

## Phase 6: Documentation, Verification, and Reconciliation

**Purpose**: Reconcile current guidance, execute each applicable gate once, and close requirement-to-evidence traceability.

- [x] T022 [P] Update port 3000, loopback/localhost, custom-port, warned LAN, and no-origin-configuration guidance in `README.md`, `docs/desktop-workspace.md`, `docs/regression-test.md`, `docs/testing.md`, and the runtime command section of `AGENTS.md`
- [x] T023 Review current authoritative files for stale active `3100` or `RAZ_APP_ORIGIN` guidance while preserving `specs/003-fix-local-runtime/**` and other historical evidence, and record the scoped result in `specs/004-local-network-runtime/verification.md`
- [x] T024 Run the non-duplicative `npm run verify` gate and record its single formatting/lint/typecheck/deterministic-test/build result in `specs/004-local-network-runtime/verification.md`
- [x] T025 Run the distinct `npm run test:runtime` development browser/CSP gate and record console, network, and server-log results in `specs/004-local-network-runtime/verification.md`
- [x] T026 Run `npm audit --audit-level=high` for the security review and record applicable findings without changing dependencies in `specs/004-local-network-runtime/verification.md`
- [x] T027 Attempt the default `npm run dev` and post-build `npm run start` port-3000 smokes only if the port is free; otherwise leave its owner untouched and document the static/default plus isolated-override evidence in `specs/004-local-network-runtime/verification.md`
- [x] T028 Reconcile the final-review forwarded-protocol finding through an actual Next-route fail-first regression and fixed-local-HTTP remediation, rerun analysis and affected gates, then reconcile all task/checklist boxes, set final spec status, map FR-001–FR-011 and QR-001–QR-006 to evidence, and review `git diff --check` plus the scoped final diff in `specs/004-local-network-runtime/tasks.md`, `specs/004-local-network-runtime/checklists/*.md`, `specs/004-local-network-runtime/spec.md`, and `specs/004-local-network-runtime/verification.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1**: Starts immediately; makes no product mutation.
- **Phase 2**: Depends on T001 and blocks all user stories.
- **US1 (Phase 3)**: Depends on T002–T008.
- **US2 (Phase 4)**: Depends on T002–T008; T013/T015 share files with US1 and should follow T009/T010 in a single worktree.
- **US3 (Phase 5)**: Depends on T002–T008 and can otherwise proceed in parallel with US1/US2.
- **Phase 6**: Depends on all selected user stories.

### User Story Dependencies

- **User Story 1**: No dependency on another story after the foundation; delivers the MVP default-port/no-fixed-origin loopback path.
- **User Story 2**: No behavioral dependency on US1, but its package/test edits are sequenced after US1 to avoid same-file conflicts.
- **User Story 3**: No behavioral dependency on US1 or US2 after the foundation; hardens the shared guard and supplies negative security evidence.

### Within Each User Story

- Write or update the smallest deterministic regression before its implementation change.
- Apply shared configuration/guard changes before mechanical handler and route cleanup.
- Run focused tests before direct smokes.
- Do not stop or reconfigure unrelated processes to make an acceptance check pass.
- Preserve all historical feature artifacts and unrelated dirty-worktree content.

### Parallel Opportunities

- T002 and T003 can run in parallel.
- After T004–T005, T006 and T007 can run in parallel.
- After the foundation, T012 (US2), T017/T018/T021 (US3), and US1 package/test work can run in parallel where files do not overlap.
- T021 and T022 can run in parallel because they own distinct documentation files.

---

## Parallel Example: Foundation and Security

```text
Task T002: Remove fixed-origin configuration expectations in tests/unit/lib/config.test.ts
Task T003: Add accepted request-target origin cases in tests/integration/api/security-boundaries.test.ts

After T004-T005:
Task T006: Remove origin dependency fields from handler modules
Task T007: Remove origin wiring from route entry points

After Phase 2:
Task T012: Cover current-interface development origins in tests/unit/security/runtime-headers.test.ts
Task T017: Add the unsafe-origin matrix in tests/integration/api/security-boundaries.test.ts
Task T021: Reconcile security/architecture/future-hosting documentation
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Record the baseline without altering unrelated state.
2. Complete the shared request/configuration foundation.
3. Change normal startup to loopback port 3000 and remove fixed-origin setup.
4. Validate loopback, `localhost`, custom-port mutation, and the occupied-port limitation independently.

### Incremental Delivery

1. **Foundation**: One request-derived origin authority and no obsolete origin configuration.
2. **US1**: Conventional port 3000 for normal loopback runtime.
3. **US2**: Explicit warned LAN mode with exact current-interface development origins.
4. **US3**: Complete negative security matrix and bounded local target hosts.
5. **Closeout**: Current docs, broad source/build gate, one runtime browser flow, audit, direct smokes, and reconciled evidence.

## Requirement-to-Task Traceability

| Requirements          | Owning tasks                                     |
| --------------------- | ------------------------------------------------ |
| FR-001–FR-003, FR-009 | T009–T011, T022, T024–T027                       |
| FR-004–FR-005, FR-011 | T012–T016, T022, T025, T027                      |
| FR-006–FR-008         | T002–T008, T017–T020                             |
| FR-010                | T021–T023                                        |
| QR-001–QR-002         | T002–T003, T009, T012–T013, T017–T020, T024–T025 |
| QR-003–QR-006         | T014, T017–T023, T025–T026                       |

## Notes

- No migration, database, provider-live, visual-baseline, performance, accessibility, mobile, or dependency-update task is applicable.
- `npm run verify` already includes formatting, lint, strict type checking, deterministic Vitest projects, and a production build; do not rerun those constituents on the unchanged tree.
- Port 3000 is currently owned by another local Node process. This feature does not authorize terminating it.
- No commit, push, deployment, or publication is requested.
