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
npm run verify
npm run test:runtime
npm run test:e2e
npm audit --audit-level=high
```

`verify` already performs formatting, linting, strict type checking, all deterministic Vitest
projects, and the production build. Do not duplicate those constituent commands around it. The
runtime command adds the isolated development CSP/request-security flow; the E2E command adds the
retained production Chromium journeys; the audit adds dependency evidence.

The automated portfolio must retain owners for accounting/ledger projection, native and converted
currency, import, backup/restore, migrations/schema/idempotency, provider normalization/cache
trust, request/input security, legacy-cache cleanup, and read-only AI-context privacy. The
production browser flow remains concise and covers watchlist/research, ledger, multi-currency,
import, restore, provider degradation, and runtime policy.

When test ownership changes, confirm the lean inventory:

```powershell
npx vitest list
npx playwright test --list --project=desktop-chromium
npx playwright test --list --project=runtime-chromium tests/e2e/runtime-security.spec.ts
```

The limits are no more than 300 deterministic cases in 60 files and no more than 14 production
browser cases. Counts never authorize deleting the last protected-invariant owner.

## Major workflow acceptance

Use synthetic data and record only the flows affected by the release:

- **Watchlist and research**: verify empty state, supported symbol search/selection, add/reorder/
  remove persistence, detail loading, chart text alternative, and honest unavailable fields.
- **Ledger and portfolio**: create a snapshot, buy, and valid sell; reject an oversell; preserve
  stable history; and keep native quantity, basis, realized, and unrealized values internally
  consistent.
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

| Residual area             | Manual release check                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Visual and dense layout   | Inspect hierarchy, alignment, clipping, tables, overlays, long content, and light/dark appearance            |
| Firefox and WebKit        | Run changed journeys in each engine when CSS, focus, events, downloads, or browser APIs may differ           |
| Multiple viewport sizes   | Inspect 1280x720, the below-minimum guard, and at least one representative wider desktop                     |
| Exhaustive accessibility  | Check keyboard order, focus/return, labels, landmarks, contrast, reduced motion, and non-color-only meaning  |
| Navigation history        | Exercise deep links, reload, Back, Forward, and dirty-editor transitions                                     |
| Performance               | Observe startup, navigation, large ledger/import work, request latency, and long tasks                       |
| Uncommon component states | Exercise rare loading, empty, stale, unavailable, overflow, error, retry, and destructive-confirmation paths |

A passing Chromium flow does not prove pixel stability, every supported desktop size, Firefox or
WebKit behavior, exhaustive accessibility, history behavior, latency targets, or every component
state.

## Optional provider observation

The bounded live Yahoo smoke remains separate from release completion:

```powershell
npm run test:provider:live
```

Record a dated `PASS`, `FAIL`, or justified `SKIPPED`. Network denial, rate limiting, Yahoo outage,
or upstream drift must not be hidden, but none should be folded into deterministic fixture-backed
results.

## Evidence record

Record the pinned Node version; the four unique gate results; deterministic and browser inventory
counts; protected-owner review; applicable manual residual checks; optional provider result; and a
final status/private-artifact review. Do not commit `.env.local`, `.data/`, SQLite sidecars,
backups, exports, logs, coverage, browser reports, screenshots, traces, videos, or real portfolio
content.
