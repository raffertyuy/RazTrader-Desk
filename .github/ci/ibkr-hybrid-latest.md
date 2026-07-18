# IBKR Hybrid CI — PASS

- Commit tested: `c96b9c57cf0ccca33b3d36ad06ccdeebfce84783`
- Last stage: `npm audit --audit-level=high`
- Node: `v24.18.0`

```text
 [32m✓[39m [30m[43m jsdom-components [49m[39m tests/unit/components/market-data-values.test.tsx [2m([22m[2m12 tests[22m[2m)[22m[32m 244[2mms[22m[39m
 [32m✓[39m [30m[43m jsdom-components [49m[39m tests/unit/components/safe-markdown.test.tsx [2m([22m[2m3 tests[22m[2m)[22m[32m 214[2mms[22m[39m
 [2m[90m↓[39m[22m [30m[42m live-provider [49m[39m tests/live/ibkr-provider.live.test.ts [2m([22m[2m1 test[22m[2m | [22m[33m1 skipped[39m[2m)[22m
 [2m[90m↓[39m[22m [30m[42m live-provider [49m[39m tests/live/yahoo-provider.live.test.ts [2m([22m[2m1 test[22m[2m | [22m[33m1 skipped[39m[2m)[22m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/idempotency-repository.test.ts [2m([22m[2m9 tests[22m[2m)[22m[32m 182[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/imports/import-services.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 43[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/ai/sqlite-context-reader.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 78[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/migrations.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 100[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/backup/backup-repository.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 107[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/schema-constraints.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 95[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/imports/sample-import.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 124[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/backup/backup-service.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 34[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/market-data/sqlite-quote-reader.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 88[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/repositories/ledger.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 65[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/imports/import-modes.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 203[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/repositories/import.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 79[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/repositories/watchlist.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 53[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/cache/market-cache-repository.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 50[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/market-data/converted-portfolio-service.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 20[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/provider-binding-repository.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 49[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/ai/context-export.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 15[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/backup/online-backup.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 36[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/market-data/asset-detail-service.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 21[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/database-repository.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 63[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/backup/backup-schema.test.ts [2m([22m[2m8 tests[22m[2m)[22m[32m 56[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/ibkr-provider.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 20[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/yahoo-provider.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 32[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/components/legacy-pwa-cleanup.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 25[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/imports/import-preview.test.ts [2m([22m[2m11 tests[22m[2m)[22m[32m 32[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/yahoo-normalizer.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 29[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/desktop-client-boundaries.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 55[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/application/watchlist-service.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 12[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/provider-contract.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 12[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/cache-policy.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 23[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/accounting/ledger-projector.test.ts [2m([22m[2m8 tests[22m[2m)[22m[32m 14[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/ibkr-gateway-client.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 12[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/lib/config.test.ts [2m([22m[2m9 tests[22m[2m)[22m[32m 18[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/accounting/ledger-validation.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 12[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/lib/client-api.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 38[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/ibkr-market-data-client.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 10[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/currency/portfolio-aggregation.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 23[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/runtime-headers.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 7[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/imports/import-limits.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 63[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/imports/csv-parser.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 16[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/fx-service.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 24[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/decimal.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 10[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/news-normalization.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 8[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/lib/time.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 22[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/accounting/accounting-regression.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 9[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/ibkr-endpoint-boundary.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 6[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/currency/fx-conversion.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 9[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/indicators/technical-indicators.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 12[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/assets/symbols.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 7[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/markdown-policy.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 8[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/scripts/local-runtime.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 5[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/urls.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 6[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/market-data/analysis.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 8[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/schemas.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 21[2mms[22m[39m

[2m Test Files [22m [1m[32m63 passed[39m[22m[2m | [22m[33m2 skipped[39m[90m (65)[39m
[2m      Tests [22m [1m[32m283 passed[39m[22m[2m | [22m[33m2 skipped[39m[90m (285)[39m
[2m   Start at [22m 16:19:56
[2m   Duration [22m 28.53s[2m (transform 1.53s, setup 867ms, import 13.49s, tests 3.31s, environment 2.05s)[22m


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
✓ Compiled successfully in 13.7s
  Running TypeScript ...
  Finished TypeScript in 10.1s ...
  Collecting page data using 1 worker ...
  Generating static pages using 1 worker (0/16) ...
  Generating static pages using 1 worker (4/16) 
  Generating static pages using 1 worker (8/16) 
  Generating static pages using 1 worker (12/16) 
✓ Generating static pages using 1 worker (16/16) in 238ms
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

  ✓  1 [runtime-chromium] › tests/e2e/runtime-security.spec.ts:11:1 › the active runtime serves the workspace with its environment-specific security policy (5.5s)
  ✓  2 [runtime-chromium] › tests/e2e/runtime-security.spec.ts:39:1 › the local HTTP mutation guard ignores spoofed forwarded target metadata (1.0s)

  2 passed (9.7s)

> raztrader-desk@0.1.0 test:e2e
> tsx scripts/run-playwright.ts e2e

Database migrations completed successfully.
▲ Next.js 16.2.10 (Turbopack)
- Experiments (use with caution):
  ✓ typedEnv

  Creating an optimized production build ...
✓ Compiled successfully in 13.8s
  Running TypeScript ...
  Finished TypeScript in 10.6s ...
  Collecting page data using 1 worker ...
  Generating static pages using 1 worker (0/16) ...
  Generating static pages using 1 worker (4/16) 
  Generating static pages using 1 worker (8/16) 
  Generating static pages using 1 worker (12/16) 
✓ Generating static pages using 1 worker (16/16) in 196ms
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


Running 14 tests using 1 worker

  ✓   1 [desktop-chromium] › tests/e2e/asset-detail.spec.ts:12:1 › routed asset research keeps its hierarchy, provenance, and refresh contract (1.1s)
  ✓   2 [desktop-chromium] › tests/e2e/backup-restore.spec.ts:82:1 › invalid restore is rejected before a focused whole-dataset replacement (1.1s)
  ✓   3 [desktop-chromium] › tests/e2e/bulk-import.spec.ts:89:1 › the dedicated desktop route previews and atomically confirms the exact sample bytes (855ms)
  ✓   4 [desktop-chromium] › tests/e2e/bulk-import.spec.ts:224:1 › safe re-import, reset acknowledgement, invalid rows, and reload remain explicit (1.9s)
  ✓   5 [desktop-chromium] › tests/e2e/ibkr-diagnostics.spec.ts:37:1 › settings explains degraded IBKR status and exposes only the fixed local login action (673ms)
  ✓   6 [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:29:1 › the routed Portfolio keeps native authority and discloses complete sourced FX (776ms)
  ✓   7 [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:121:1 › missing FX leaves every converted result unavailable while native subtotals stay exact (450ms)
  ✓   8 [desktop-chromium] › tests/e2e/portfolio-ledger.spec.ts:53:1 › create, edit, and confirmed delete preserve exact strings, audit arithmetic, versions, idempotency, and focus (1.8s)
  ✓   9 [desktop-chromium] › tests/e2e/portfolio-ledger.spec.ts:158:1 › oversell rejection preserves the exact draft and leaves the ledger projection unchanged (1.5s)
  ✓  10 [desktop-chromium] › tests/e2e/portfolio-ledger.spec.ts:202:1 › a confirmed snapshot reset adds an audit baseline without erasing earlier history (1.4s)
  ✓  11 [desktop-chromium] › tests/e2e/provider-outage.spec.ts:40:1 › fresh, stale provider-error, and unavailable rows retain explicit evidence (864ms)
  ✓  12 [desktop-chromium] › tests/e2e/runtime-security.spec.ts:11:1 › the active runtime serves the workspace with its environment-specific security policy (902ms)
  ✓  13 [desktop-chromium] › tests/e2e/runtime-security.spec.ts:39:1 › the local HTTP mutation guard ignores spoofed forwarded target metadata (75ms)
  ✓  14 [desktop-chromium] › tests/e2e/watchlist.spec.ts:29:1 › the routed desktop Watchlist preserves dense comparison, provenance, and canonical mutations (2.4s)

  14 passed (18.2s)
# npm audit report

esbuild  <=0.24.2
Severity: moderate
esbuild enables any website to send any requests to the development server and read the response - https://github.com/advisories/GHSA-67mh-4wv8-2f99
fix available via `npm audit fix --force`
Will install drizzle-kit@0.18.1, which is a breaking change
node_modules/@esbuild-kit/core-utils/node_modules/esbuild
  @esbuild-kit/core-utils  *
  Depends on vulnerable versions of esbuild
  node_modules/@esbuild-kit/core-utils
    @esbuild-kit/esm-loader  *
    Depends on vulnerable versions of @esbuild-kit/core-utils
    node_modules/@esbuild-kit/esm-loader
      drizzle-kit  0.19.0 - 1.0.0-beta.1-fd8bfcc
      Depends on vulnerable versions of @esbuild-kit/esm-loader
      node_modules/drizzle-kit

postcss  <8.5.10
Severity: moderate
PostCSS has XSS via Unescaped </style> in its CSS Stringify Output - https://github.com/advisories/GHSA-qx2v-qp2m-jg93
fix available via `npm audit fix --force`
Will install next@9.3.3, which is a breaking change
node_modules/next/node_modules/postcss
  next  9.3.4-canary.0 - 16.3.0-canary.5
  Depends on vulnerable versions of postcss
  node_modules/next

6 moderate severity vulnerabilities

To address all issues (including breaking changes), run:
  npm audit fix --force
```
