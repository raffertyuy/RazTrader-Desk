# Verification: Desktop Investor Workspace Redesign

**Feature**: `002-desktop-workspace-redesign`  
**Evidence date**: 2026-07-14  
**Runtime**: Node.js 24.18.0 on Windows 11  
**Status**: COMPLETE — all implementation, verification, and Spec Kit closeout gates pass

## Historical baseline

The checked-in synthetic import fixture was inspected before implementation without modifying its
bytes:

| Artifact                                       | SHA-256                                                            | Result                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `tests/fixtures/imports/initial-positions.csv` | `03b85d4f46dcb41c9fe0da8b525a1c5d3db78f12ef48158beb0df870a14cad58` | Matches the historical acceptance hash in `docs/regression-test.md` |

The pre-change checkpoint had lint, typecheck, and 325 unit tests passing. Its format check reported
only then-unformatted active-feature planning artifacts, and the newly introduced desktop client
boundary test was intentionally red until the planned presentation roots existed. That historical
RED checkpoint is superseded by the complete green evidence below; historical feature `001`
evidence was not rewritten.

## Delivered surface reconciliation

| Route                  | Desktop adapter                                 |
| ---------------------- | ----------------------------------------------- |
| `/`                    | Redirects to `/watchlist`                       |
| `/watchlist`           | Dense Watchlist workspace                       |
| `/watchlist/[assetId]` | Routed asset research workspace                 |
| `/portfolio`           | Dense Portfolio workspace                       |
| `/portfolio/[assetId]` | Routed position, ledger, and planning workspace |
| `/portfolio/import`    | Dedicated desktop import workspace              |

The shared route-group layout mounts bounded legacy-worker cleanup before the persistent desktop
shell becomes interactive. The presentation is owned by `src/components/workspace/`,
`src/components/ui/`, and the feature directories for Watchlist, research, Portfolio, ledger,
planning, import, data management, preferences, and market-data presentation. The retired app
shell/provider/common directories and temporary legacy stylesheet are absent.

Playwright exposes only `desktop-chromium`, `desktop-min-chromium`,
`desktop-wide-chromium`, `desktop-firefox`, and `desktop-webkit`. The manifest, offline route and
document, service-worker source, PWA icons, mobile/PWA projects, and PWA commands are absent.
`public/` contains only `favicon.svg`; CSP sets `worker-src 'none'` and `manifest-src 'none'`.

## Source, database, and build gates

All commands ran from the repository root with Node.js 24.18.0:

| Command                    | Result                                                                           |
| -------------------------- | -------------------------------------------------------------------------------- |
| `npm run format:check`     | PASS: all matched files use Prettier formatting                                  |
| `npm run lint`             | PASS: ESLint completed with zero warnings                                        |
| `npm run typecheck`        | PASS: strict TypeScript no-emit check                                            |
| `npm run test:unit`        | PASS: 60 files, 504 tests                                                        |
| `npm run test:integration` | PASS: 22 files, 72 tests, including real SQLite supported-scale coverage         |
| `npm run test:contract`    | PASS: 5 files, 24 tests                                                          |
| `npm run test:coverage`    | PASS: 87 files passed, 1 optional live file skipped; 600 tests passed, 1 skipped |
| `npm run db:check`         | PASS: Drizzle schema and migration metadata valid                                |
| `npm run db:migrate`       | PASS: additive migrations applied successfully                                   |
| `npm run build`            | PASS: Next.js 16.2.10 production build and all static/dynamic routes             |

Coverage exceeded every configured threshold:

| Metric     | Covered / total | Result |
| ---------- | --------------: | -----: |
| Statements |   4,881 / 5,859 | 83.30% |
| Branches   |   3,425 / 4,526 | 75.67% |
| Functions  |   1,271 / 1,497 | 84.90% |
| Lines      |   4,587 / 5,392 | 85.07% |

The unit layer includes the desktop client-boundary, legacy cleanup, safe rendering, provenance,
component, accounting, import, currency, provider/cache, and PWA-retirement security suites. The
integration and contract layers cover the database, repositories, services, API contracts,
backup/restore, AI context, and supported-scale cached SQLite reads.

## Browser, accessibility, visual, and retirement gates

| Command/evidence                         | Result                                                                                                                                           |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run test:visual`                    | PASS: 14/14 light/dark reference views                                                                                                           |
| `npm run test:visual -- --repeat-each=3` | PASS: 42/42 stable comparisons                                                                                                                   |
| Visual inspection                        | PASS: Watchlist, research, Portfolio, position/ledger, ledger drawer, import preview, and restore confirmation in light and dark themes reviewed |
| `npm run test:e2e`                       | PASS: 90 passed, 6 intentional project-scope skips, 96 total                                                                                     |

The complete E2E matrix ran Chromium at 1280x720, 1440x900, 1920x1080, and dynamic 2560x1440 and
below-minimum boundaries, plus Firefox and WebKit desktop action/accessibility/history workflows.
The six skips are deliberate duplicate exclusions in the min/wide layout projects; no test failed.

Passing browser evidence includes:

- fixed-shell and compact-row geometry with no document overflow on every addressable route;
- deterministic Watchlist, research, Portfolio, position, ledger, planning, import, backup, and
  settings acceptance flows;
- complete light/dark keyboard action classes, focus return, dirty-navigation guards, system-theme
  response, reduced-motion semantics, essential-control contrast, and non-color status cues;
- fresh, stale-after-provider-error, unavailable, and incomplete-FX degradation without fabricated
  zeroes or loss of local workflows;
- exact service-worker/cache cleanup scoping, preservation of unrelated browser state, zero worker
  registration, CSP worker/manifest denial, and ordinary not-found responses for retired resources;
- direct links, reload, Back, and Forward behavior without duplicate mutations or private draft
  state in URLs/history/storage; and
- no unexpected browser console or network failure in the asserted production-loopback flows.

The final E2E run also re-executed all 14 visual comparisons after the table-overflow containment
fix, confirming that the fix preserved the reviewed pixels.

## Reference performance evidence

The passing `desktop-performance.spec.ts` run matched the exact planned profile: Windows 11 Home
x64 build 10.0.26200, Intel Core i7-14650HX (16 physical/24 logical cores), 31.6 GiB RAM, WD PC
SN5000S NVMe SSD, AC power with the Windows Performance plan, Node.js 24.18.0, Playwright 1.61.1,
Chromium revision 1228/version 149.0.7827.55, production loopback build, one worker, 1440x900 at
DPR 1, `en-US`, `Asia/Singapore`, and no CPU/network throttling, trace, screenshot, or video.

The browser run measured production UI routing/rendering against deterministic API fixtures. It
does not claim database or upstream-provider latency; real SQLite cached-read scale is covered by
`tests/integration/performance/supported-scale.test.ts`.

After one unmeasured warm-up traversal, the measured navigation samples were:

| Workspace | Five samples (ms)                          |    Maximum |      Budget |
| --------- | ------------------------------------------ | ---------: | ----------: |
| Watchlist | 123.480, 117.186, 92.511, 110.639, 120.911 | 123.480 ms | <= 1,000 ms |
| Portfolio | 115.469, 95.372, 107.286, 80.876, 122.503  | 122.503 ms | <= 1,000 ms |

Chromium supported both Event Timing and Long Tasks observers. All 20 fixed interaction sequences
were observed; nearest-rank input-to-next-paint p95 was 32 ms against the 100 ms budget. The
longest task was 0 ms, with zero measured long tasks, against the 200 ms ceiling.

The test attached the six profile/summary/raw-sample JSON documents to ignored Playwright output.
They were also exported once for exact inspection, summarized above, and removed from `specs/`;
raw browser results are not tracked or retained as feature artifacts.

## Aggregate, dependency, provider, and privacy gates

| Command                                              | Result                                                                                                                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run verify`                                     | PASS: format, lint, typecheck, 87 passing/1 skipped Vitest files, 600 passing/1 skipped tests, and production build                                                                  |
| `npm audit --omit=dev --audit-level=high`            | PASS at threshold: 0 high/critical; 2 moderate transitive PostCSS findings through Next.js                                                                                           |
| `npm audit --audit-level=high`                       | PASS at threshold: 0 high/critical; 6 moderate findings (PostCSS through Next.js and old esbuild through Drizzle Kit tooling)                                                        |
| `npm run test:provider:live`                         | PASS: 1 file, 1 bounded Yahoo observation; optional and not deterministic release evidence                                                                                           |
| Isolated `npm run ai:context -- --pretty` inspection | PASS: schema `raz-trader-watchlist-ai-context` v1.0, `readOnly: true`, informational/not-financial-advice disclaimer, empty local collections, and one truthful completeness warning |

The audit-suggested `--force` remediations were not applied because they propose breaking
downgrades (`next@9.3.3` and `drizzle-kit@0.18.1`). The advisories are moderate, transitive, and do
not defeat the high/critical release threshold. They remain a documented dependency risk for
upstream-compatible updates.

The AI inspection used a newly migrated disposable database outside the workspace, emitted no
private holdings, and removed the temporary database afterward. Provenance classifications and
the absence of mutation surfaces are additionally enforced by the passing AI context contract,
service, CLI, API, and integration tests.

## Requirement and success-criterion traceability

| Requirement group | Passing evidence                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-001–FR-008     | Shell, viewport, table, route, dirty-navigation, layout, and history unit/E2E tests                                                        |
| FR-009–FR-014     | Watchlist/research unit tests; `watchlist`, `asset-detail`, provider-outage, and visual E2E evidence                                       |
| FR-015–FR-021     | Portfolio/ledger/planning unit and integration tests; `portfolio-ledger`, `multi-currency-portfolio`, and `rationale-targets` E2E evidence |
| FR-022–FR-027     | Import/data-safety/settings/AI tests; `bulk-import`, `backup-restore`, preferences, and isolated AI inspection                             |
| FR-028–FR-035     | Accessibility, cross-browser, outage, legacy-retirement, security-boundary, CSP/404, and documentation evidence                            |
| QR-001–QR-002     | Four-size layout matrix, five desktop projects, and 14 reviewed visual baselines                                                           |
| QR-003            | Reference browser performance result plus real SQLite supported-scale integration suite                                                    |
| QR-004–QR-005     | Complete keyboard, focus, theme, contrast, reduced-motion, and non-color browser matrices                                                  |
| QR-006–QR-008     | Client-boundary, cleanup, provider-fixture, provider-outage, and optional-live separation tests                                            |
| QR-009–QR-010     | Complete source/browser/build/audit gates plus synchronized docs and Spec Kit artifacts                                                    |

| Success criterion | Passing evidence                                                          |
| ----------------- | ------------------------------------------------------------------------- |
| SC-001            | `desktop-layout.spec.ts` at the required desktop/boundary sizes           |
| SC-002            | Dense fixture plus Watchlist/Portfolio layout and visual tests            |
| SC-003            | `navigation-history.spec.ts` and routed-workspace tests                   |
| SC-004            | Watchlist, asset-detail, and desktop research component/browser tests     |
| SC-005            | Accounting regression and ledger/application suites                       |
| SC-006            | Accessibility and cross-browser light/dark matrices                       |
| SC-007            | Multi-currency Portfolio E2E and currency integration/unit suites         |
| SC-008            | Exact fixture hash, import integration, and `bulk-import.spec.ts`         |
| SC-009            | Backup/restore, preferences, rationale/targets, and AI-context suites     |
| SC-010            | Cleanup security/unit tests and legacy-retirement E2E                     |
| SC-011            | `provider-outage.spec.ts`                                                 |
| SC-012            | Exact reference performance result above                                  |
| SC-013            | All gates, audits, artifact review, and final read-only Spec Kit analysis |

All 35 functional requirements, 10 quality requirements, and 13 success criteria have task and
passing-test evidence: 58/58 covered requirements. Both requirements checklists are complete at
65/65 items.

## Final repository review

- The synthetic CSV hash still matches
  `03b85d4f46dcb41c9fe0da8b525a1c5d3db78f12ef48158beb0df870a14cad58`.
- The worktree remains intentionally dirty and largely untracked from the repository's initial
  state; no user-authored change was discarded or overwritten to simplify delivery.
- `git status --short` reports 39 top-level status entries. Review found no unignored source file
  hidden by ignore rules, no raw browser evidence under `specs/`, and no environment, SQLite,
  backup, export, log, coverage, or Playwright-result artifact among tracked candidates.
- Ignored `.data/`, `coverage/`, `playwright-report/`, and `test-results/` directories contain only
  local/generated outputs and remain outside version control.
- `public/` contains only `favicon.svg`; no manifest, worker, offline shell, PWA icon, mobile test,
  or PWA command remains.

## Final Spec Kit analysis

The required read-only analysis initialized the active feature through
`.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`, then
cross-checked `spec.md`, `plan.md`, `tasks.md`, and Constitution v2.0.0.

| Metric                              |                   Result |
| ----------------------------------- | -----------------------: |
| Unique requirements                 | 58 (35 FR, 10 QR, 13 SC) |
| Unique tasks                        |                       90 |
| Requirements with at least one task |             58/58 (100%) |
| Unmapped tasks                      |                        0 |
| Ambiguities/placeholders            |                        0 |
| Duplications                        |                        0 |
| Constitution alignment issues       |                        0 |
| CRITICAL findings                   |                        0 |
| HIGH findings                       |                        0 |

The two issues found during the preceding closeout audit were remediated before this final result:
raw Playwright JSON was removed from tracked feature artifacts after its summary was recorded, and
the plan now distinguishes deterministic browser API fixtures from real SQLite scale evidence.
Optional `speckit.git.commit` before/after-analyze hooks were not run because no commit was
authorized.

All 90/90 tasks and 65/65 checklist items are complete.

## Residual risks

1. The bounded one-release cleanup depends on browser Service Worker/Cache Storage APIs and may
   require the documented manual old-shortcut/site-data removal if an unusual browser blocks those
   APIs. It never broadens its scope to unrelated state.
2. Yahoo Finance remains an unofficial, optional server-only provider and may change or be
   unavailable. Stale/unavailable provenance and local workflows remain explicit and tested.
3. The six moderate transitive npm advisories await non-breaking upstream dependency updates; no
   high or critical advisory is present at the enforced threshold.
4. The product is intentionally desktop-only at >=1280x720 and intentionally provides only a
   desktop-required guard below that boundary.
