# Verification: Lean Tests and RazTrader Desk Rebrand

**Date**: 2026-07-14

**Status**: COMPLETE

## Setup and baseline

- Runtime: Node `v24.18.0`, matching `.nvmrc` and `package.json`.
- Feature branch: `005-simplify-tests-rebrand`.
- Worktree: intentionally dirty initial-import workspace; unrelated and user-authored files are preserved.
- GitHub handoff: authenticated as `raffertyuy`; private target `raffertyuy/RazTrader-Desk` exists with zero disk usage and no default branch; no local remote is configured.
- Publish scope: after feature reconciliation, stage the complete application and repository guidance while relying on `.gitignore` to exclude `.env.local`, `.data`, databases, backups, exports, logs, coverage, and browser reports/results.

### Test inventory before simplification

| Portfolio                                    |                                   Baseline |
| -------------------------------------------- | -----------------------------------------: |
| Deterministic Vitest projects                |      92 collected files, 642 passing cases |
| Playwright source specs                      |                                         16 |
| Configured Playwright project/test instances | 100 (98 production, 2 development runtime) |
| Browser projects                             |                                          6 |
| Visual PNG baselines                         |                                         14 |

### Protected invariant owners before deletion

| Protected group                                                              | Smallest retained automated owners                                                                                                     |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Accounting and decimal arithmetic                                            | `tests/unit/accounting/*.test.ts`, `tests/unit/domain/decimal.test.ts`                                                                 |
| Stable ledger projection, snapshots, and oversell rejection                  | `tests/unit/accounting/ledger-projector.test.ts`, `ledger-validation.test.ts`, `tests/integration/repositories/ledger.test.ts`         |
| Native-currency and sourced FX aggregation                                   | `tests/unit/currency/*.test.ts`, `tests/integration/market-data/converted-portfolio-service.test.ts`                                   |
| CSV parsing, preview integrity, signed confirmation, and import transactions | `tests/unit/imports/*.test.ts`, `tests/integration/imports/*.test.ts`, `tests/integration/api/import-routes.test.ts`                   |
| Backup/restore validation and atomic replacement                             | `tests/unit/backup/backup-schema.test.ts`, `tests/integration/backup/*.test.ts`, `tests/integration/api/backup-context-routes.test.ts` |
| Migrations and database constraints                                          | `tests/integration/db/migrations.test.ts`, `schema-constraints.test.ts`, `database-repository.test.ts`                                 |
| Provider normalization, fixed-host trust, and stale/offline provenance       | `tests/unit/market-data/*.test.ts`, `tests/integration/market-data/*.test.ts`                                                          |
| Mutation intent, bounded input, content type, URLs, and runtime headers      | `tests/integration/api/security-boundaries.test.ts`, `tests/unit/security/*.test.ts`, `tests/e2e/runtime-security.spec.ts`             |
| Read-only AI-context privacy and versioned shape                             | `tests/integration/ai/context-export.test.ts`, `sqlite-context-reader.test.ts`, `tests/integration/api/backup-context-routes.test.ts`  |

The planned deletions are presentation observers, redundant service/repository checks, exhaustive equivalence-table rows, multi-engine/layout/visual matrices, and script self-tests. None is the sole owner listed above.

### Brand and compatibility baseline

- Active display-name owners: browser metadata, desktop navigation, legacy-cleanup status copy, favicon title, runtime/migration messages, package metadata, README, current operator/developer docs, `AGENTS.md`, and the constitution.
- Stable compatibility identifiers to preserve byte-for-byte: `raz-trader.sqlite`, `raz-trader-watchlist-backup`, `raz-trader-watchlist-ai-context`, `raz-trader-theme`, the legacy-cleanup reload guard, process singletons, backup/safety-copy filename prefixes, and the exact old installed-app name used by legacy cleanup guidance.
- Completed feature artifacts under `specs/001-*` through `specs/004-*` remain historical evidence and are not mechanically rebranded.

### Immutable pre-edit manifests

Because the application is an initial import relative to the tiny template-only `HEAD`, ordinary
Git diffs cannot prove that untracked historical evidence or dependency versions stayed unchanged.
The following normalized SHA-256 baselines were captured before the relevant edits:

| Manifest                    | Normalization                                                                                                                                          |                     Entries | SHA-256                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------: | ------------------------------------------------------------------ |
| Historical feature evidence | Sorted `sha256  relative/path` rows for every file under `specs/001-*` through `specs/004-*`                                                           |                          44 | `8305a6653f4fc06043e98e62ddb457e46289099712f5196c6b1702de67d2c9fa` |
| Dependency versions         | Sorted direct dependency/devDependency names and versions plus every non-root `package-lock.json` package path and version; root package name excluded | 936 (41 direct, 895 locked) | `373119f14f3b28568cbd43d55337c02e5aaec651f6523f48cd0e3a0099bb68ac` |
| Compatibility contracts     | Sorted owner-file/literal tuples for the 13 production/legacy identifiers enumerated below                                                             |                          13 | `69406e3f96a997e5cc9b81e6c584673953f579fdd5e4696316293e7aa9152e11` |

Compatibility tuples cover the database filename in config/client, both portable schema IDs,
theme key, database/composition process symbols, backup and safety-copy prefixes, legacy cache
prefix, reload guard, exact `/sw.js` identity, and the exact old installed-app name in
`docs/desktop-workspace.md`. Final reconciliation must reproduce all three digests.

All normalized manifest rows are ordinal-sorted, joined with LF, UTF-8 encoded without a trailing
newline, and hashed with SHA-256 rendered as lowercase hexadecimal. The compatibility rows are:

```text
docs/desktop-workspace.md|Raz Trader Watchlist
src/app/api/v1/backups/handlers.ts|raz-trader-backup-
src/components/workspace/legacy-pwa-cleanup.ts|/sw.js
src/components/workspace/legacy-pwa-cleanup.ts|raz-public-
src/components/workspace/legacy-pwa-cleanup.ts|raz:legacy-pwa-cleanup-reload-v1
src/domain/backup/ai-context-schema.ts|raz-trader-watchlist-ai-context
src/domain/backup/backup-schema.ts|raz-trader-watchlist-backup
src/features/preferences/theme-provider.tsx|raz-trader-theme
src/infrastructure/composition-root.ts|raz-trader.composition-root
src/infrastructure/db/client.ts|raz-trader.database-clients
src/infrastructure/db/client.ts|raz-trader.sqlite
src/infrastructure/db/online-backup.ts|raz-trader-safety-
src/lib/config/env.ts|raz-trader.sqlite
```

## Lean portfolio evidence

- `npx vitest list --json`: PASS — 264 cases across 57 files, down 378 cases (58.9%)
  and 35 files (38.0%) from the 642/92 baseline.
- All 26 duplicated component files and 9 redundant/meta files named in T003–T004 are absent.
- The eight retained exhaustive matrices were reduced from 186 to 58 representative
  happy/boundary/hostile cases; the focused retained-matrix run passed 58/58.
- Numeric coverage thresholds are gone. `npm run test:coverage` remains an optional report, while
  explicit retained tests own the protected outcomes.
- `npx playwright test --list --project=desktop-chromium`: PASS — 13 production cases in 8
  source specs: watchlist 1, research 1, ledger 3, multi-currency 2, import 2, restore 1,
  provider outage 1, and runtime/request security 2.
- `npx playwright test --list --project=runtime-chromium tests/e2e/runtime-security.spec.ts`:
  PASS — 2 distinct development-runtime cases.
- A full Playwright list contains 15 configured instances across exactly 2 projects, down from
  100 instances/6 projects. All 14 PNG baselines, 8 low-value specs, stale accessibility/PWA
  support helpers, visual command, multi-engine projects, and multi-viewport projects are gone.
- Browser installation is Chromium-only. The runner accepts only `e2e` and `runtime` and now
  propagates child failures through its `finally` cleanup rather than abandoning isolated data.
- The final protected-owner map remains the table above. No deletion removed the last automated
  owner for accounting, ledger, currency, import, backup/restore, migration/schema, provider
  trust/provenance, or request security.

## Rebrand and compatibility evidence

- Browser metadata, workspace navigation, cleanup status copy, favicon title, runtime/migration
  messages, README, current docs/governance, and package metadata now use the exact active identity
  `RazTrader Desk`; package and lockfile root identity is `raztrader-desk`.
- The retained production watchlist journey asserts both the exact browser title and visible
  workspace brand against the built application.
- Active old-name scan has only intentional compatibility/history occurrences: the constitution
  amendment trace; the prior Raz Trader worker/cache namespace in architecture guidance; the old
  standalone window and exact installed-app name in cleanup guidance. Completed specs 001–004 are
  excluded historical evidence.
- Final historical SHA-256 manifest: PASS — 44 files, digest
  `8305a6653f4fc06043e98e62ddb457e46289099712f5196c6b1702de67d2c9fa` (exact baseline match).
- Final dependency-version manifest: PASS — 41 direct and 895 locked entries, digest
  `373119f14f3b28568cbd43d55337c02e5aaec651f6523f48cd0e3a0099bb68ac` (exact baseline match).
- Final compatibility-contract manifest: PASS — 13 tuples, digest
  `69406e3f96a997e5cc9b81e6c584673953f579fdd5e4696316293e7aa9152e11` (exact baseline match).
- The already completed feature 004 behavior remains intact: normal loopback startup defaults to
  port 3000, trusted-network commands retain their warning, `localhost`/loopback/current-interface
  development addresses need no fixed origin setting, and exact request-target intent remains
  protected by retained local-runtime, header, contract, and runtime-browser cases.

## Verification gates

- `npm run verify`: PASS on Node 24.18.0 — repository formatting, zero-warning lint, strict
  TypeScript, 57 deterministic files/264 tests passed plus the optional live-provider file/test
  skipped, and the Next.js 16.2.10 production build generated 16 pages successfully.
- The first aggregate attempt stopped at two test-only type errors introduced while trimming; a
  zero-argument mock signature and an intentionally invalid claim cast were corrected. The second
  attempt stopped at the resulting unused-parameter lint warning; the mock was made to consume its
  input. The final aggregate rerun passed. No production behavior was changed and no failure was
  hidden.
- `npm run test:runtime`: PASS — migrations completed and 2/2 development Chromium CSP/request-
  security cases passed with no unexpected server, browser, or network problem.
- `npm run test:e2e`: PASS — migrations and production build completed, then 13/13 retained
  production Chromium journeys passed in one worker. The watchlist journey confirmed the exact
  built browser title and visible `RazTrader Desk` workspace brand.
- `npm audit --audit-level=high`: PASS at the requested threshold — no high or critical finding.
  Six moderate transitive findings remain in development/build tooling (`esbuild` through
  `drizzle-kit`, and `postcss` through Next.js); npm's proposed forced remedies are breaking
  version changes, so this feature did not alter dependencies.

## Requirement reconciliation

- FR-001–FR-005 and QR-001–QR-003: SATISFIED — the 264/57 deterministic inventory and 13-case
  production Chromium portfolio meet both numeric limits; every named protected group retains an
  explicit owner; commands/config/support artifacts match the lean suite; removed automated
  breadth and manual residual risks are explicit in current guidance.
- FR-006–FR-009: SATISFIED — active display/package branding is exact, the built-app assertion
  passed, all three immutable manifests match, and historical/legacy compatibility exceptions are
  enumerated rather than mechanically renamed.
- QR-004: SATISFIED — the pinned Node/lockfile build passed and the normalized dependency-version
  manifest is byte-for-byte equivalent to its pre-edit baseline.
- SC-001–SC-006: SATISFIED — 264 cases/57 files, 13 production browser cases, complete owner map,
  all final gates green, active branding exact, and immutable compatibility/history evidence
  unchanged.
- Constitution review: PASS — accounting/data/provider/security invariants retain deterministic
  owners; runtime remains private/local-first; no brokerage, paid-service, cloud-authentication,
  schema, migration, or dependency behavior was added.
- Final Spec Kit consistency analysis: PASS — 13 requirements, 6 success criteria, and 21 tasks
  have complete traceability; both checklists are complete; no unresolved placeholder,
  contradiction, ambiguity, self-referential Git evidence, CRITICAL finding, or HIGH finding
  remains.
- Scoped final review: PASS — source/config/tests/current docs and feature artifacts have no
  publish-blocking defect. Ignore rules cover private/generated artifacts. The intended initial
  import contains no file over 5 MB, symlink, or likely-secret signature in the scoped pre-stage
  scan.
- Pre-stage feature `git diff --check`: PASS; only repository line-ending conversion notices were
  emitted. After staging the complete initial import, `git diff --cached --check` reports 28
  intentional Markdown hard-break lines in completed specs 001–003. The scoped staged check over
  every nonhistorical path passes. Those historical bytes remain unchanged so their immutable
  manifest stays truthful; this known formatting exception is not silently rewritten.

The feature is reconciled and handed to the separately authorized GitHub workflow. Commit hash,
remote creation, push, and remote verification are intentionally reported outside this feature's
own commit contents.
