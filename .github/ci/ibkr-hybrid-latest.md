# IBKR Hybrid CI — PASS

- Commit tested: `44bfeed7300dede92854265dc690031938f3bdcd`
- Last stage: `npm run verify`
- Node: `v24.18.0`

```text
[90mtests/e2e/support/functional-app-fixture.ts[39m 69ms (unchanged)
[90mtests/e2e/support/local-app-fixture.ts[39m 18ms (unchanged)
[90mtests/e2e/watchlist.spec.ts[39m 15ms (unchanged)
[90mtests/fixtures/imports/README.md[39m 1ms (unchanged)
[90mtests/fixtures/market-data/README.md[39m 1ms (unchanged)
[90mtests/fixtures/market-data/recorded-market-data.ts[39m 17ms (unchanged)
[90mtests/fixtures/README.md[39m 1ms (unchanged)
[90mtests/integration/ai/context-export.test.ts[39m 5ms (unchanged)
[90mtests/integration/ai/sqlite-context-reader.test.ts[39m 12ms (unchanged)
[90mtests/integration/api/asset-routes.test.ts[39m 15ms (unchanged)
[90mtests/integration/api/backup-context-routes.test.ts[39m 7ms (unchanged)
[90mtests/integration/api/import-routes.test.ts[39m 9ms (unchanged)
[90mtests/integration/api/security-boundaries.test.ts[39m 12ms (unchanged)
[90mtests/integration/api/user-domain-routes.test.ts[39m 17ms (unchanged)
[90mtests/integration/backup/backup-repository.test.ts[39m 11ms (unchanged)
[90mtests/integration/backup/backup-service.test.ts[39m 8ms (unchanged)
[90mtests/integration/backup/online-backup.test.ts[39m 3ms (unchanged)
[90mtests/integration/cache/market-cache-repository.test.ts[39m 5ms (unchanged)
[90mtests/integration/db/database-repository.test.ts[39m 3ms (unchanged)
[90mtests/integration/db/idempotency-repository.test.ts[39m 13ms (unchanged)
[90mtests/integration/db/migrations.test.ts[39m 8ms (unchanged)
[90mtests/integration/db/schema-constraints.test.ts[39m 9ms (unchanged)
[90mtests/integration/db/test-database.ts[39m 3ms (unchanged)
[90mtests/integration/imports/import-modes.test.ts[39m 7ms (unchanged)
[90mtests/integration/imports/import-services.test.ts[39m 16ms (unchanged)
[90mtests/integration/imports/import-test-harness.ts[39m 8ms (unchanged)
[90mtests/integration/imports/sample-import.test.ts[39m 7ms (unchanged)
[90mtests/integration/market-data/asset-detail-service.test.ts[39m 3ms (unchanged)
[90mtests/integration/market-data/converted-portfolio-service.test.ts[39m 8ms (unchanged)
[90mtests/integration/market-data/in-memory-market-cache.ts[39m 7ms (unchanged)
[90mtests/integration/market-data/sqlite-quote-reader.test.ts[39m 10ms (unchanged)
[90mtests/integration/repositories/import.test.ts[39m 25ms (unchanged)
[90mtests/integration/repositories/ledger.test.ts[39m 19ms (unchanged)
[90mtests/integration/repositories/watchlist.test.ts[39m 13ms (unchanged)
[90mtests/live/yahoo-provider.live.test.ts[39m 4ms (unchanged)
[90mtests/setup/component.ts[39m 31ms (unchanged)
[90mtests/setup/vitest.ts[39m 1ms (unchanged)
[90mtests/unit/accounting/accounting-regression.test.ts[39m 6ms (unchanged)
[90mtests/unit/accounting/ledger-projector.test.ts[39m 22ms (unchanged)
[90mtests/unit/accounting/ledger-validation.test.ts[39m 17ms (unchanged)
[90mtests/unit/application/watchlist-service.test.ts[39m 16ms (unchanged)
[90mtests/unit/backup/backup-schema.test.ts[39m 38ms (unchanged)
[90mtests/unit/components/async-region.test.tsx[39m 8ms (unchanged)
[90mtests/unit/components/legacy-pwa-cleanup.test.ts[39m 13ms (unchanged)
[90mtests/unit/components/market-data-values.test.tsx[39m 7ms (unchanged)
[90mtests/unit/components/safe-markdown.test.tsx[39m 3ms (unchanged)
[90mtests/unit/currency/fx-conversion.test.ts[39m 4ms (unchanged)
[90mtests/unit/currency/portfolio-aggregation.test.ts[39m 5ms (unchanged)
[90mtests/unit/domain/assets/symbols.test.ts[39m 2ms (unchanged)
[90mtests/unit/domain/decimal.test.ts[39m 4ms (unchanged)
[90mtests/unit/domain/market-data/analysis.test.ts[39m 2ms (unchanged)
[90mtests/unit/domain/schemas.test.ts[39m 2ms (unchanged)
[90mtests/unit/imports/csv-parser.test.ts[39m 6ms (unchanged)
[90mtests/unit/imports/import-limits.test.ts[39m 7ms (unchanged)
[90mtests/unit/imports/import-preview.test.ts[39m 12ms (unchanged)
[90mtests/unit/indicators/technical-indicators.test.ts[39m 7ms (unchanged)
[90mtests/unit/lib/client-api.test.ts[39m 16ms (unchanged)
[90mtests/unit/lib/config.test.ts[39m 13ms (unchanged)
[90mtests/unit/lib/time.test.ts[39m 8ms (unchanged)
[90mtests/unit/market-data/cache-policy.test.ts[39m 10ms (unchanged)
[90mtests/unit/market-data/fx-service.test.ts[39m 6ms (unchanged)
[90mtests/unit/market-data/ibkr-gateway-client.test.ts[39m 11ms (unchanged)
[90mtests/unit/market-data/news-normalization.test.ts[39m 6ms (unchanged)
[90mtests/unit/market-data/provider-contract.test.ts[39m 21ms (unchanged)
[90mtests/unit/market-data/yahoo-normalizer.test.ts[39m 18ms (unchanged)
[90mtests/unit/market-data/yahoo-provider.test.ts[39m 22ms (unchanged)
[90mtests/unit/scripts/local-runtime.test.ts[39m 3ms (unchanged)
[90mtests/unit/security/desktop-client-boundaries.test.ts[39m 7ms (unchanged)
[90mtests/unit/security/markdown-policy.test.ts[39m 2ms (unchanged)
[90mtests/unit/security/runtime-headers.test.ts[39m 4ms (unchanged)
[90mtests/unit/security/urls.test.ts[39m 2ms (unchanged)
[90mtsconfig.json[39m 2ms (unchanged)
[90mvitest.config.ts[39m 2ms (unchanged)

> raztrader-desk@0.1.0 db:check
> drizzle-kit check

No config path provided, using default 'drizzle.config.ts'
Reading config file '/home/runner/work/RazTrader-Desk/RazTrader-Desk/drizzle.config.ts'
Everything's fine 🐶🔥

> raztrader-desk@0.1.0 verify
> tsx scripts/verify.ts


> raztrader-desk@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!

> raztrader-desk@0.1.0 lint
> eslint . --max-warnings=0


> raztrader-desk@0.1.0 typecheck
> tsc --noEmit


> raztrader-desk@0.1.0 test
> vitest run


[1m[30m[46m RUN [49m[39m[22m [36mv4.1.10 [39m[90m/home/runner/work/RazTrader-Desk/RazTrader-Desk[39m

 [32m✓[39m [30m[42m contract [49m[39m tests/integration/api/user-domain-routes.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 59[2mms[22m[39m
 [32m✓[39m [30m[42m contract [49m[39m tests/integration/api/asset-routes.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 142[2mms[22m[39m
 [32m✓[39m [30m[42m contract [49m[39m tests/integration/api/security-boundaries.test.ts [2m([22m[2m11 tests[22m[2m)[22m[32m 36[2mms[22m[39m
 [32m✓[39m [30m[42m contract [49m[39m tests/integration/api/import-routes.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 73[2mms[22m[39m
 [32m✓[39m [30m[42m contract [49m[39m tests/integration/api/backup-context-routes.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 62[2mms[22m[39m
 [32m✓[39m [30m[43m jsdom-components [49m[39m tests/unit/components/async-region.test.tsx [2m([22m[2m5 tests[22m[2m)[22m[32m 279[2mms[22m[39m
 [32m✓[39m [30m[43m jsdom-components [49m[39m tests/unit/components/market-data-values.test.tsx [2m([22m[2m12 tests[22m[2m)[22m[32m 229[2mms[22m[39m
 [32m✓[39m [30m[43m jsdom-components [49m[39m tests/unit/components/safe-markdown.test.tsx [2m([22m[2m3 tests[22m[2m)[22m[32m 203[2mms[22m[39m
 [2m[90m↓[39m[22m [30m[42m live-provider [49m[39m tests/live/yahoo-provider.live.test.ts [2m([22m[2m1 test[22m[2m | [22m[33m1 skipped[39m[2m)[22m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/idempotency-repository.test.ts [2m([22m[2m9 tests[22m[2m)[22m[32m 144[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/imports/import-services.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 42[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/ai/sqlite-context-reader.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 74[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/backup/backup-repository.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 113[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/schema-constraints.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 85[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/imports/sample-import.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 88[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/backup/backup-service.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 37[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/market-data/sqlite-quote-reader.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 76[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/repositories/ledger.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 57[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/migrations.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 94[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/imports/import-modes.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 192[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/repositories/import.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 62[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/repositories/watchlist.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 48[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/cache/market-cache-repository.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 48[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/market-data/converted-portfolio-service.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 18[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/ai/context-export.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 15[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/backup/online-backup.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 31[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/market-data/asset-detail-service.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 21[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/database-repository.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 52[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/backup/backup-schema.test.ts [2m([22m[2m8 tests[22m[2m)[22m[32m 55[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/yahoo-provider.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 33[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/components/legacy-pwa-cleanup.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 26[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/imports/import-preview.test.ts [2m([22m[2m11 tests[22m[2m)[22m[32m 31[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/yahoo-normalizer.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 28[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/desktop-client-boundaries.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 54[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/application/watchlist-service.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 12[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/provider-contract.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 12[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/cache-policy.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 22[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/accounting/ledger-projector.test.ts [2m([22m[2m8 tests[22m[2m)[22m[32m 14[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/ibkr-gateway-client.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 12[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/lib/config.test.ts [2m([22m[2m8 tests[22m[2m)[22m[32m 17[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/accounting/ledger-validation.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 12[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/lib/client-api.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 38[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/currency/portfolio-aggregation.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 19[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/runtime-headers.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 7[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/imports/import-limits.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 56[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/imports/csv-parser.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 15[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/fx-service.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 24[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/decimal.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 10[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/news-normalization.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 8[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/lib/time.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 22[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/accounting/accounting-regression.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 9[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/currency/fx-conversion.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 9[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/indicators/technical-indicators.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 11[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/assets/symbols.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 6[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/markdown-policy.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 8[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/scripts/local-runtime.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 5[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/urls.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 6[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/market-data/analysis.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 8[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/schemas.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 21[2mms[22m[39m

[2m Test Files [22m [1m[32m58 passed[39m[22m[2m | [22m[33m1 skipped[39m[90m (59)[39m
[2m      Tests [22m [1m[32m270 passed[39m[22m[2m | [22m[33m1 skipped[39m[90m (271)[39m
[2m   Start at [22m 15:22:45
[2m   Duration [22m 26.08s[2m (transform 1.36s, setup 796ms, import 12.42s, tests 2.99s, environment 1.98s)[22m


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
✓ Compiled successfully in 13.3s
  Running TypeScript ...
  Finished TypeScript in 9.7s ...
  Collecting page data using 1 worker ...
  Generating static pages using 1 worker (0/16) ...
  Generating static pages using 1 worker (4/16) 
  Generating static pages using 1 worker (8/16) 
  Generating static pages using 1 worker (12/16) 
✓ Generating static pages using 1 worker (16/16) in 190ms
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

```
