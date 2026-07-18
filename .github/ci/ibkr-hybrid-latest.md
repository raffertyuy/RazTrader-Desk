# IBKR Hybrid CI — FAIL

- Commit tested: `8e4e8bdfee658744422f5f71598d142893632ad6`
- Last stage: `npm run verify`
- Node: `v24.18.0`

```text
[90msrc/infrastructure/repositories/backup-repository.ts[39m 39ms (unchanged)
[90msrc/infrastructure/repositories/database-repository.ts[39m 4ms (unchanged)
[90msrc/infrastructure/repositories/idempotency-repository.ts[39m 12ms (unchanged)
[90msrc/infrastructure/repositories/import-repository.ts[39m 16ms (unchanged)
[90msrc/infrastructure/repositories/ledger-repository.ts[39m 17ms (unchanged)
[90msrc/infrastructure/repositories/planning-repository.ts[39m 21ms (unchanged)
[90msrc/infrastructure/repositories/preferences-repository.ts[39m 6ms (unchanged)
[90msrc/infrastructure/repositories/provider-binding-repository.ts[39m 14ms (unchanged)
[90msrc/infrastructure/repositories/watchlist-repository.ts[39m 16ms (unchanged)
[90msrc/lib/api/errors.ts[39m 3ms (unchanged)
[90msrc/lib/api/responses.ts[39m 6ms (unchanged)
[90msrc/lib/client/api.ts[39m 5ms (unchanged)
[90msrc/lib/client/contracts/backups.ts[39m 1ms (unchanged)
[90msrc/lib/client/contracts/ibkr.ts[39m 2ms (unchanged)
[90msrc/lib/client/contracts/imports.ts[39m 7ms (unchanged)
[90msrc/lib/client/contracts/market-data.ts[39m 22ms (unchanged)
[90msrc/lib/client/contracts/planning.ts[39m 2ms (unchanged)
[90msrc/lib/client/contracts/portfolio.ts[39m 7ms (unchanged)
[90msrc/lib/client/contracts/preferences.ts[39m 2ms (unchanged)
[90msrc/lib/config/env.ts[39m 15ms (unchanged)
[90msrc/lib/security/markdown-policy.ts[39m 3ms (unchanged)
[90msrc/lib/security/requests.ts[39m 14ms (unchanged)
[90msrc/lib/security/urls.ts[39m 6ms (unchanged)
[90msrc/lib/time/index.ts[39m 7ms (unchanged)
[90msrc/styles/base.css[39m 5ms (unchanged)
[90msrc/styles/README.md[39m 3ms (unchanged)
[90msrc/styles/tokens.css[39m 7ms (unchanged)
[90mtests/e2e/asset-detail.spec.ts[39m 5ms (unchanged)
[90mtests/e2e/backup-restore.spec.ts[39m 9ms (unchanged)
[90mtests/e2e/bulk-import.spec.ts[39m 18ms (unchanged)
[90mtests/e2e/multi-currency-portfolio.spec.ts[39m 9ms (unchanged)
[90mtests/e2e/portfolio-ledger.spec.ts[39m 18ms (unchanged)
[90mtests/e2e/provider-outage.spec.ts[39m 9ms (unchanged)
[90mtests/e2e/runtime-security.spec.ts[39m 6ms (unchanged)
[90mtests/e2e/support/functional-app-fixture.ts[39m 58ms (unchanged)
[90mtests/e2e/support/local-app-fixture.ts[39m 12ms (unchanged)
[90mtests/e2e/watchlist.spec.ts[39m 14ms (unchanged)
[90mtests/fixtures/imports/README.md[39m 1ms (unchanged)
[90mtests/fixtures/market-data/README.md[39m 1ms (unchanged)
[90mtests/fixtures/market-data/recorded-market-data.ts[39m 14ms (unchanged)
[90mtests/fixtures/README.md[39m 2ms (unchanged)
[90mtests/integration/ai/context-export.test.ts[39m 5ms (unchanged)
[90mtests/integration/ai/sqlite-context-reader.test.ts[39m 13ms (unchanged)
[90mtests/integration/api/asset-routes.test.ts[39m 12ms (unchanged)
[90mtests/integration/api/backup-context-routes.test.ts[39m 7ms (unchanged)
[90mtests/integration/api/ibkr-status-route.test.ts[39m 2ms (unchanged)
[90mtests/integration/api/import-routes.test.ts[39m 8ms (unchanged)
[90mtests/integration/api/security-boundaries.test.ts[39m 8ms (unchanged)
[90mtests/integration/api/user-domain-routes.test.ts[39m 19ms (unchanged)
[90mtests/integration/backup/backup-repository.test.ts[39m 6ms (unchanged)
[90mtests/integration/backup/backup-service.test.ts[39m 7ms (unchanged)
[90mtests/integration/backup/online-backup.test.ts[39m 3ms (unchanged)
[90mtests/integration/cache/market-cache-repository.test.ts[39m 5ms (unchanged)
[90mtests/integration/db/database-repository.test.ts[39m 3ms (unchanged)
[90mtests/integration/db/idempotency-repository.test.ts[39m 14ms (unchanged)
[90mtests/integration/db/migrations.test.ts[39m 8ms (unchanged)
tests/integration/db/provider-binding-repository.test.ts 4ms
[90mtests/integration/db/schema-constraints.test.ts[39m 18ms (unchanged)
[90mtests/integration/db/test-database.ts[39m 5ms (unchanged)
[90mtests/integration/imports/import-modes.test.ts[39m 10ms (unchanged)
[90mtests/integration/imports/import-services.test.ts[39m 20ms (unchanged)
[90mtests/integration/imports/import-test-harness.ts[39m 11ms (unchanged)
[90mtests/integration/imports/sample-import.test.ts[39m 12ms (unchanged)
[90mtests/integration/market-data/asset-detail-service.test.ts[39m 6ms (unchanged)
[90mtests/integration/market-data/converted-portfolio-service.test.ts[39m 10ms (unchanged)
[90mtests/integration/market-data/in-memory-market-cache.ts[39m 10ms (unchanged)
[90mtests/integration/market-data/sqlite-quote-reader.test.ts[39m 21ms (unchanged)
[90mtests/integration/repositories/import.test.ts[39m 10ms (unchanged)
[90mtests/integration/repositories/ledger.test.ts[39m 9ms (unchanged)
[90mtests/integration/repositories/watchlist.test.ts[39m 9ms (unchanged)
[90mtests/live/yahoo-provider.live.test.ts[39m 3ms (unchanged)
[90mtests/setup/component.ts[39m 23ms (unchanged)
[90mtests/setup/vitest.ts[39m 1ms (unchanged)
[90mtests/unit/accounting/accounting-regression.test.ts[39m 3ms (unchanged)
[90mtests/unit/accounting/ledger-projector.test.ts[39m 13ms (unchanged)
[90mtests/unit/accounting/ledger-validation.test.ts[39m 12ms (unchanged)
[90mtests/unit/application/watchlist-service.test.ts[39m 19ms (unchanged)
[90mtests/unit/backup/backup-schema.test.ts[39m 30ms (unchanged)
[90mtests/unit/components/async-region.test.tsx[39m 9ms (unchanged)
[90mtests/unit/components/legacy-pwa-cleanup.test.ts[39m 12ms (unchanged)
[90mtests/unit/components/market-data-values.test.tsx[39m 7ms (unchanged)
[90mtests/unit/components/safe-markdown.test.tsx[39m 4ms (unchanged)
[90mtests/unit/currency/fx-conversion.test.ts[39m 3ms (unchanged)
[90mtests/unit/currency/portfolio-aggregation.test.ts[39m 4ms (unchanged)
[90mtests/unit/domain/assets/symbols.test.ts[39m 2ms (unchanged)
[90mtests/unit/domain/decimal.test.ts[39m 3ms (unchanged)
[90mtests/unit/domain/market-data/analysis.test.ts[39m 3ms (unchanged)
[90mtests/unit/domain/schemas.test.ts[39m 3ms (unchanged)
[90mtests/unit/imports/csv-parser.test.ts[39m 9ms (unchanged)
[90mtests/unit/imports/import-limits.test.ts[39m 8ms (unchanged)
[90mtests/unit/imports/import-preview.test.ts[39m 13ms (unchanged)
[90mtests/unit/indicators/technical-indicators.test.ts[39m 6ms (unchanged)
[90mtests/unit/lib/client-api.test.ts[39m 19ms (unchanged)
[90mtests/unit/lib/config.test.ts[39m 16ms (unchanged)
[90mtests/unit/lib/time.test.ts[39m 9ms (unchanged)
[90mtests/unit/market-data/cache-policy.test.ts[39m 21ms (unchanged)
[90mtests/unit/market-data/fx-service.test.ts[39m 9ms (unchanged)
[90mtests/unit/market-data/ibkr-gateway-client.test.ts[39m 14ms (unchanged)
[90mtests/unit/market-data/ibkr-market-data-client.test.ts[39m 7ms (unchanged)
[90mtests/unit/market-data/ibkr-provider.test.ts[39m 10ms (unchanged)
[90mtests/unit/market-data/news-normalization.test.ts[39m 3ms (unchanged)
[90mtests/unit/market-data/provider-contract.test.ts[39m 6ms (unchanged)
[90mtests/unit/market-data/yahoo-normalizer.test.ts[39m 7ms (unchanged)
[90mtests/unit/market-data/yahoo-provider.test.ts[39m 16ms (unchanged)
[90mtests/unit/scripts/local-runtime.test.ts[39m 2ms (unchanged)
[90mtests/unit/security/desktop-client-boundaries.test.ts[39m 7ms (unchanged)
[90mtests/unit/security/markdown-policy.test.ts[39m 2ms (unchanged)
[90mtests/unit/security/runtime-headers.test.ts[39m 6ms (unchanged)
[90mtests/unit/security/urls.test.ts[39m 2ms (unchanged)
[90mtsconfig.json[39m 1ms (unchanged)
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

 [32m✓[39m [30m[42m contract [49m[39m tests/integration/api/user-domain-routes.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 58[2mms[22m[39m
 [32m✓[39m [30m[42m contract [49m[39m tests/integration/api/asset-routes.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 143[2mms[22m[39m
 [32m✓[39m [30m[42m contract [49m[39m tests/integration/api/security-boundaries.test.ts [2m([22m[2m11 tests[22m[2m)[22m[32m 30[2mms[22m[39m
 [32m✓[39m [30m[42m contract [49m[39m tests/integration/api/import-routes.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 76[2mms[22m[39m
 [32m✓[39m [30m[42m contract [49m[39m tests/integration/api/backup-context-routes.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 66[2mms[22m[39m
 [32m✓[39m [30m[42m contract [49m[39m tests/integration/api/ibkr-status-route.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 29[2mms[22m[39m
 [32m✓[39m [30m[43m jsdom-components [49m[39m tests/unit/components/async-region.test.tsx [2m([22m[2m5 tests[22m[2m)[22m[32m 252[2mms[22m[39m
 [32m✓[39m [30m[43m jsdom-components [49m[39m tests/unit/components/market-data-values.test.tsx [2m([22m[2m12 tests[22m[2m)[22m[32m 221[2mms[22m[39m
 [32m✓[39m [30m[43m jsdom-components [49m[39m tests/unit/components/safe-markdown.test.tsx [2m([22m[2m3 tests[22m[2m)[22m[32m 195[2mms[22m[39m
 [2m[90m↓[39m[22m [30m[42m live-provider [49m[39m tests/live/yahoo-provider.live.test.ts [2m([22m[2m1 test[22m[2m | [22m[33m1 skipped[39m[2m)[22m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/idempotency-repository.test.ts [2m([22m[2m9 tests[22m[2m)[22m[32m 179[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/imports/import-services.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 40[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/ai/sqlite-context-reader.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 75[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/migrations.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 99[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/backup/backup-repository.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 106[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/schema-constraints.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 95[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/imports/sample-import.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 92[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/backup/backup-service.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 33[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/market-data/sqlite-quote-reader.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 98[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/repositories/ledger.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 64[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/imports/import-modes.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 200[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/repositories/import.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 73[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/repositories/watchlist.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 53[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/cache/market-cache-repository.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 53[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/market-data/converted-portfolio-service.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 18[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/provider-binding-repository.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 49[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/ai/context-export.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 14[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/backup/online-backup.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 38[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/market-data/asset-detail-service.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 21[2mms[22m[39m
 [32m✓[39m [30m[45m node-integration [49m[39m tests/integration/db/database-repository.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 65[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/backup/backup-schema.test.ts [2m([22m[2m8 tests[22m[2m)[22m[32m 55[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/ibkr-provider.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 20[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/yahoo-provider.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 32[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/components/legacy-pwa-cleanup.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 25[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/imports/import-preview.test.ts [2m([22m[2m11 tests[22m[2m)[22m[32m 31[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/yahoo-normalizer.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 28[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/desktop-client-boundaries.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 55[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/application/watchlist-service.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 11[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/provider-contract.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 12[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/cache-policy.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 21[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/accounting/ledger-projector.test.ts [2m([22m[2m8 tests[22m[2m)[22m[32m 14[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/ibkr-gateway-client.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 11[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/lib/config.test.ts [2m([22m[2m8 tests[22m[2m)[22m[32m 16[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/accounting/ledger-validation.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 12[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/lib/client-api.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 40[2mms[22m[39m
 [31m❯[39m [30m[45m node-unit [49m[39m tests/unit/market-data/ibkr-market-data-client.test.ts [2m([22m[2m2 tests[22m[2m | [22m[31m1 failed[39m[2m)[22m[32m 15[2mms[22m[39m
     [32m✓[39m bootstraps once, performs snapshot preflight, and waits before the populated read[32m 7[2mms[22m[39m
[31m     [31m×[31m validates symbols, conids, fields, periods, and bar sizes before transport[39m[32m 6[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/currency/portfolio-aggregation.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 19[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/runtime-headers.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 6[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/imports/import-limits.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 54[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/imports/csv-parser.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 15[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/fx-service.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 23[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/decimal.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 10[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/market-data/news-normalization.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 8[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/lib/time.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 22[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/accounting/accounting-regression.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 9[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/currency/fx-conversion.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 9[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/indicators/technical-indicators.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 11[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/assets/symbols.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 6[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/markdown-policy.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 7[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/scripts/local-runtime.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 5[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/security/urls.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 6[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/market-data/analysis.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 7[2mms[22m[39m
 [32m✓[39m [30m[45m node-unit [49m[39m tests/unit/domain/schemas.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 20[2mms[22m[39m

[31m⎯⎯⎯⎯⎯⎯⎯[39m[1m[41m Failed Tests 1 [49m[22m[31m⎯⎯⎯⎯⎯⎯⎯[39m

[41m[1m FAIL [22m[49m [30m[45m node-unit [49m[39m tests/unit/market-data/ibkr-market-data-client.test.ts[2m > [22mIBKR bounded market-data client[2m > [22mvalidates symbols, conids, fields, periods, and bar sizes before transport
[31m[1mAssertionError[22m: promise resolved "[]" instead of rejecting[39m

[32m- Expected:[39m
Error {
  "message": "rejected promise",
}

[31m+ Received:[39m
[]

[36m [2m❯[22m tests/unit/market-data/ibkr-market-data-client.test.ts:[2m80:6[22m[39m
    [90m 78|[39m     [35mawait[39m [34mexpect[39m(
    [90m 79|[39m       harness.client.searchContracts("../../orders", "STK", new AbortC…
    [90m 80|[39m     )[33m.[39mrejects[33m.[39m[34mtoThrow[39m([36m/symbol/i[39m)[33m;[39m
    [90m   |[39m      [31m^[39m
    [90m 81|[39m     [35mawait[39m [34mexpect[39m(
    [90m 82|[39m       harness.client.getSnapshots(["abc"], ["31"], new AbortController…

[31m[2m⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯[22m[39m


[2m Test Files [22m [1m[31m1 failed[39m[22m[2m | [22m[1m[32m61 passed[39m[22m[2m | [22m[33m1 skipped[39m[90m (63)[39m
[2m      Tests [22m [1m[31m1 failed[39m[22m[2m | [22m[1m[32m279 passed[39m[22m[2m | [22m[33m1 skipped[39m[90m (281)[39m
[2m   Start at [22m 15:55:06
[2m   Duration [22m 27.26s[2m (transform 1.44s, setup 821ms, import 13.04s, tests 3.17s, environment 1.95s)[22m


::error file=/home/runner/work/RazTrader-Desk/RazTrader-Desk/tests/unit/market-data/ibkr-market-data-client.test.ts,title=[node-unit] tests/unit/market-data/ibkr-market-data-client.test.ts > IBKR bounded market-data client > validates symbols%2C conids%2C fields%2C periods%2C and bar sizes before transport,line=80,column=6::AssertionError: promise resolved "[]" instead of rejecting%0A%0A- Expected:%0AError {%0A  "message": "rejected promise",%0A}%0A%0A+ Received:%0A[]%0A%0A ❯ tests/unit/market-data/ibkr-market-data-client.test.ts:80:6%0A%0A
```
