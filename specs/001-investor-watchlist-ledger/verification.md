# Verification: Investor Watchlist and Portfolio Ledger

**Status**: PASS  
**Feature branch**: `001-investor-watchlist-ledger`  
**Evidence date**: 2026-07-13 (Asia/Singapore)  
**Scope**: local single-user application; no deployment or external state creation

## Outcome

The feature described by `docs/initial_prompt.md` is implemented and verified. The result is a
local-first Next.js application with a canonical Watchlist, provider-backed asset research,
exact-decimal event ledger, safe CSV initialization, sourced FX conversion, rationale and target
records, portable backup/restore, read-only AI context, responsive accessibility, and a narrowly
cached PWA shell. It does not connect to a broker, place trades, provide financial advice, or
claim that Yahoo data is complete or real-time.

## Requirement reconciliation

| Requirement group                                                                    | Passing evidence                                                                                                                                       |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-001–FR-006: local scope, primary navigation, disclaimers, themes, explicit states | App shell/component suites, production E2E, and MCP desktop/mobile inspection                                                                          |
| FR-007–FR-020: canonical assets, Watchlist, provider/cache/freshness behavior        | Symbol/provider/cache unit and integration suites; Watchlist and asset-detail E2E; live AAPL smoke                                                     |
| FR-021–FR-027: chart, indicators, fundamentals, targets, dividends, earnings, news   | Indicator/chart/detail suites; asset-detail E2E; MCP chart keyboard, dividend, provenance, and news inspection                                         |
| FR-028–FR-040: event ledger, exact accounting, projection, manual position creation  | Accounting unit/property tests, repository/API integration tests, ledger E2E, and MCP absent-asset first-position flow                                 |
| FR-041–FR-056: exact CSV parsing, provenance, safe/reset modes, atomicity            | Import unit/integration/contract suites, exact 14-row sample and 1,000-row scale cases, bulk-import E2E                                                |
| FR-057–FR-059: native totals and sourced FX conversion                               | Currency/portfolio suites and multi-currency E2E                                                                                                       |
| FR-060–FR-062: safe rationale, theses, and personal targets                          | Markdown/planning suites and rationale-target E2E                                                                                                      |
| FR-063–FR-067: backup/restore and read-only AI context                               | Backup/AI schema and integration suites, backup E2E, CLI/API smoke                                                                                     |
| FR-068–FR-071: installable PWA, offline boundary, loopback/LAN, portability          | PWA E2E, server binding smokes, security review, and hosting documentation                                                                             |
| QR-001–QR-014                                                                        | Exact decimal/hostile input suites, deterministic fixtures, 390×844 and cross-browser tests, setup smoke, source gates, and synchronized documentation |
| SC-001–SC-017                                                                        | All deterministic acceptance, performance, security, setup, browser, and release gates recorded below passed                                           |

Both generated requirements checklists in `checklists/` are complete. The post-task Spec Kit
analysis reported no CRITICAL or HIGH consistency finding before implementation; later requirement
audits closed the remaining UI provenance, dividend, CSV audit, ledger audit, first-position,
keyboard, focus, and polling gaps before this final run.

## Automated command evidence

| Gate                                                              | Result                                                                                                                                 |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                                                          | PASS on Node `v26.4.0`, npm `11.17.0`; 727 packages installed in 44.51 seconds; no high/critical advisory                              |
| `npm run db:migrate` / `npm run db:check` / `npm run db:generate` | PASS; migrations applied and checked; schema generation reported no change                                                             |
| `npm run test:unit`                                               | PASS: 43 files, 325 tests                                                                                                              |
| `npm run test:integration`                                        | PASS: 22 files, 71 tests                                                                                                               |
| `npm run test:contract`                                           | PASS: 5 files, 24 tests                                                                                                                |
| `npm run test:coverage`                                           | PASS: 70 files passed, 1 fixture-only project skipped; 420 tests passed, 1 skipped                                                     |
| Coverage thresholds                                               | PASS: 84.76% statements, 76.55% branches, 86.26% functions, 86.18% lines; accounting 99.2% statements; import domain 96.58% statements |
| `npm run verify`                                                  | PASS: Prettier, ESLint, strict TypeScript, 420-test aggregate, and optimized Next.js build                                             |
| `npm run test:e2e`                                                | PASS: 13 selected production scenarios; 47 intentional project/test skips; Chromium, Firefox, WebKit, and 390×844 mobile coverage      |
| `npm run test:pwa`                                                | PASS: 4/4 production Chromium scenarios for cache allowlist, installability, offline isolation, and explicit updates                   |
| `npm run test:provider:live`                                      | PASS: 1/1 bounded AAPL normalization observation; no raw provider payload retained                                                     |
| `npm audit --omit=dev --audit-level=high`                         | PASS at threshold: 0 high/critical, 2 moderate                                                                                         |
| `npm audit --audit-level=high`                                    | PASS at threshold: 0 high/critical, 6 moderate                                                                                         |

The two moderate advisory families are dispositioned in `docs/security.md`: nested PostCSS is not
used to stringify user-controlled CSS, and the older esbuild is reachable only through the
development-only Drizzle Kit loader. npm proposes incompatible forced downgrades for both; neither
is an unresolved high/critical finding.

## Setup, performance, and production packaging

- Playwright installed Chromium, Firefox, and WebKit successfully.
- Disposable loopback development and production servers became healthy and listened only on
  `127.0.0.1`; the opt-in LAN commands listened on `0.0.0.0` and displayed the required warning.
- Drizzle Studio reached TCP readiness, and the read-only AI context CLI emitted schema `1.0` from
  an empty migrated store. The clean developer path completed well under the 15-minute target.
- The 1,000-row preview/confirm and rollback cases met their 5/10-second limits; mutation, cached
  read, 5,000-event ledger, and 20,000-bar chart scale checks also passed on the documented
  reference machine.
- Production output-file tracing contains the committed Drizzle migration files, with no broad
  workspace trace. All 26 API route traces remained bounded (maximum observed 124 files).

## Browser and visual evidence

The repository-owned E2E suite ran against an optimized production server. A separate Playwright
MCP walkthrough then used a clean, migrated fixture-backed SQLite store without mocked browser
routes. It verified:

- an empty Watchlist/Portfolio, AAPL search/add, visible source/session/timestamps/freshness, asset
  research, individual/annual dividends, analyst fallback text, safe news, and TradingView
  attribution;
- chart focus plus `Home` keyboard navigation with an observable point readout;
- creation of the first ES3 position while ES3 was absent from the Watchlist, exact snapshot
  values, and automatic idempotent Watchlist membership after save;
- a 390×844 view with no horizontal overflow and no visible button below 44×44 CSS pixels; and
- zero browser console errors/warnings and only successful API responses during the final walk.

The initial MCP navigation exposed a missing favicon declaration. The existing generated icon was
added to Next metadata, the production build was restarted, and the complete walkthrough then ran
with a clean console.

## Security, privacy, and residual risk

SC-016 passed with no unresolved high or critical issue. Hostile JSON/CSV/Markdown/URL/provider/
backup cases, same-origin mutation checks, strict schemas, exact-decimal invariants, transactional
rollback, response redaction, PWA private-cache exclusion, dependency inventory, and license review
all have passing evidence. Generated databases, recovery copies, exports, test output, coverage,
and MCP artifacts are ignored; the final tracked/untracked source review found no database, secret,
raw provider response, browser trace, or private portfolio artifact.

Residual risks are intentional and documented:

- Yahoo Finance is an unofficial, availability-dependent source whose terms and normalization must
  be revalidated over time.
- The local app has no application login or encryption at rest; operating-system account, disk,
  and backup controls remain the user's responsibility.
- Opt-in LAN mode is unauthenticated plain HTTP and is suitable only for a trusted private network.
- Public/multi-user hosting requires authentication, tenant isolation/RLS, HTTPS, distributed
  controls, managed backup, and a renewed data-license/security review.

## Artifact and task reconciliation

All 207 dependency-ordered tasks are complete. A few task descriptions named fine-grained files
that were safely co-located during implementation (for example ledger edit/delete/reset behavior
inside the ledger form/history modules and hostile security assertions across focused test files).
The specified behavior, contracts, tests, and documentation are present even where the physical
file boundary differs from the planning suggestion.

No commit, push, deployment, paid resource, credential change, or external issue was created.
