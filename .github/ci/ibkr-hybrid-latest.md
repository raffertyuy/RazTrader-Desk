# IBKR Hybrid CI — FAIL

- Commit tested: `b264f6ae94f1be2abf462706f2fe924f6b5560f3`
- Last stage: `npm run test:e2e`
- Node: `v24.18.0`

```text
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/urls.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 4[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/market-data/analysis.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 5[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/schemas.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 16[2mms[22m[39m

[2m Test Files [22m [1m[32m70 passed[39m[22m[2m | [22m[33m2 skipped[39m[90m (72)[39m
[2m      Tests [22m [1m[32m354 passed[39m[22m[2m | [22m[33m2 skipped[39m[90m (356)[39m
[2m   Start at [22m 12:48:40
[2m   Duration [22m 27.16s[2m (transform 1.64s, setup 792ms, import 11.68s, tests 4.82s, environment 2.49s)[22m


> raztrader-desk@0.1.0 prebuild
> tsx scripts/require-runtime.ts


> raztrader-desk@0.1.0 build
> next build

⚠ No build cache found. Please configure build caching for faster rebuilds. Read more: https://nextjs.org/docs/messages/no-cache
Attention: Next.js now collects completely anonymous telemetry regarding usage.
This information is used to shape Next.js' roadmap and prioritize features.
You can learn more, including how to opt-out if you'd not like to participate in this anonymous program, by visiting the following URL:
https://nextjs.org/telemetry

▲ Next.js 16.2.10 (Turbopack)
- Experiments (use with caution):
  ✓ typedEnv

  Creating an optimized production build ...
✓ Compiled successfully in 10.8s
  Running TypeScript ...
  Finished TypeScript in 8.0s ...
  Collecting page data using 1 worker ...
  Generating static pages using 1 worker (0/16) ...
  Generating static pages using 1 worker (4/16)
  Generating static pages using 1 worker (8/16)
  Generating static pages using 1 worker (12/16)
✓ Generating static pages using 1 worker (16/16) in 131ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ ƒ /api/v1/ai/context
├ ƒ /api/v1/assets/[assetId]
├ ƒ /api/v1/assets/[assetId]/chart
├ ƒ /api/v1/assets/[assetId]/news
├ ƒ /api/v1/assets/[assetId]/refresh
├ ƒ /api/v1/assets/resolve
├ ƒ /api/v1/assets/search
├ ƒ /api/v1/backups/export
├ ƒ /api/v1/backups/restore/confirm
├ ƒ /api/v1/backups/restore/preview
├ ƒ /api/v1/health
├ ƒ /api/v1/ibkr/status
├ ƒ /api/v1/imports/positions/confirm
├ ƒ /api/v1/imports/positions/preview
├ ƒ /api/v1/ledger-events/[eventId]
├ ƒ /api/v1/portfolio
├ ƒ /api/v1/positions/[assetId]
├ ƒ /api/v1/positions/[assetId]/ledger-events
├ ƒ /api/v1/positions/[assetId]/targets
├ ƒ /api/v1/positions/[assetId]/thesis
├ ƒ /api/v1/preferences
├ ƒ /api/v1/targets/[targetId]
├ ƒ /api/v1/watchlist
├ ƒ /api/v1/watchlist/items
├ ƒ /api/v1/watchlist/items/[assetId]
├ ƒ /api/v1/watchlist/order
├ ƒ /api/v1/watchlist/refresh
├ ○ /portfolio
├ ƒ /portfolio/[assetId]
├ ○ /portfolio/import
├ ○ /watchlist
└ ƒ /watchlist/[assetId]


○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand


> raztrader-desk@0.1.0 test:e2e:install
> playwright install chromium

Downloading Chrome for Testing 149.0.7827.55 (playwright chromium v1228) from https://cdn.playwright.dev/builds/cft/149.0.7827.55/linux64/chrome-linux64.zip
|                                                                                |   0% of 177 MiB
|■■■■■■■■                                                                        |  10% of 177 MiB
|■■■■■■■■■■■■■■■■                                                                |  20% of 177 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■                                                        |  30% of 177 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                                                |  40% of 177 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                                        |  50% of 177 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                                |  60% of 177 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                        |  70% of 177 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                |  80% of 177 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■        |  90% of 177 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■| 100% of 177 MiB
Chrome for Testing 149.0.7827.55 (playwright chromium v1228) downloaded to /home/runner/.cache/ms-playwright/chromium-1228
Downloading FFmpeg (playwright ffmpeg v1011) from https://cdn.playwright.dev/dbazure/download/playwright/builds/ffmpeg/1011/ffmpeg-linux.zip
|                                                                                |   0% of 2.3 MiB
|■■■■■■■■                                                                        |  10% of 2.3 MiB
|■■■■■■■■■■■■■■■■                                                                |  20% of 2.3 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■                                                        |  30% of 2.3 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                                                |  40% of 2.3 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                                        |  50% of 2.3 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                                |  60% of 2.3 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                        |  70% of 2.3 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                |  80% of 2.3 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■        |  90% of 2.3 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■| 100% of 2.3 MiB
FFmpeg (playwright ffmpeg v1011) downloaded to /home/runner/.cache/ms-playwright/ffmpeg-1011
Downloading Chrome Headless Shell 149.0.7827.55 (playwright chromium-headless-shell v1228) from https://cdn.playwright.dev/builds/cft/149.0.7827.55/linux64/chrome-headless-shell-linux64.zip
|                                                                                |   0% of 114.2 MiB
|■■■■■■■■                                                                        |  10% of 114.2 MiB
|■■■■■■■■■■■■■■■■                                                                |  20% of 114.2 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■                                                        |  30% of 114.2 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                                                |  40% of 114.2 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                                        |  50% of 114.2 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                                |  60% of 114.2 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                        |  70% of 114.2 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■                |  80% of 114.2 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■        |  90% of 114.2 MiB
|■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■| 100% of 114.2 MiB
Chrome Headless Shell 149.0.7827.55 (playwright chromium-headless-shell v1228) downloaded to /home/runner/.cache/ms-playwright/chromium_headless_shell-1228

> raztrader-desk@0.1.0 test:runtime
> tsx scripts/run-playwright.ts runtime

Database migrations completed successfully.

Running 2 tests using 1 worker

  ✓  1 [runtime-chromium] › tests/e2e/runtime-security.spec.ts:13:1 › the active runtime serves the workspace with its environment-specific security policy (6.8s)
  ✓  2 [runtime-chromium] › tests/e2e/runtime-security.spec.ts:88:1 › the local HTTP mutation guard ignores spoofed forwarded target metadata (814ms)

  2 passed (8.6s)

> raztrader-desk@0.1.0 test:e2e
> tsx scripts/run-playwright.ts e2e

Database migrations completed successfully.
▲ Next.js 16.2.10 (Turbopack)
- Experiments (use with caution):
  ✓ typedEnv

  Creating an optimized production build ...
✓ Compiled successfully in 10.6s
  Running TypeScript ...
  Finished TypeScript in 8.6s ...
  Collecting page data using 1 worker ...
  Generating static pages using 1 worker (0/16) ...
  Generating static pages using 1 worker (4/16)
  Generating static pages using 1 worker (8/16)
  Generating static pages using 1 worker (12/16)
✓ Generating static pages using 1 worker (16/16) in 131ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ ƒ /api/v1/ai/context
├ ƒ /api/v1/assets/[assetId]
├ ƒ /api/v1/assets/[assetId]/chart
├ ƒ /api/v1/assets/[assetId]/news
├ ƒ /api/v1/assets/[assetId]/refresh
├ ƒ /api/v1/assets/resolve
├ ƒ /api/v1/assets/search
├ ƒ /api/v1/backups/export
├ ƒ /api/v1/backups/restore/confirm
├ ƒ /api/v1/backups/restore/preview
├ ƒ /api/v1/health
├ ƒ /api/v1/ibkr/status
├ ƒ /api/v1/imports/positions/confirm
├ ƒ /api/v1/imports/positions/preview
├ ƒ /api/v1/ledger-events/[eventId]
├ ƒ /api/v1/portfolio
├ ƒ /api/v1/positions/[assetId]
├ ƒ /api/v1/positions/[assetId]/ledger-events
├ ƒ /api/v1/positions/[assetId]/targets
├ ƒ /api/v1/positions/[assetId]/thesis
├ ƒ /api/v1/preferences
├ ƒ /api/v1/targets/[targetId]
├ ƒ /api/v1/watchlist
├ ƒ /api/v1/watchlist/items
├ ƒ /api/v1/watchlist/items/[assetId]
├ ƒ /api/v1/watchlist/order
├ ƒ /api/v1/watchlist/refresh
├ ○ /portfolio
├ ƒ /portfolio/[assetId]
├ ○ /portfolio/import
├ ○ /watchlist
└ ƒ /watchlist/[assetId]


○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand


Running 15 tests using 1 worker

  ✓   1 [desktop-chromium] › tests/e2e/asset-detail.spec.ts:25:1 › routed asset research keeps matching identity, hierarchy, provenance, and refresh in the persistent frame (2.1s)
  ✓   2 [desktop-chromium] › tests/e2e/backup-restore.spec.ts:82:1 › invalid restore is rejected before a focused whole-dataset replacement (1.0s)
  ✓   3 [desktop-chromium] › tests/e2e/bulk-import.spec.ts:89:1 › the dedicated desktop route previews and atomically confirms the exact sample bytes (734ms)
  ✓   4 [desktop-chromium] › tests/e2e/bulk-import.spec.ts:231:1 › safe re-import, reset acknowledgement, invalid rows, and reload remain explicit (2.4s)
  ✓   5 [desktop-chromium] › tests/e2e/ibkr-diagnostics.spec.ts:37:1 › settings explains degraded IBKR status and exposes only the fixed local login action (709ms)
  ✘   6 [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:78:1 › the routed Portfolio keeps native authority and discloses complete sourced FX (487ms)
  ✘   7 [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:78:1 › the routed Portfolio keeps native authority and discloses complete sourced FX (retry #1) (644ms)
  ✘   8 [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:78:1 › the routed Portfolio keeps native authority and discloses complete sourced FX (retry #2) (561ms)
  ✓   9 [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:305:1 › unavailable Portfolio results remain unavailable rather than becoming zero (567ms)
  ✓  10 [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:341:1 › missing FX leaves every converted result unavailable while native subtotals stay exact (475ms)
  ✓  11 [desktop-chromium] › tests/e2e/portfolio-ledger.spec.ts:94:1 › create, edit, and confirmed delete preserve exact strings, audit arithmetic, versions, idempotency, and focus (1.6s)
  ✓  12 [desktop-chromium] › tests/e2e/portfolio-ledger.spec.ts:232:1 › oversell rejection preserves the exact draft and leaves the ledger projection unchanged (1.5s)
  ✓  13 [desktop-chromium] › tests/e2e/portfolio-ledger.spec.ts:294:1 › a confirmed snapshot reset adds an audit baseline without erasing earlier history (1.9s)
  ✓  14 [desktop-chromium] › tests/e2e/provider-outage.spec.ts:47:1 › fresh, stale provider-error, and unavailable rows retain explicit evidence (1.3s)
  ✓  15 [desktop-chromium] › tests/e2e/runtime-security.spec.ts:13:1 › the active runtime serves the workspace with its environment-specific security policy (959ms)
  ✓  16 [desktop-chromium] › tests/e2e/runtime-security.spec.ts:88:1 › the local HTTP mutation guard ignores spoofed forwarded target metadata (51ms)
  ✓  17 [desktop-chromium] › tests/e2e/watchlist.spec.ts:37:1 › the desktop Watchlist keeps both groups visible while selection and membership change in place (2.7s)


  1) [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:78:1 › the routed Portfolio keeps native authority and discloses complete sourced FX

    Error: Portfolio Overview workspace: document width

    expect(received).toBeLessThanOrEqual(expected)

    Expected: <= 1281
    Received:    1297

       at support/local-app-fixture.ts:588

      586 |     bodyWidth: document.body.scrollWidth,
      587 |   }));
    > 588 |   expect(dimensions.documentWidth, `${label}: document width`).toBeLessThanOrEqual(
          |                                                                ^
      589 |     dimensions.viewport + 1,
      590 |   );
      591 |   expect(dimensions.bodyWidth, `${label}: body width`).toBeLessThanOrEqual(dimensions.viewport + 1);
        at expectNoHorizontalOverflow (/home/runner/work/RazTrader-Desk/RazTrader-Desk/tests/e2e/support/local-app-fixture.ts:588:64)
        at /home/runner/work/RazTrader-Desk/RazTrader-Desk/tests/e2e/multi-currency-portfolio.spec.ts:94:3

    Error Context: test-results/multi-currency-portfolio-t-95286-scloses-complete-sourced-FX-desktop-chromium/error-context.md

    Retry #1 ───────────────────────────────────────────────────────────────────────────────────────

    Error: Portfolio Overview workspace: document width

    expect(received).toBeLessThanOrEqual(expected)

    Expected: <= 1281
    Received:    1297

       at support/local-app-fixture.ts:588

      586 |     bodyWidth: document.body.scrollWidth,
      587 |   }));
    > 588 |   expect(dimensions.documentWidth, `${label}: document width`).toBeLessThanOrEqual(
          |                                                                ^
      589 |     dimensions.viewport + 1,
      590 |   );
      591 |   expect(dimensions.bodyWidth, `${label}: body width`).toBeLessThanOrEqual(dimensions.viewport + 1);
        at expectNoHorizontalOverflow (/home/runner/work/RazTrader-Desk/RazTrader-Desk/tests/e2e/support/local-app-fixture.ts:588:64)
        at /home/runner/work/RazTrader-Desk/RazTrader-Desk/tests/e2e/multi-currency-portfolio.spec.ts:94:3

    Error Context: test-results/multi-currency-portfolio-t-95286-scloses-complete-sourced-FX-desktop-chromium-retry1/error-context.md

    Retry #2 ───────────────────────────────────────────────────────────────────────────────────────

    Error: Portfolio Overview workspace: document width

    expect(received).toBeLessThanOrEqual(expected)

    Expected: <= 1281
    Received:    1297

       at support/local-app-fixture.ts:588

      586 |     bodyWidth: document.body.scrollWidth,
      587 |   }));
    > 588 |   expect(dimensions.documentWidth, `${label}: document width`).toBeLessThanOrEqual(
          |                                                                ^
      589 |     dimensions.viewport + 1,
      590 |   );
      591 |   expect(dimensions.bodyWidth, `${label}: body width`).toBeLessThanOrEqual(dimensions.viewport + 1);
        at expectNoHorizontalOverflow (/home/runner/work/RazTrader-Desk/RazTrader-Desk/tests/e2e/support/local-app-fixture.ts:588:64)
        at /home/runner/work/RazTrader-Desk/RazTrader-Desk/tests/e2e/multi-currency-portfolio.spec.ts:94:3

    Error Context: test-results/multi-currency-portfolio-t-95286-scloses-complete-sourced-FX-desktop-chromium-retry2/error-context.md

  1 failed
    [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:78:1 › the routed Portfolio keeps native authority and discloses complete sourced FX
  14 passed (22.7s)
/home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/run-playwright.ts:87
    throw new Error(
          ^

Error: Child process failed with exit code 1.
    at run (/home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/run-playwright.ts:87:11)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
    at async main (/home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/run-playwright.ts:283:7)
    at async <anonymous> (/home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/run-playwright.ts:310:3)

Node.js v24.18.0
```
