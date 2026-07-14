# Verification: Reliable Local Runtime Defaults

**Feature**: `003-fix-local-runtime`  
**Evidence date**: 2026-07-14  
**Status**: COMPLETE — implementation, verification, and Spec Kit closeout gates pass

## Baseline failure evidence

| Check                            | Reproduced result                                                                                                                   |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Active unqualified runtime       | Node.js 26.4.0 from the system PATH                                                                                                 |
| Pinned runtime                   | Node.js 24.18.0 from `.nvmrc`                                                                                                       |
| Native SQLite under Node 26      | FAIL before database use: installed ABI 137 versus required ABI 147 (`ERR_DLOPEN_FAILED`)                                           |
| Native SQLite under Node 24.18.0 | PASS: in-memory SQLite 3.53.2 opened and queried                                                                                    |
| Plain Node 24 development routes | HTTP 200 for Watchlist, Portfolio, import, health, preferences, and local data APIs                                                 |
| Development browser/server log   | FAIL: repeated `eval() is not supported` policy error because React development requires the development-only evaluation capability |
| Production browser matrix        | Historical feature 002 evidence PASS; production does not require evaluation                                                        |
| Existing command defaults        | `dev`/`start` use Next.js implicit port 3000; accepted-origin default is `http://127.0.0.1:3000`                                    |

The baseline investigation used isolated databases and stopped every temporary process. A different
checkout continues to own IPv6 `::`:3000 and was not modified; this repository's normal host is the
exact IPv4 address.

## Data invariant

| Artifact                                       | SHA-256                                                            | Result                                           |
| ---------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------ |
| `tests/fixtures/imports/initial-positions.csv` | `03b85d4f46dcb41c9fe0da8b525a1c5d3db78f12ef48158beb0df870a14cad58` | Baseline matches historical features 001 and 002 |

## Repository hygiene baseline

- `.env.local`, `.data/`, SQLite files, logs, coverage, Playwright reports, and test results remain
  ignored.
- Runtime source, scripts, documentation, tests, and feature artifacts remain unignored.
- No ignore-file change is required for this feature.

## Release evidence

### Port and origin contract

| Check                                         | Command/evidence                                                                                                                                | Result                                                                                                                                                                                |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Focused configuration, command, and CSP tests | `npm run test:unit -- --run tests/unit/lib/config.test.ts tests/unit/scripts/local-runtime.test.ts tests/unit/security/runtime-headers.test.ts` | PASS: 3 files, 11 tests                                                                                                                                                               |
| Default development start                     | `npm run dev` with an isolated migrated database                                                                                                | PASS: HTTP 200 and exact listener `127.0.0.1:3100`                                                                                                                                    |
| Default production start                      | `npm run start` after the verified production build, with an isolated migrated database                                                         | PASS: HTTP 200 at `127.0.0.1:3100`, exact IPv4 loopback listener, and production CSP without `'unsafe-eval'`                                                                          |
| Default-origin mutation boundary              | GET/PATCH `/api/v1/preferences` on the default production address                                                                               | PASS: exact origin `http://127.0.0.1:3100` returned 200; mismatched origin returned 403                                                                                               |
| Intentional custom development start          | `npm run dev -- --port 3200` with `RAZ_APP_ORIGIN=http://127.0.0.1:3200` and an isolated migrated database                                      | PASS: HTTP 200 at `127.0.0.1:3200`; port 3100 remained closed, proving the trailing CLI option wins without fallback                                                                  |
| Occupied explicit custom port                 | `npm run start -- --port 3200` while exact loopback port 3200 was intentionally occupied                                                        | PASS: exited 1 for the requested port; port 3100 remained closed and no fallback occurred                                                                                             |
| Ignored local origin                          | `.env.local` ignore check and origin-only inspection                                                                                            | PASS: remains untracked and already matches `http://127.0.0.1:3100`                                                                                                                   |
| Development browser/runtime policy            | `npm run test:runtime`                                                                                                                          | PASS: 1 Chromium test; workspace loaded, development CSP included `'unsafe-eval'`, console/page/request monitors remained clean, and captured server output contained no policy error |
| Production browser/runtime policy             | `npm run test:e2e -- tests/e2e/runtime-security.spec.ts --project=desktop-chromium`                                                             | PASS: production build plus 1 Chromium test; production CSP excluded `'unsafe-eval'` and browser monitors remained clean                                                              |
| CSP/header delta                              | `tests/unit/security/runtime-headers.test.ts` in the focused unit run above                                                                     | PASS: removing only the development evaluation token makes the complete development header rules equal production                                                                     |

### Runtime preflight and migration diagnostics

| Check                         | Command/evidence                                                                                           | Result                                                                                                                 |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Focused diagnostic tests      | `npm run test:unit -- --run tests/unit/scripts/require-runtime.test.ts tests/unit/scripts/migrate.test.ts` | PASS: 2 files, 11 tests                                                                                                |
| Supported preflight/migration | `npm run db:migrate` under Node 24.18.0 with an isolated temporary database                                | PASS: preflight was silent, migration succeeded, and the database file was created                                     |
| Unsupported development start | `npm run dev` under Node 26.4.0                                                                            | Expected rejection before Next.js: one bounded message names Node 24.18.0, `npm ci`, and retry; no stack or local path |
| Unsupported migration         | `npm run db:migrate` under Node 26.4.0                                                                     | Expected rejection before the native database import with the same bounded recovery message                            |
| Unsupported installation      | `npm install --dry-run --ignore-scripts --no-audit` under Node 26.4.0                                      | Expected `EBADENGINE`; required/actual versions shown, no log path written                                             |

### Supported clean start

The documented PowerShell sequence was exercised under Node 24.18.0 after a clean `npm ci`.
Using an isolated temporary database, `npm run db:migrate` succeeded and `npm run dev` returned
HTTP 200 from `/api/v1/health` on the exact listener `127.0.0.1:3100`. The captured startup output
contained no native ABI failure and no development CSP evaluation error.

### Source, database, and build gates

| Gate                                           | Result                                                                                                                            |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                                       | PASS: 726 packages installed from the lockfile under Node 24.18.0                                                                 |
| `npm run format:check`                         | PASS                                                                                                                              |
| `npm run lint`                                 | PASS: zero warnings                                                                                                               |
| `npm run typecheck`                            | PASS                                                                                                                              |
| `npm run test:unit`                            | PASS: 65 files, 524 tests                                                                                                         |
| `npm run test:integration`                     | PASS: 22 files, 72 tests                                                                                                          |
| `npm run test:contract`                        | PASS: 5 files, 24 tests                                                                                                           |
| `npm run test:coverage`                        | PASS: 92 files passed, 1 skipped; 620 tests passed, 1 skipped; 83.30% statements, 75.67% branches, 84.90% functions, 85.07% lines |
| `npm run db:check`                             | PASS                                                                                                                              |
| `npm run db:migrate` with an isolated database | PASS                                                                                                                              |
| `npm run build`                                | PASS: production compilation, type checking, page-data collection, and 16/16 static pages                                         |

### Final browser regression

| Gate                              | Result                                                                                                                                                                                                                           |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:runtime`            | PASS: 1/1 development Chromium runtime/security test                                                                                                                                                                             |
| Default and custom startup probes | PASS: default `127.0.0.1:3100`; explicit `127.0.0.1:3200`; no fallback listener                                                                                                                                                  |
| `npm run test:e2e`                | PASS: production build plus 91 passed and 6 intentionally skipped across the five configured desktop projects; runtime CSP, desktop flows, accessibility, layout, visual, performance, and cross-browser coverage remained green |

### Aggregate verification and dependency audits

| Gate                                      | Result                                                                                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verify`                          | PASS: formatting, zero-warning lint, TypeScript, 92 passed/1 skipped test files with 620 passed/1 skipped tests, and production build |
| `npm audit --omit=dev --audit-level=high` | PASS at the required threshold; 0 high/critical advisories                                                                            |
| `npm audit --audit-level=high`            | PASS at the required threshold; 0 high/critical advisories                                                                            |

The production audit reports two moderate occurrences of the PostCSS stringifier advisory through
Next.js. This application does not stringify user-supplied CSS, and npm offers only a breaking
forced downgrade rather than a compatible pinned fix. The all-dependency audit additionally reports
four moderate occurrences of the esbuild development-server advisory through Drizzle Kit's legacy
loader chain; that server is developer-only and the application commands remain loopback-bound.
No forced or breaking dependency rewrite was applied in this runtime-default feature.

### Requirement and success-criterion reconciliation

| Requirement group | Passing evidence                                                                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001–FR-003     | Exact package command tests; real default development and production loopback probes; retained LAN warnings and port 3100 defaults                                           |
| FR-004–FR-005     | Configuration/default-origin tests; matching 3100 mutation accepted; mismatched origin rejected; custom 3200 start succeeded; occupied explicit 3200 failed without fallback |
| FR-006–FR-008     | Per-mode CSP unit comparison; development runtime browser and captured server-log scan; production browser assertion                                                         |
| FR-009–FR-011     | Exact runtime/package guard tests; real Node 26 early failures; supported Node 24 migration; bounded native/generic migration mappings                                       |
| FR-012            | `.env.local` remains ignored and its origin is aligned to `http://127.0.0.1:3100` without disclosing other values                                                            |
| QR-001–QR-005     | Schema check, full deterministic tests, provider degradation, accessibility/layout/theme/visual/cross-browser E2E, and unchanged fixture hash                                |
| QR-006            | Complete source, database, build, development-browser/server-log, production-browser, aggregate, and audit gates above                                                       |
| SC-001            | All tested no-override development and production starts served only the exact IPv4 loopback port 3100                                                                       |
| SC-002            | Default 3100 same-origin mutation returned 200; mismatched origin returned 403                                                                                               |
| SC-003            | Development browser/server logs had zero policy errors; production had zero evaluation allowance; other headers were identical                                               |
| SC-004            | Unsupported install/start/migration paths stopped safely; supported migration/start paths continued successfully                                                             |
| SC-005            | Every named quality gate passed and the fixture SHA-256 remained unchanged                                                                                                   |

### Closeout and final analysis

- Tasks reconcile at 23/23 complete; requirements checklists reconcile at 35/35 complete.
- The fixture SHA-256 remains
  `03b85d4f46dcb41c9fe0da8b525a1c5d3db78f12ef48158beb0df870a14cad58`.
- `.env.local`, `.data/`, SQLite files, logs, `.next/`, coverage, Playwright output, and TypeScript
  caches remain ignored. No listener remains on port 3100 or 3200.
- Active source and operator documentation contain no stale port-3000 or broad Node-version default;
  remaining occurrences are historical baseline evidence or deliberate test inputs.
- The repository's broad pre-existing dirty/untracked state was preserved, so feature attribution is
  documented by this artifact rather than by discarding or rewriting user-authored work. No commit
  was created.
- The first read-only closeout analysis found one private-path record, missing production/origin
  evidence, missing deterministic server-log inspection, and implicit CSP mode input. All four were
  remediated, their affected checks were rerun, and the final read-only analysis reports no
  CRITICAL, HIGH, or MEDIUM consistency finding.
