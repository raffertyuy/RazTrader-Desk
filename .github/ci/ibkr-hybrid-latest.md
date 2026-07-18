# IBKR Hybrid CI — FAIL

- Commit tested: `1ddb88742daee320b2bc0ca628618e5c12fa50b7`
- Last stage: `npm run verify`
- Node: `v24.18.0`

```text
[90msrc/features/import/use-import-workflow.ts[39m 12ms (unchanged)
[90msrc/features/ledger/ledger-audit-panel.tsx[39m 4ms (unchanged)
[90msrc/features/ledger/ledger-confirmation-dialog.tsx[39m 5ms (unchanged)
[90msrc/features/ledger/ledger-event-drawer.tsx[39m 21ms (unchanged)
[90msrc/features/ledger/ledger-table.tsx[39m 17ms (unchanged)
[90msrc/features/ledger/ledger.module.css[39m 15ms (unchanged)
[90msrc/features/ledger/use-ledger.ts[39m 14ms (unchanged)
[90msrc/features/market-data/change-value.tsx[39m 5ms (unchanged)
[90msrc/features/market-data/extended-session.tsx[39m 5ms (unchanged)
[90msrc/features/market-data/market-data-values.module.css[39m 5ms (unchanged)
[90msrc/features/market-data/money-value.tsx[39m 4ms (unchanged)
[90msrc/features/market-data/presentation-context.tsx[39m 8ms (unchanged)
[90msrc/features/market-data/provenance.module.css[39m 7ms (unchanged)
[90msrc/features/market-data/provenance.tsx[39m 19ms (unchanged)
[90msrc/features/planning/planning-editors.tsx[39m 49ms (unchanged)
[90msrc/features/planning/planning.module.css[39m 12ms (unchanged)
[90msrc/features/planning/targets-table.tsx[39m 19ms (unchanged)
[90msrc/features/planning/thesis-panel.tsx[39m 4ms (unchanged)
[90msrc/features/planning/use-position-plan.ts[39m 7ms (unchanged)
[90msrc/features/portfolio/currency-breakdown.tsx[39m 6ms (unchanged)
[90msrc/features/portfolio/portfolio-summary-strip.tsx[39m 4ms (unchanged)
[90msrc/features/portfolio/portfolio-workspace.module.css[39m 18ms (unchanged)
[90msrc/features/portfolio/portfolio-workspace.tsx[39m 4ms (unchanged)
[90msrc/features/portfolio/position-rail.tsx[39m 6ms (unchanged)
[90msrc/features/portfolio/position-workspace.module.css[39m 9ms (unchanged)
[90msrc/features/portfolio/position-workspace.tsx[39m 11ms (unchanged)
[90msrc/features/portfolio/positions-table.tsx[39m 8ms (unchanged)
[90msrc/features/portfolio/use-portfolio.ts[39m 3ms (unchanged)
[90msrc/features/portfolio/use-position.ts[39m 6ms (unchanged)
[90msrc/features/preferences/settings-drawer.module.css[39m 3ms (unchanged)
[90msrc/features/preferences/settings-drawer.tsx[39m 25ms (unchanged)
[90msrc/features/preferences/theme-provider.tsx[39m 6ms (unchanged)
[90msrc/features/preferences/use-preferences.ts[39m 5ms (unchanged)
[90msrc/features/README.md[39m 2ms (unchanged)
[90msrc/features/research/analyst-earnings-panel.tsx[39m 5ms (unchanged)
[90msrc/features/research/asset-research-workspace.tsx[39m 8ms (unchanged)
[90msrc/features/research/chart/chart-toolbar.tsx[39m 6ms (unchanged)
[90msrc/features/research/chart/chart-values-table.tsx[39m 3ms (unchanged)
[90msrc/features/research/chart/financial-chart.tsx[39m 61ms (unchanged)
[90msrc/features/research/dividend-panel.tsx[39m 6ms (unchanged)
[90msrc/features/research/fundamentals-panel.tsx[39m 9ms (unchanged)
[90msrc/features/research/news-panel.tsx[39m 5ms (unchanged)
[90msrc/features/research/research-workspace.module.css[39m 23ms (unchanged)
[90msrc/features/research/use-asset-research.ts[39m 55ms (unchanged)
[90msrc/features/watchlist/asset-resolver-dialog.tsx[39m 17ms (unchanged)
[90msrc/features/watchlist/asset-search-dialog.tsx[39m 2ms (unchanged)
[90msrc/features/watchlist/global-asset-search.module.css[39m 4ms (unchanged)
[90msrc/features/watchlist/global-asset-search.tsx[39m 13ms (unchanged)
[90msrc/features/watchlist/use-watchlist.ts[39m 4ms (unchanged)
[90msrc/features/watchlist/watchlist-rail.tsx[39m 4ms (unchanged)
[90msrc/features/watchlist/watchlist-table.tsx[39m 9ms (unchanged)
[90msrc/features/watchlist/watchlist-workspace.module.css[39m 8ms (unchanged)
[90msrc/features/watchlist/watchlist-workspace.tsx[39m 13ms (unchanged)
[90msrc/infrastructure/ai/sqlite-ai-context-reader.ts[39m 22ms (unchanged)
[90msrc/infrastructure/cache/market-cache-repository.ts[39m 16ms (unchanged)
[90msrc/infrastructure/composition-root.ts[39m 20ms (unchanged)
[90msrc/infrastructure/db/client.ts[39m 25ms (unchanged)
[90msrc/infrastructure/db/index.ts[39m 1ms (unchanged)
[90msrc/infrastructure/db/migrations.ts[39m 3ms (unchanged)
[90msrc/infrastructure/db/online-backup.ts[39m 11ms (unchanged)
[90msrc/infrastructure/db/schema.ts[39m 69ms (unchanged)
[90msrc/infrastructure/market-data/fixtures/fixture-provider.ts[39m 16ms (unchanged)
[90msrc/infrastructure/market-data/ibkr/hybrid-provider.ts[39m 13ms (unchanged)
[90msrc/infrastructure/market-data/ibkr/ibkr-gateway-client.ts[39m 17ms (unchanged)
[90msrc/infrastructure/market-data/ibkr/ibkr-market-data-client.ts[39m 23ms (unchanged)
[90msrc/infrastructure/market-data/ibkr/ibkr-provider.ts[39m 72ms (unchanged)
[90msrc/infrastructure/market-data/offline-provider.ts[39m 4ms (unchanged)
[90msrc/infrastructure/market-data/sqlite-quote-reader.ts[39m 11ms (unchanged)
[90msrc/infrastructure/market-data/yahoo/yahoo-normalizer.ts[39m 60ms (unchanged)
[90msrc/infrastructure/market-data/yahoo/yahoo-provider.ts[39m 28ms (unchanged)
[90msrc/infrastructure/repositories/asset-repository.ts[39m 22ms (unchanged)
[90msrc/infrastructure/repositories/backup-repository.ts[39m 46ms (unchanged)
[90msrc/infrastructure/repositories/database-repository.ts[39m 3ms (unchanged)
[90msrc/infrastructure/repositories/idempotency-repository.ts[39m 16ms (unchanged)
[90msrc/infrastructure/repositories/import-repository.ts[39m 31ms (unchanged)
[90msrc/infrastructure/repositories/ledger-repository.ts[39m 26ms (unchanged)
[90msrc/infrastructure/repositories/planning-repository.ts[39m 22ms (unchanged)
[90msrc/infrastructure/repositories/preferences-repository.ts[39m 9ms (unchanged)
[90msrc/infrastructure/repositories/watchlist-repository.ts[39m 17ms (unchanged)
[90msrc/lib/api/errors.ts[39m 5ms (unchanged)
[90msrc/lib/api/responses.ts[39m 9ms (unchanged)
[90msrc/lib/client/api.ts[39m 6ms (unchanged)
[90msrc/lib/client/contracts/backups.ts[39m 1ms (unchanged)
[90msrc/lib/client/contracts/imports.ts[39m 3ms (unchanged)
[90msrc/lib/client/contracts/market-data.ts[39m 17ms (unchanged)
[90msrc/lib/client/contracts/planning.ts[39m 2ms (unchanged)
[90msrc/lib/client/contracts/portfolio.ts[39m 8ms (unchanged)
[90msrc/lib/client/contracts/preferences.ts[39m 2ms (unchanged)
[90msrc/lib/config/env.ts[39m 14ms (unchanged)
[90msrc/lib/security/markdown-policy.ts[39m 2ms (unchanged)
[90msrc/lib/security/requests.ts[39m 7ms (unchanged)
[90msrc/lib/security/urls.ts[39m 3ms (unchanged)
[90msrc/lib/time/index.ts[39m 5ms (unchanged)
[90msrc/styles/base.css[39m 9ms (unchanged)
[90msrc/styles/README.md[39m 6ms (unchanged)
[90msrc/styles/tokens.css[39m 9ms (unchanged)
[90mtests/e2e/asset-detail.spec.ts[39m 7ms (unchanged)
[90mtests/e2e/backup-restore.spec.ts[39m 12ms (unchanged)
[90mtests/e2e/bulk-import.spec.ts[39m 18ms (unchanged)
[90mtests/e2e/multi-currency-portfolio.spec.ts[39m 10ms (unchanged)
[90mtests/e2e/portfolio-ledger.spec.ts[39m 18ms (unchanged)
[90mtests/e2e/provider-outage.spec.ts[39m 7ms (unchanged)
[90mtests/e2e/runtime-security.spec.ts[39m 5ms (unchanged)
[90mtests/e2e/support/functional-app-fixture.ts[39m 56ms (unchanged)
[90mtests/e2e/support/local-app-fixture.ts[39m 15ms (unchanged)
[90mtests/e2e/watchlist.spec.ts[39m 17ms (unchanged)
[90mtests/fixtures/imports/README.md[39m 1ms (unchanged)
[90mtests/fixtures/market-data/README.md[39m 2ms (unchanged)
[90mtests/fixtures/market-data/recorded-market-data.ts[39m 15ms (unchanged)
[90mtests/fixtures/README.md[39m 2ms (unchanged)
[90mtests/integration/ai/context-export.test.ts[39m 5ms (unchanged)
[90mtests/integration/ai/sqlite-context-reader.test.ts[39m 12ms (unchanged)
[90mtests/integration/api/asset-routes.test.ts[39m 15ms (unchanged)
[90mtests/integration/api/backup-context-routes.test.ts[39m 7ms (unchanged)
[90mtests/integration/api/import-routes.test.ts[39m 8ms (unchanged)
[90mtests/integration/api/security-boundaries.test.ts[39m 9ms (unchanged)
[90mtests/integration/api/user-domain-routes.test.ts[39m 19ms (unchanged)
[90mtests/integration/backup/backup-repository.test.ts[39m 11ms (unchanged)
[90mtests/integration/backup/backup-service.test.ts[39m 8ms (unchanged)
[90mtests/integration/backup/online-backup.test.ts[39m 3ms (unchanged)
[90mtests/integration/cache/market-cache-repository.test.ts[39m 5ms (unchanged)
[90mtests/integration/db/database-repository.test.ts[39m 3ms (unchanged)
[90mtests/integration/db/idempotency-repository.test.ts[39m 13ms (unchanged)
[90mtests/integration/db/migrations.test.ts[39m 11ms (unchanged)
[90mtests/integration/db/schema-constraints.test.ts[39m 13ms (unchanged)
[90mtests/integration/db/test-database.ts[39m 4ms (unchanged)
[90mtests/integration/imports/import-modes.test.ts[39m 17ms (unchanged)
[90mtests/integration/imports/import-services.test.ts[39m 24ms (unchanged)
[90mtests/integration/imports/import-test-harness.ts[39m 12ms (unchanged)
[90mtests/integration/imports/sample-import.test.ts[39m 13ms (unchanged)
[90mtests/integration/market-data/asset-detail-service.test.ts[39m 6ms (unchanged)
[90mtests/integration/market-data/converted-portfolio-service.test.ts[39m 9ms (unchanged)
[90mtests/integration/market-data/in-memory-market-cache.ts[39m 6ms (unchanged)
[90mtests/integration/market-data/sqlite-quote-reader.test.ts[39m 12ms (unchanged)
[90mtests/integration/repositories/import.test.ts[39m 14ms (unchanged)
[90mtests/integration/repositories/ledger.test.ts[39m 12ms (unchanged)
[90mtests/integration/repositories/watchlist.test.ts[39m 16ms (unchanged)
[90mtests/live/yahoo-provider.live.test.ts[39m 4ms (unchanged)
[90mtests/setup/component.ts[39m 40ms (unchanged)
[90mtests/setup/vitest.ts[39m 4ms (unchanged)
[90mtests/unit/accounting/accounting-regression.test.ts[39m 11ms (unchanged)
[90mtests/unit/accounting/ledger-projector.test.ts[39m 19ms (unchanged)
[90mtests/unit/accounting/ledger-validation.test.ts[39m 8ms (unchanged)
[90mtests/unit/application/watchlist-service.test.ts[39m 13ms (unchanged)
[90mtests/unit/backup/backup-schema.test.ts[39m 34ms (unchanged)
[90mtests/unit/components/async-region.test.tsx[39m 10ms (unchanged)
[90mtests/unit/components/legacy-pwa-cleanup.test.ts[39m 23ms (unchanged)
[90mtests/unit/components/market-data-values.test.tsx[39m 10ms (unchanged)
[90mtests/unit/components/safe-markdown.test.tsx[39m 3ms (unchanged)
[90mtests/unit/currency/fx-conversion.test.ts[39m 4ms (unchanged)
[90mtests/unit/currency/portfolio-aggregation.test.ts[39m 5ms (unchanged)
[90mtests/unit/domain/assets/symbols.test.ts[39m 2ms (unchanged)
[90mtests/unit/domain/decimal.test.ts[39m 4ms (unchanged)
[90mtests/unit/domain/market-data/analysis.test.ts[39m 2ms (unchanged)
[90mtests/unit/domain/schemas.test.ts[39m 2ms (unchanged)
[90mtests/unit/imports/csv-parser.test.ts[39m 6ms (unchanged)
[90mtests/unit/imports/import-limits.test.ts[39m 6ms (unchanged)
[90mtests/unit/imports/import-preview.test.ts[39m 13ms (unchanged)
[90mtests/unit/indicators/technical-indicators.test.ts[39m 7ms (unchanged)
[90mtests/unit/lib/client-api.test.ts[39m 15ms (unchanged)
[90mtests/unit/lib/config.test.ts[39m 10ms (unchanged)
[90mtests/unit/lib/time.test.ts[39m 6ms (unchanged)
[90mtests/unit/market-data/cache-policy.test.ts[39m 15ms (unchanged)
[90mtests/unit/market-data/fx-service.test.ts[39m 5ms (unchanged)
[90mtests/unit/market-data/ibkr-gateway-client.test.ts[39m 11ms (unchanged)
[90mtests/unit/market-data/news-normalization.test.ts[39m 4ms (unchanged)
[90mtests/unit/market-data/provider-contract.test.ts[39m 12ms (unchanged)
[90mtests/unit/market-data/yahoo-normalizer.test.ts[39m 8ms (unchanged)
[90mtests/unit/market-data/yahoo-provider.test.ts[39m 13ms (unchanged)
[90mtests/unit/scripts/local-runtime.test.ts[39m 3ms (unchanged)
[90mtests/unit/security/desktop-client-boundaries.test.ts[39m 7ms (unchanged)
[90mtests/unit/security/markdown-policy.test.ts[39m 2ms (unchanged)
[90mtests/unit/security/runtime-headers.test.ts[39m 4ms (unchanged)
[90mtests/unit/security/urls.test.ts[39m 2ms (unchanged)
[90mtsconfig.json[39m 2ms (unchanged)
[90mvitest.config.ts[39m 3ms (unchanged)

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

src/infrastructure/ai/sqlite-ai-context-reader.ts(103,48): error TS2345: Argument of type 'AssetWrite' is not assignable to parameter of type 'AssetRecordLike'.
  Types of property 'provider' are incompatible.
    Type '"YAHOO" | "IBKR" | "FIXTURE"' is not assignable to type '"YAHOO" | "FIXTURE"'.
      Type '"IBKR"' is not assignable to type '"YAHOO" | "FIXTURE"'.
src/infrastructure/composition-root.ts(168,5): error TS2322: Type 'AssetRepository' is not assignable to type 'WatchlistAssetPort'.
  The types returned by 'findById(...)' are incompatible between these types.
    Type 'AssetWrite | null' is not assignable to type 'AssetRecordLike | null'.
      Type 'AssetWrite' is not assignable to type 'AssetRecordLike'.
        Types of property 'provider' are incompatible.
          Type '"YAHOO" | "IBKR" | "FIXTURE"' is not assignable to type '"YAHOO" | "FIXTURE"'.
            Type '"IBKR"' is not assignable to type '"YAHOO" | "FIXTURE"'.
src/infrastructure/composition-root.ts(170,5): error TS2322: Type 'WatchlistRepository' is not assignable to type 'WatchlistRepositoryPort'.
  The types returned by 'list()' are incompatible between these types.
    Type 'readonly WatchlistEntry[]' is not assignable to type 'readonly WatchlistEntryRecord[]'.
      Type 'WatchlistEntry' is not assignable to type 'WatchlistEntryRecord'.
        The types of 'asset.provider' are incompatible between these types.
          Type '"YAHOO" | "IBKR" | "FIXTURE"' is not assignable to type '"YAHOO" | "FIXTURE"'.
            Type '"IBKR"' is not assignable to type '"YAHOO" | "FIXTURE"'.
src/infrastructure/composition-root.ts(173,5): error TS2322: Type 'AssetRepository' is not assignable to type 'PortfolioAssetPort'.
  The types returned by 'findById(...)' are incompatible between these types.
    Type 'AssetWrite | null' is not assignable to type 'AssetRecordLike | null'.
      Type 'AssetWrite' is not assignable to type 'AssetRecordLike'.
        Types of property 'provider' are incompatible.
          Type '"YAHOO" | "IBKR" | "FIXTURE"' is not assignable to type '"YAHOO" | "FIXTURE"'.
            Type '"IBKR"' is not assignable to type '"YAHOO" | "FIXTURE"'.
src/infrastructure/composition-root.ts(181,5): error TS2322: Type 'AssetRepository' is not assignable to type '{ findById(id: string): AssetRecordLike | null; }'.
  The types returned by 'findById(...)' are incompatible between these types.
    Type 'AssetWrite | null' is not assignable to type 'AssetRecordLike | null'.
      Type 'AssetWrite' is not assignable to type 'AssetRecordLike'.
        Types of property 'provider' are incompatible.
          Type '"YAHOO" | "IBKR" | "FIXTURE"' is not assignable to type '"YAHOO" | "FIXTURE"'.
            Type '"IBKR"' is not assignable to type '"YAHOO" | "FIXTURE"'.
src/infrastructure/composition-root.ts(189,5): error TS2322: Type 'AssetRepository' is not assignable to type '{ findById(id: string): AssetRecordLike | null; }'.
  The types returned by 'findById(...)' are incompatible between these types.
    Type 'AssetWrite | null' is not assignable to type 'AssetRecordLike | null'.
      Type 'AssetWrite' is not assignable to type 'AssetRecordLike'.
        Types of property 'provider' are incompatible.
          Type '"YAHOO" | "IBKR" | "FIXTURE"' is not assignable to type '"YAHOO" | "FIXTURE"'.
            Type '"IBKR"' is not assignable to type '"YAHOO" | "FIXTURE"'.
```
