# Regression Test Guide

This is the concise release and manual-risk checklist for RazTrader Desk. It is not the default
ritual for every change: use the smallest affected deterministic test and one relevant browser or
manual flow during development. Use the complete guide when preparing release evidence or when a
change spans several protected boundaries.

Completed feature records under `specs/001-*` through `specs/004-*` remain historical evidence.
Do not rewrite or present their old results as a current pass.

## Reference environment and isolation

Use the repository-pinned runtime and a disposable database:

```powershell
$env:Path = "$env:NVM_HOME\v24.18.0;$env:Path"
node --version

$env:RAZ_DATA_DIR = "./.data/regression"
$env:DATABASE_URL = "file:./.data/regression/raz-trader.sqlite"
$env:RAZ_MARKET_DATA_MODE = "fixture"
$env:RAZ_ENABLE_TEST_FIXTURES = "true"

npm run db:migrate
npm run dev
```

`node --version` must print `v24.18.0`. Use `npm ci` only for a fresh checkout or when the
installed dependency tree must be restored. Never point this guide at a real portfolio database.
Open <http://127.0.0.1:3000>; `localhost:3000` is supported when it resolves to the bound IPv4
listener. Stop immediately if the application shows real holdings.

For an intentional custom port, use `npm run dev -- --port 3200` without a separate origin
setting. For LAN diagnostics, use only the warning-bearing `npm run dev:lan`, confirm the warning
appears before startup, use a trusted private network, never port-forward it, and stop it after the
check. Restart the development server if an interface address changes.

## Retained automated release gates

Install Chromium once after `npm ci` or a Playwright version change:

```powershell
npm run test:e2e:install
```

Run each distinct gate once on an unchanged release candidate:

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run db:check
npm audit --audit-level=high
npm run test:runtime
npm run test:e2e
git diff --check
```

The runtime command owns the isolated development/Turbopack CSP and request-security flow. The
E2E command owns the one production build plus the isolated production Chromium journeys. Do not
also run `npm run verify` or `npm run build` on the unchanged candidate, because either would
duplicate that build. The database and dependency-security gates are required for this release
because the IBKR integration includes an additive migration and a local gateway security/privacy
boundary.

The automated portfolio must retain owners for accounting/ledger projection, native and converted
currency, import, backup/restore, migrations/schema/idempotency, provider normalization/cache
trust, request/input security, legacy-cache cleanup, and read-only AI-context privacy. The
production browser flow remains concise and covers watchlist/research, ledger, multi-currency,
import, restore, IBKR diagnostics, provider degradation, and runtime policy.

When test ownership changes, confirm the lean inventory:

```powershell
npx vitest list
npx playwright test --list --project=desktop-chromium
npx playwright test --list --project=runtime-chromium tests/e2e/runtime-security.spec.ts
```

The retained inventory is exactly 354 deterministic cases in 70 files, exactly 15 production
browser cases across nine files, and exactly two development-runtime cases. The 70-file count is
the measured no-growth baseline. Counts never authorize deleting the last protected-invariant
owner.

## Major workflow acceptance

Use synthetic data and record only the flows affected by the release:

- **Unified market frame**: on Watchlist research, Portfolio Overview, and a current position,
  keep both labelled Portfolio and Watchlist groups visible beside the detail canvas. Confirm one
  route-matching current row, a visibly separate keyboard focus state, contained group/detail
  scrolling, and no Back-to-list control.
- **Watchlist and research**: verify the empty/search entry; then verify that a non-empty bare
  Watchlist replaces once to its first valid manual-order member and immediately shows useful
  research. Select at least three members, refresh, sort, manage order, and add/remove without
  losing either navigator group. Open a valid non-member from search or a direct link, confirm
  that no row is falsely current and membership is unchanged, then use the explicit Add action.
- **Portfolio and ledger**: start on Overview, select two current positions, return to Overview,
  and retain both navigator groups throughout. Create a snapshot, buy, and valid sell; reject an
  oversell; preserve stable history; and keep compact rows, native quantity, basis, realized, and
  unrealized values consistent with the refreshed server projection.
- **Currency**: retain authoritative native subtotals, show the sourced FX pair/direction/time,
  distinguish direct and inverse conversion, and mark a missing conversion incomplete rather than
  zero.
- **Import**: preview the checked-in synthetic sample without mutation, confirm the exact original
  bytes once, verify safe re-import/reset behavior, and reject an invalid or drifted confirmation
  without partial writes.
- **Backup and restore**: export a strict versioned document, reject malformed/tampered/future
  input before replacement, require explicit confirmation, create a verified safety copy, and
  preserve the original dataset on failure.
- **Provider degradation**: keep the local server reachable while the provider is unavailable;
  retain eligible normalized SQLite data with source/observation/last-success/session/freshness,
  and leave missing quote or FX values unavailable/incomplete.
- **Route, history, and identity**: direct-open member research, non-member research, and a current
  position; reload; then use Back and Forward across both navigator groups. Switch assets rapidly
  while fixture responses are delayed and confirm that asset, chart, news, and position identity
  never disagree with the route. Confirm a missing asset falls back with a bounded announcement,
  a transient read error offers Retry, and a closed selected position returns to Overview only
  after settled Portfolio revalidation.
- **Dirty drafts**: from unsaved ledger, thesis, target, import-source, and settings editors,
  attempt a navigator link, browser Back, and an applicable programmatic asset-search destination.
  **Stay** must preserve the draft and restore editor focus; **Discard and leave** must clear the
  draft before navigation completes. Confirm no note, financial value, provider payload, token,
  or mutation authority appears in the URL or History state.
- **Desktop density and status**: at 1280x720 in light, dark, and system themes, keep both groups,
  selected identity/headline, and one substantive research, holdings, audit, or planning panel
  visible without document/frame horizontal overflow or clipped primary controls. At 1440x900 or
  wider, confirm extra room grows chart, facts, holdings, audit, and planning content before
  margins. Check long names/values and explicit unchanged, unavailable, incomplete, stale/cached,
  calculated, provider-sourced, and user-authored distinctions without relying only on color.
- **Runtime and request security**: check production and development CSP, no unexpected browser/
  network/server errors, matching local origins, rejected missing/malformed/cross-scheme/
  cross-host/cross-port origins, unsupported hosts, untrusted forwarded-protocol attempts, and no
  service/data change after rejection.
- **Legacy cleanup**: preserve unrelated workers, caches, and browser/private data while allowing
  only the exact same-origin root `/sw.js` registration and `raz-public-*` cache names to retire.

## Manual residual-risk checklist

The lean suite intentionally leaves these areas outside its automated guarantee. Complete the
applicable checks manually when the release can affect them, and record failures as real release
findings.

| Residual area             | Manual release check                                                                                                                                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visual and dense layout   | Inspect both groups plus detail at 1280x720 and 1440x900 or wider; check hierarchy, clipping, contained overflow, panels, tables, overlays, long content, and light/dark appearance |
| Firefox and WebKit        | Run changed journeys in each engine when CSS, focus, events, downloads, or browser APIs may differ                                                                                  |
| Multiple viewport sizes   | Inspect 1280x720, the below-minimum guard, and at least one representative wider desktop                                                                                            |
| Exhaustive accessibility  | Check keyboard order, focus/return, labels, landmarks, contrast, reduced motion, and non-color-only meaning                                                                         |
| Navigation history        | Exercise both-group and non-member deep links, reload, Back, Forward, rapid selection, fallback, and all protected draft transitions                                                |
| Performance               | Observe startup, navigation, large ledger/import work, request latency, and long tasks                                                                                              |
| Uncommon component states | Exercise rare loading, empty, stale, unavailable, overflow, error, retry, and destructive-confirmation paths                                                                        |

A passing Chromium flow does not prove pixel stability, every supported desktop size, Firefox or
WebKit behavior, exhaustive accessibility, history behavior, latency targets, or every component
state.

## Optional provider observation

The bounded live provider smokes remain separate from release completion:

```powershell
npm run test:provider:live
npm run test:provider:ibkr-live
```

Record a dated `PASS`, `FAIL`, or justified `SKIPPED`. Network denial, rate limiting, provider
outage, local IBKR gateway state, or upstream drift must not be hidden, but none should be folded
into deterministic fixture-backed results. Follow [the local IBKR setup](ibkr-local-setup.md)
before opting into its fail-closed smoke.

## Evidence record

Record the pinned Node version; each unique listed gate result; deterministic and browser
inventory counts; protected-owner review; applicable manual residual checks; optional provider
result; and a final status/private-artifact review. Do not commit `.env.local`, `.data/`, SQLite
sidecars, backups, exports, logs, coverage, browser reports, screenshots, traces, videos, or real
portfolio content.
