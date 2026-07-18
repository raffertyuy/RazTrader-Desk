import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";

async function update(path, transform) {
  const source = await readFile(path, "utf8");
  const next = transform(source);
  if (next !== source) await writeFile(path, next);
}

execFileSync(
  "git",
  ["fetch", "--no-tags", "--depth=1", "origin", "main:refs/remotes/origin/main"],
  { stdio: "ignore" },
);

const canonicalBackupSchema = execFileSync(
  "git",
  ["show", "origin/main:src/domain/backup/backup-schema.ts"],
  { encoding: "utf8" },
).replace('provider: z.literal("YAHOO")', 'provider: z.enum(["YAHOO", "IBKR", "FIXTURE"])');
await writeFile("src/domain/backup/backup-schema.ts", canonicalBackupSchema);

await update("specs/001-investor-watchlist-ledger/contracts/backup-v1.schema.json", (source) =>
  source.replace(
    '"provider": { "const": "YAHOO" }',
    '"provider": { "enum": ["YAHOO", "IBKR", "FIXTURE"] }',
  ),
);

await update("src/lib/client/contracts/market-data.ts", (source) => {
  let next = source
    .replace(
      'export type MarketDataProvider = "YAHOO" | "FIXTURE";',
      'export type MarketDataProvider = "YAHOO" | "IBKR" | "FIXTURE";',
    )
    .replace(
      '  | "RATE_LIMITED"',
      '  | "AUTHENTICATION_REQUIRED"\n  | "ENTITLEMENT_REQUIRED"\n  | "AMBIGUOUS_CONTRACT"\n  | "MAINTENANCE"\n  | "RATE_LIMITED"',
    );
  if (!next.includes("export interface ProviderFallbackDto")) {
    next = next.replace(
      "export interface CacheMetadataDto {",
      'export interface ProviderFallbackDto {\n  readonly attemptedProvider: MarketDataProvider;\n  readonly reasonCode: string;\n}\n\nexport interface CacheMetadataDto {',
    );
  }
  if (!next.includes("readonly fallback?: ProviderFallbackDto | null;")) {
    next = next.replace(
      "  readonly lastError: ProviderIssueDto | null;\n}",
      "  readonly lastError: ProviderIssueDto | null;\n  readonly fallback?: ProviderFallbackDto | null;\n}",
    );
  }
  return next;
});

await update("src/infrastructure/market-data/ibkr/ibkr-provider.ts", (source) => {
  const bindingImport =
    'import type { IbkrBindingStore } from "../../repositories/provider-binding-repository";';
  let seenBindingImport = false;
  const lines = source.split("\n").filter((line) => {
    if (line !== bindingImport) return true;
    if (seenBindingImport) return false;
    seenBindingImport = true;
    return true;
  });
  return lines.join("\n");
});

await update("src/infrastructure/market-data/ibkr/ibkr-market-data-client.ts", (source) =>
  source.replace("/^\\d{1,3}[dwm y]$/", "/^\\d{1,3}[dwmy]$/"),
);

await update("src/infrastructure/composition-root.ts", (source) => {
  let next = source;
  if (
    !next.includes(
      'import { ProviderBindingRepository } from "./repositories/provider-binding-repository";',
    )
  ) {
    next = next.replace(
      'import { PlanningRepository } from "./repositories/planning-repository";\n',
      'import { PlanningRepository } from "./repositories/planning-repository";\nimport { ProviderBindingRepository } from "./repositories/provider-binding-repository";\n',
    );
  }
  if (!next.includes("const providerBindings = new ProviderBindingRepository(database);")) {
    next = next.replace(
      "  const gatewayClient = new IbkrGatewayClient(config.ibkr);\n",
      "  const gatewayClient = new IbkrGatewayClient(config.ibkr);\n  const providerBindings = new ProviderBindingRepository(database);\n",
    );
  }
  if (!next.includes("bindings: providerBindings")) {
    next = next.replace(
      "  const ibkrProvider = new IbkrMarketDataProvider({\n    client: new IbkrMarketDataClient(config.ibkr),\n  });",
      "  const ibkrProvider = new IbkrMarketDataProvider({\n    client: new IbkrMarketDataClient(config.ibkr),\n    bindings: providerBindings,\n  });",
    );
  }
  return next;
});

const bindingTable = [
  "export const assetProviderBindings = sqliteTable(",
  '  "asset_provider_bindings",',
  "  {",
  '    id: text("id").primaryKey(),',
  '    assetId: text("asset_id")',
  "      .notNull()",
  '      .references(() => assets.id, { onDelete: "cascade" }),',
  '    provider: text("provider", { enum: marketProviders }).notNull(),',
  '    providerSymbol: text("provider_symbol").notNull(),',
  '    providerExternalId: text("provider_external_id"),',
  '    exchangeCode: text("exchange_code"),',
  '    currency: text("currency").notNull(),',
  '    status: text("status", { enum: providerBindingStatuses }).notNull(),',
  '    identityConfidence: text("identity_confidence", { enum: providerIdentityConfidences }).notNull(),',
  '    lastValidatedAtMs: integer("last_validated_at_ms"),',
  '    lastFailureCode: text("last_failure_code"),',
  '    createdAtMs: integer("created_at_ms").notNull(),',
  '    updatedAtMs: integer("updated_at_ms").notNull(),',
  "  },",
  "  (table) => [",
  '    uniqueIndex("asset_provider_bindings_asset_provider_unique").on(table.assetId, table.provider),',
  '    uniqueIndex("asset_provider_bindings_external_unique").on(table.provider, table.providerExternalId),',
  '    index("asset_provider_bindings_symbol_idx").on(',
  "      table.provider,",
  "      table.providerSymbol,",
  "      table.exchangeCode,",
  "      table.currency,",
  "    ),",
  '    check("asset_provider_bindings_id_uuid_check", canonicalUuid(table.id)),',
  '    check("asset_provider_bindings_provider_check", oneOf(table.provider, marketProviders)),',
  "    check(",
  '      "asset_provider_bindings_symbol_check",',
  "      sql`${bounded(table.providerSymbol, 32, false)}",
  "        AND ${table.providerSymbol} = upper(${table.providerSymbol})",
  "        AND ${table.providerSymbol} NOT GLOB '*[^A-Z0-9.^=_ -]*'`,",
  "    ),",
  "    check(",
  '      "asset_provider_bindings_external_id_check",',
  "      nullableBounded(table.providerExternalId, 128, false),",
  "    ),",
  '    check("asset_provider_bindings_exchange_check", nullableBounded(table.exchangeCode, 32, false)),',
  '    check("asset_provider_bindings_currency_check", currencyCode(table.currency)),',
  '    check("asset_provider_bindings_status_check", oneOf(table.status, providerBindingStatuses)),',
  "    check(",
  '      "asset_provider_bindings_confidence_check",',
  "      oneOf(table.identityConfidence, providerIdentityConfidences),",
  "    ),",
  "    check(",
  '      "asset_provider_bindings_failure_check",',
  "      nullableBounded(table.lastFailureCode, 100, false),",
  "    ),",
  "    check(",
  '      "asset_provider_bindings_timestamps_check",',
  "      sql`${table.createdAtMs} >= 0",
  "        AND ${table.updatedAtMs} >= ${table.createdAtMs}",
  "        AND (${table.lastValidatedAtMs} IS NULL OR ${table.lastValidatedAtMs} >= 0)`,",
  "    ),",
  "  ],",
  ");",
  "",
].join("\n");

await update("src/infrastructure/db/schema.ts", (source) => {
  let next = source;
  if (!next.includes("export const providerBindingStatuses")) {
    next = next.replace(
      'export const marketProviders = ["YAHOO", "IBKR", "FIXTURE"] as const;\n',
      'export const marketProviders = ["YAHOO", "IBKR", "FIXTURE"] as const;\nexport const providerBindingStatuses = ["RESOLVED", "AMBIGUOUS", "FAILED", "DISABLED"] as const;\nexport const providerIdentityConfidences = ["CONFIRMED", "PARTIAL"] as const;\n',
    );
  }
  if (!next.includes('export const assetProviderBindings = sqliteTable(')) {
    next = next.replace(
      "export const importBatches = sqliteTable(",
      `${bindingTable}export const importBatches = sqliteTable(`,
    );
  }
  return next;
});
