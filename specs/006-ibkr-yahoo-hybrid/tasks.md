# Tasks: IBKR and Yahoo Hybrid Market Data

**Feature:** `006-ibkr-yahoo-hybrid`  
**Status:** In implementation

## Phase 1 — Governance and feature artifacts

- [x] T001 Read `AGENTS.md`, the constitution, provider architecture, configuration, cache, schema, and nearby tests.
- [x] T002 Select `specs/006-ibkr-yahoo-hybrid` as the active feature.
- [x] T003 Write the feature specification and generated requirements checklist.
- [x] T004 Record primary-vendor research and the capability-routing decision.
- [x] T005 Write the implementation plan and data model.
- [ ] T006 Amend the constitution to permit optional read-only broker data while retaining local-first startup and the absolute prohibition on order/trading operations.
- [ ] T007 Reconcile the live `AGENTS.md` product boundary and active feature-plan link with the constitution amendment.

## Phase 2 — Configuration and gateway diagnostics foundation

- [ ] T008 Add failing configuration tests for `hybrid` and `ibkr` modes, loopback-only HTTPS gateway URLs, scoped TLS mode, and secret-free diagnostics.
- [ ] T009 Extend runtime configuration while retaining Yahoo as the default and keeping fixture mode guarded.
- [ ] T010 Add failing gateway endpoint-allowlist tests proving non-loopback, redirect, account, and trading paths are rejected.
- [ ] T011 Implement the server-only typed Client Portal Gateway client for authentication status and bounded keepalive only.
- [ ] T012 Add deterministic gateway status fixtures for unreachable, login required, authenticated, competing session, rate limited, and maintenance/reset states.
- [ ] T013 Implement a redacted IBKR diagnostics service and GET-only local API route.
- [ ] T014 Add API contract tests proving diagnostics contain no credentials, cookies, sessions, account IDs, local paths, or raw upstream bodies.

## Phase 3 — Provider types, bindings, and routing

- [ ] T015 Add failing domain/config tests for `IBKR` provider identity and explicit capability policy.
- [ ] T016 Add `IBKR` to provider-neutral types and update only affected contracts and schemas.
- [ ] T017 Add a reviewed additive migration for `asset_provider_bindings` with constraints and legacy binding seeding.
- [ ] T018 Add migration compatibility tests from a pre-feature database and repeatability tests.
- [ ] T019 Implement the provider-binding repository and deterministic identity rules.
- [ ] T020 Add provider registry and capability-selection policy tests.
- [ ] T021 Implement provider registry/routing while proving Yahoo-only mode is behaviorally unchanged.

## Phase 4 — IBKR contract identity, quotes, and FX

- [ ] T022 Add bounded recorded contract-search fixtures for AAPL, an SGX ETF, USD/SGD, ambiguity, and unsupported contracts.
- [ ] T023 Add normalizer tests for formatted decimals, missing fields, delayed/frozen availability, timestamps, and malformed values.
- [ ] T024 Implement typed contract search/details and unique contract resolution.
- [ ] T025 Implement explicit provider-binding confirmation without guessing or rewriting existing Yahoo identity.
- [ ] T026 Add snapshot preflight/read tests and pacing assertions.
- [ ] T027 Implement IBKR quote normalization and provider adapter support.
- [ ] T028 Implement IBKR FX contract resolution and normalized direct rates.
- [ ] T029 Add hybrid routing tests for IBKR success, entitlement fallback, gateway fallback, dual failure, and stale provenance.
- [ ] T030 Expose stable fallback metadata through application/API DTOs without cache-provider relabelling.

## Phase 5 — Historical charts and desktop diagnostics

- [ ] T031 Add recorded historical-bar fixtures and tests for supported intervals/ranges, duplicate timestamps, malformed OHLC, and 1,000-point bounds.
- [ ] T032 Implement IBKR historical charts for ranges through one year with bounded concurrency.
- [ ] T033 Keep five-year and maximum charts on Yahoo and add policy regression evidence.
- [ ] T034 Add an IBKR connection section to desktop Settings with accessible operational states and a fixed local login action.
- [ ] T035 Update quote/chart/FX provenance presentation to show actual provider and safe fallback reason.
- [ ] T036 Add one Chromium desktop journey covering gateway unavailable, Yahoo fallback, authenticated IBKR fixture, stale, and unavailable states.

## Phase 6 — Optional live smoke and documentation

- [ ] T037 Add an explicit skipped-by-default paper-account live smoke command for AAPL, one SGX instrument, and USD/SGD.
- [ ] T038 Update `.env.example`, README, data-source, caching, architecture, security, and local setup documentation.
- [ ] T039 Document Client Portal Gateway/Java installation, local two-factor login, API acknowledgement, market-data subscriptions, and final smoke steps.
- [ ] T040 Confirm no credentials or environment secrets are committed or included in backups/AI exports.

## Phase 7 — Analysis, verification, and reconciliation

- [ ] T041 Run read-only Spec Kit analysis and remediate all CRITICAL/HIGH findings through the owning artifact or code phase.
- [ ] T042 Review the final diff for scope, provider provenance, security boundaries, migration compatibility, and unrelated changes.
- [ ] T043 Run `npm run db:check` once for the final migration state.
- [ ] T044 Run `npm run verify` once on Node.js `24.18.0`.
- [ ] T045 Run `npm run test:runtime` once.
- [ ] T046 Run `npm run test:e2e` once.
- [ ] T047 Run `npm audit --audit-level=high` once and document any unrelated pre-existing finding.
- [ ] T048 Reconcile the specification, checklists, task statuses, verification evidence, and authoritative documentation.
- [ ] T049 Update the draft pull request with tested scope, evidence, operational steps, and remaining live validation.

## Dependency order

- T006–T007 block production code because the current governance text forbids brokerage connectivity.
- T008–T014 establish the safe gateway boundary before any market-data endpoint is added.
- T015–T021 establish provider identity, migration, and routing before fallback or IBKR values can be persisted.
- T022–T030 deliver quote and FX value independently of charts and UI.
- T031–T036 add historical data and desktop acceptance only after quote/provider provenance is stable.
- T037–T040 remain operational/documentation work and do not enter normal deterministic tests.
- T041–T049 are final full-feature gates and reconciliation.
