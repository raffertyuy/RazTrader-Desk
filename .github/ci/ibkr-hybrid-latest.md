# IBKR Hybrid CI — FAIL

- Commit tested: `a61c335bf2114f23eacaf597b0cd713f936ebbe0`
- Last stage: `npm run test:e2e`
- Node: `v24.18.0`

```text
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/urls.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 6[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/market-data/analysis.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 7[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/schemas.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 20[2mms[22m[39m

[2m Test Files [22m [1m[32m70 passed[39m[22m[2m | [22m[33m2 skipped[39m[90m (72)[39m
[2m      Tests [22m [1m[32m354 passed[39m[22m[2m | [22m[33m2 skipped[39m[90m (356)[39m
[2m   Start at [22m 07:25:36
[2m   Duration [22m 34.07s[2m (transform 2.00s, setup 1.06s, import 14.56s, tests 5.73s, environment 3.21s)[22m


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
✓ Compiled successfully in 13.2s
  Running TypeScript ...
  Finished TypeScript in 10.2s ...
  Collecting page data using 1 worker ...
  Generating static pages using 1 worker (0/16) ...
  Generating static pages using 1 worker (4/16) 
  Generating static pages using 1 worker (8/16) 
  Generating static pages using 1 worker (12/16) 
✓ Generating static pages using 1 worker (16/16) in 211ms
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

  ✓  1 [runtime-chromium] › tests/e2e/runtime-security.spec.ts:13:1 › the active runtime serves the workspace with its environment-specific security policy (8.8s)
  ✓  2 [runtime-chromium] › tests/e2e/runtime-security.spec.ts:88:1 › the local HTTP mutation guard ignores spoofed forwarded target metadata (1.1s)

  2 passed (10.8s)

> raztrader-desk@0.1.0 test:e2e
> tsx scripts/run-playwright.ts e2e

Database migrations completed successfully.
▲ Next.js 16.2.10 (Turbopack)
- Experiments (use with caution):
  ✓ typedEnv

  Creating an optimized production build ...
✓ Compiled successfully in 13.0s
  Running TypeScript ...
  Finished TypeScript in 10.8s ...
  Collecting page data using 1 worker ...
  Generating static pages using 1 worker (0/16) ...
  Generating static pages using 1 worker (4/16) 
  Generating static pages using 1 worker (8/16) 
  Generating static pages using 1 worker (12/16) 
✓ Generating static pages using 1 worker (16/16) in 177ms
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

  ✓   1 [desktop-chromium] › tests/e2e/asset-detail.spec.ts:25:1 › routed asset research keeps matching identity, hierarchy, provenance, and refresh in the persistent frame (3.3s)
  ✓   2 [desktop-chromium] › tests/e2e/backup-restore.spec.ts:82:1 › invalid restore is rejected before a focused whole-dataset replacement (1.2s)
  ✓   3 [desktop-chromium] › tests/e2e/bulk-import.spec.ts:89:1 › the dedicated desktop route previews and atomically confirms the exact sample bytes (888ms)
  ✓   4 [desktop-chromium] › tests/e2e/bulk-import.spec.ts:231:1 › safe re-import, reset acknowledgement, invalid rows, and reload remain explicit (2.6s)
  ✓   5 [desktop-chromium] › tests/e2e/ibkr-diagnostics.spec.ts:37:1 › settings explains degraded IBKR status and exposes only the fixed local login action (852ms)
  ✘   6 [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:78:1 › the routed Portfolio keeps native authority and discloses complete sourced FX (577ms)
  ✘   7 [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:78:1 › the routed Portfolio keeps native authority and discloses complete sourced FX (retry #1) (756ms)
  ✘   8 [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:78:1 › the routed Portfolio keeps native authority and discloses complete sourced FX (retry #2) (704ms)
  ✓   9 [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:305:1 › unavailable Portfolio results remain unavailable rather than becoming zero (697ms)
  ✓  10 [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:341:1 › missing FX leaves every converted result unavailable while native subtotals stay exact (575ms)
  ✓  11 [desktop-chromium] › tests/e2e/portfolio-ledger.spec.ts:94:1 › create, edit, and confirmed delete preserve exact strings, audit arithmetic, versions, idempotency, and focus (1.8s)
  ✓  12 [desktop-chromium] › tests/e2e/portfolio-ledger.spec.ts:232:1 › oversell rejection preserves the exact draft and leaves the ledger projection unchanged (1.7s)
  ✓  13 [desktop-chromium] › tests/e2e/portfolio-ledger.spec.ts:294:1 › a confirmed snapshot reset adds an audit baseline without erasing earlier history (2.2s)
  ✓  14 [desktop-chromium] › tests/e2e/provider-outage.spec.ts:47:1 › fresh, stale provider-error, and unavailable rows retain explicit evidence (1.5s)
  ✓  15 [desktop-chromium] › tests/e2e/runtime-security.spec.ts:13:1 › the active runtime serves the workspace with its environment-specific security policy (1.0s)
  ✓  16 [desktop-chromium] › tests/e2e/runtime-security.spec.ts:88:1 › the local HTTP mutation guard ignores spoofed forwarded target metadata (67ms)
  ✓  17 [desktop-chromium] › tests/e2e/watchlist.spec.ts:37:1 › the desktop Watchlist keeps both groups visible while selection and membership change in place (3.2s)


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
  14 passed (27.4s)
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
