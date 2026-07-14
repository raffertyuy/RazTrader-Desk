# Quickstart: Desktop Investor Workspace Redesign

> **Implementation status (2026-07-14):** Complete. The desktop-only route and command surface
> described here passed the source, browser, visual, performance, aggregate, audit, and privacy
> gates recorded in [verification.md](verification.md). Historical feature `001` evidence remains
> unchanged.

## Prerequisites

- Git.
- Node.js 24.18.0 (pinned by `.nvmrc`) with npm; repository minimum remains Node `>=22.3.0`.
- A desktop display/window providing at least 1280x720 CSS pixels.
- Current desktop Chromium, Firefox, and WebKit browser binaries installed through Playwright.
- Local disk space for npm packages, isolated SQLite databases, browser binaries, and generated
  test artifacts.

No cloud account, paid service, broker connection, external database, authentication service, or
Yahoo API key is required. Normal automated tests remain deterministic and fixture-backed.

From the repository root:

```powershell
git branch --show-current
node --version
npm --version
```

Expected feature branch: `002-desktop-workspace-redesign`.

## Install and configure

Use the lockfile as the dependency source of truth:

```powershell
npm ci
if (-not (Test-Path -LiteralPath .env.local)) {
  Copy-Item -LiteralPath .env.example -Destination .env.local
}
npm run db:migrate
```

The normal local defaults remain:

```dotenv
RAZ_DATA_DIR=./.data
DATABASE_URL=file:./.data/raz-trader.sqlite
RAZ_MARKET_DATA_MODE=yahoo
RAZ_APP_ORIGIN=http://127.0.0.1:3000
```

`.env.local`, `.data/`, databases and sidecars, backups, exports, logs, coverage, and browser test
results remain private ignored artifacts. Tests supply isolated temporary data directories and do
not mutate the development database.

Fixture mode remains test-only and requires both `RAZ_MARKET_DATA_MODE=fixture` and the explicit
test guard `RAZ_ENABLE_TEST_FIXTURES=true`. Use `offline` only to exercise the supported
server/local-cache provider-degradation path; the redesigned browser has no offline shell.

## Start the desktop workspace

```powershell
npm run dev
```

Open <http://127.0.0.1:3000>. `/` redirects to `/watchlist`.

Supported product routes:

```text
/watchlist
/watchlist/<asset-id>
/portfolio
/portfolio/<asset-id>
/portfolio/import
```

The normal application remains loopback-only. `dev:lan` and `start:lan` remain explicit,
unauthenticated trusted-network diagnostics and print their warning; they do not add mobile or
PWA support.

For a local production run:

```powershell
npm run build
npm run start
```

## Desktop acceptance walkthrough

Use at least a 1440x900 viewport for the target experience, then repeat layout boundaries at the
specified matrix.

### 1. Shell and navigation

1. Confirm the 216px rail, 52px command bar, full-height workspace, and 28px status strip persist.
2. Navigate between Watchlist and Portfolio using links.
3. Open an asset and a position; reload each deep link.
4. Use Back and Forward and confirm selection restores without replaying a mutation or dialog.
5. Try an invalid/deleted selection and confirm replacement to the parent grid with a bounded
   announcement and no raw identifier.

### 2. Desktop viewport boundary

1. At 1280x720, confirm the complete workspace has no page-level horizontal overflow.
2. Resize to 1279x720 and 1280x719; only **Desktop workspace required** is operable.
3. Start editing at a supported size, cross below minimum, then restore the window. Confirm the
   draft remains and focus returns.
4. Repeat supported layout checks at 1440x900, 1920x1080, and 2560x1440.

### 3. Watchlist and research

1. At 1440x900 confirm at least ten deterministic rows remain simultaneously comparable.
2. Verify identity, market, currency, price/movement, session, source observation, freshness, and
   actions are visible or explicitly unavailable.
3. Use keyboard reorder actions and confirm the new position is announced.
4. In global search, verify exchange/type/currency, then separately exercise **Open research** and
   **Add to Watchlist**. Opening a valid resolved non-member must work without mutating membership.
5. In research, verify chart controls/table alternative and independent metric, analyst,
   earnings, dividend, and news degraded states.

### 4. Portfolio, ledger, and planning

1. Confirm native-currency subtotals are authoritative and incomplete FX remains explicit.
2. At 1440x900 confirm eight deterministic position rows remain comparable.
3. Open a position and verify the ledger/planning split, stable audit order, and projected values.
4. Create/edit in the drawer; cancel dirty navigation with **Stay**, then use **Discard and
   leave** and confirm no save occurred.
5. Verify delete/reset blocking confirmation, double-submit protection, safe conflict recovery,
   live success announcement, and focus return.

### 5. Import and restore safety

Use the unchanged synthetic fixture:

```text
tests/fixtures/imports/initial-positions.csv
```

1. Open `/portfolio/import`; preview in the dedicated work area.
2. Confirm source/normalized fields/issues/decisions/counts remain visible through inner scroll.
3. Reload at Preview or Confirm and verify the workspace returns to Source with an explanation;
   it must not persist source bytes, tokens, or approval.
4. Confirm the clean sample result remains 14 snapshots/positions/memberships, no imported BUY or
   SELL events, and native bases exactly `137,413.15 USD` and `543.20 SGD`.
5. Exercise safe re-import, reset, preview drift, invalid rollback, valid backup round trip, and
   invalid restore rejection.

### 6. Accessibility and themes

Complete all primary action classes with the keyboard in light and dark themes. Confirm visible
focus, logical landmarks/order, focus return, chart text alternative, AA contrast, reduced motion,
tabular numeric alignment, and non-color-only gain/loss/freshness/unavailable states.

## Provider-degradation walkthrough

Keep the browser and local server online. Use deterministic `STALE_PROVIDER_ERROR` and
`UNAVAILABLE` test scenarios rather than browser offline emulation.

Verify:

- last valid values remain visible and are never changed to zero;
- stale/offline, persisted-local-cache, source observation, last success, and session are clear;
- missing quote/FX values remain unavailable/incomplete;
- refresh failure is explicit;
- Portfolio, position, ledger, import, backup, settings, and AI-context operations remain local
  and usable as applicable.

If the local server is unreachable, an ordinary browser connection failure is expected. No
application offline shell is promised.

## Legacy PWA retirement walkthrough

The final app exposes no manifest link/route, `/sw.js`, `/offline`, offline document, install UI,
update UI, service-worker registration, background sync, cached navigation, or queued write.

Automated migration coverage injects browser-shaped Service Worker/Cache Storage API doubles
before final-build application code (while pure unit tests own exact identity matching) and proves:

- only the exact same-origin root `/sw.js` registration is unregistered;
- only `raz-public-*` cache names are deleted;
- unrelated workers/caches and all other browser/application storage survive;
- no replacement worker is registered;
- cleanup is idempotent, bounded on failure, and reload-loop guarded.
- the final CSP denies worker and manifest sources and the legacy URLs return not-found.

An operating-system shortcut installed by a previous release must be removed manually; the web
application cannot remove OS-managed shortcuts.

## Verification

### Reference performance run

SC-012 closes only on the documented reference workstation: Windows 11 Home x64 build
10.0.26200, Intel Core i7-14650HX (16 cores/24 logical processors), 31.6 GiB RAM, WD PC SN5000S
NVMe SSD, plugged in with the Windows Performance power plan. Use Node 24.18.0, Playwright 1.61.1
Chromium revision 1228, the production loopback build, one test worker, 1440x900/DPR 1, `en-US`,
`Asia/Singapore`, fixture mode, and no throttling/trace/video/screenshots during measurement.

The performance test primes routes/caches once, then records five cached navigations per primary
workspace (every sample <=1000ms) and 20 repetitions of the fixed scroll/select/chart sequence
(nearest-rank Event Timing p95 <=100ms; no Long Task >200ms). Record attached machine/runtime/
power metadata and raw sample summary in `verification.md`. Runs on other machines are diagnostic,
not release-closing evidence.

Install Playwright browsers once after dependency installation/version changes:

```powershell
npm run test:e2e:install
```

Run source and database-backed test layers:

```powershell
npm run format:check
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:contract
npm run test:coverage
npm run build
```

Run desktop visual and functional browser gates:

```powershell
npm run test:visual
npm run test:e2e
```

`test:e2e` covers the full 1440x900 Chromium suite, targeted 1280x720/1920x1080 layout projects,
dynamic 2560x1440 and below-minimum boundaries, the complete light/dark keyboard action-class
workflow in Firefox/WebKit, and deterministic cached-performance thresholds of 1s usability, 100ms p95
input-to-next-paint, and no scripting task above 200ms on the documented reference environment.

When a reviewed visual change intentionally requires new reference images:

```powershell
npm run test:visual -- --update-snapshots
npm run test:visual -- --repeat-each=3
git diff -- tests/e2e
npm run test:visual
```

Never update baselines automatically in `verify`. Review every expected PNG change; actual/diff
artifacts remain under ignored test output.

Run aggregate and dependency gates:

```powershell
npm run verify
npm audit --omit=dev --audit-level=high
npm audit --audit-level=high
```

The optional live-provider observation remains separate:

```powershell
npm run test:provider:live
```

It is not a substitute for deterministic fixture evidence.

## Command reference

| Goal                      | Command                                                                   |
| ------------------------- | ------------------------------------------------------------------------- |
| Reproducible install      | `npm ci`                                                                  |
| Apply migrations          | `npm run db:migrate`                                                      |
| Loopback development      | `npm run dev`                                                             |
| Production build/start    | `npm run build`; `npm run start`                                          |
| Unit/integration/contract | `npm run test:unit`; `npm run test:integration`; `npm run test:contract`  |
| Coverage                  | `npm run test:coverage`                                                   |
| Desktop visual gate       | `npm run test:visual`                                                     |
| Desktop browser E2E       | `npm run test:e2e`                                                        |
| Aggregate source gate     | `npm run verify`                                                          |
| Optional live provider    | `npm run test:provider:live`                                              |
| Read-only AI context      | `npm run ai:context -- --pretty --output ".data/exports/ai-context.json"` |
