import { readFile, writeFile } from "node:fs/promises";

const replacements = [
  {
    path: "src/infrastructure/market-data/ibkr/ibkr-provider.ts",
    from: 'supportedCapabilities: ["SEARCH", "QUOTE", "CHART", "FX"],',
    to: 'supportedCapabilities: ["SEARCH", "QUOTE", "CHART", "FX"] as const,',
  },
  {
    path: "src/infrastructure/db/schema.ts",
    from: 'export const marketProviders = ["YAHOO", "FIXTURE"] as const;',
    to: 'export const assetProviders = ["YAHOO", "FIXTURE"] as const;\nexport const marketProviders = ["YAHOO", "IBKR", "FIXTURE"] as const;\nexport const providerBindingStatuses = ["RESOLVED", "AMBIGUOUS", "FAILED", "DISABLED"] as const;\nexport const providerIdentityConfidences = ["CONFIRMED", "PARTIAL"] as const;',
  },
  {
    path: "src/infrastructure/db/schema.ts",
    from: 'provider: text("provider", { enum: marketProviders }).notNull(),',
    to: 'provider: text("provider", { enum: assetProviders }).notNull(),',
  },
  {
    path: "src/infrastructure/db/schema.ts",
    from: 'check("assets_provider_check", oneOf(table.provider, marketProviders)),',
    to: 'check("assets_provider_check", oneOf(table.provider, assetProviders)),',
  },
  {
    path: "src/infrastructure/repositories/asset-repository.ts",
    from: 'import { assetTypes, enrichmentStatuses, marketProviders, metadataSources } from "../db/schema";',
    to: 'import { assetProviders, assetTypes, enrichmentStatuses, metadataSources } from "../db/schema";',
  },
  {
    path: "src/infrastructure/repositories/asset-repository.ts",
    from: 'export type AssetProvider = (typeof marketProviders)[number];',
    to: 'export type AssetProvider = (typeof assetProviders)[number];',
  },
  {
    path: "src/application/services/market-workspace-service.ts",
    from: "  ProviderItemResult,\n  ProviderNewsItem,",
    to: "  ProviderItemResult,\n  ProviderName,\n  ProviderNewsItem,",
  },
  {
    path: "src/application/services/market-workspace-service.ts",
    from: "function providerRef(asset: AssetRecord): ProviderAssetRef {\n  return { provider: asset.provider, providerSymbol: asset.providerSymbol };\n}",
    to: "function providerRef(asset: AssetRecord): ProviderAssetRef {\n  return {\n    provider: asset.provider,\n    providerId: asset.providerId,\n    providerSymbol: asset.providerSymbol,\n  };\n}",
  },
  {
    path: "src/application/services/market-workspace-service.ts",
    from: '    readonly provider: "YAHOO" | "FIXTURE";',
    to: "    readonly provider: ProviderName;",
  },
  {
    path: "src/application/services/market-workspace-service.ts",
    from: "      providerId: null,",
    to: "      providerId: candidate.providerId ?? null,",
  },
  {
    path: "src/domain/backup/ai-context-schema.ts",
    from: 'provider: z.enum(["YAHOO", "FIXTURE"]),',
    to: 'provider: z.enum(["YAHOO", "IBKR", "FIXTURE"]),',
  },
  {
    path: "src/infrastructure/ai/sqlite-ai-context-reader.ts",
    from: 'import type { ProviderNewsItem } from "@/domain/market-data/types";',
    to: 'import type { ProviderName, ProviderNewsItem } from "@/domain/market-data/types";',
  },
  {
    path: "src/infrastructure/ai/sqlite-ai-context-reader.ts",
    from: '  readonly provider: "YAHOO" | "FIXTURE";',
    to: "  readonly provider: ProviderName;",
  },
];

const bindingTable = `export const assetProviderBindings = sqliteTable(
  "asset_provider_bindings",
  {
    id: text("id").primaryKey(),
    assetId: text("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    provider: text("provider", { enum: marketProviders }).notNull(),
    providerSymbol: text("provider_symbol").notNull(),
    providerExternalId: text("provider_external_id"),
    exchangeCode: text("exchange_code"),
    currency: text("currency").notNull(),
    status: text("status", { enum: providerBindingStatuses }).notNull(),
    identityConfidence: text("identity_confidence", { enum: providerIdentityConfidences }).notNull(),
    lastValidatedAtMs: integer("last_validated_at_ms"),
    lastFailureCode: text("last_failure_code"),
    createdAtMs: integer("created_at_ms").notNull(),
    updatedAtMs: integer("updated_at_ms").notNull(),
  },
  (table) => [
    uniqueIndex("asset_provider_bindings_asset_provider_unique").on(table.assetId, table.provider),
    uniqueIndex("asset_provider_bindings_external_unique").on(
      table.provider,
      table.providerExternalId,
    ),
    index("asset_provider_bindings_symbol_idx").on(
      table.provider,
      table.providerSymbol,
      table.exchangeCode,
      table.currency,
    ),
    check("asset_provider_bindings_id_uuid_check", canonicalUuid(table.id)),
    check("asset_provider_bindings_provider_check", oneOf(table.provider, marketProviders)),
    check(
      "asset_provider_bindings_symbol_check",
      sql\`${bounded(table.providerSymbol, 32, false)}
        AND \${table.providerSymbol} = upper(\${table.providerSymbol})
        AND \${table.providerSymbol} NOT GLOB '*[^A-Z0-9.^=_ -]*'\`,
    ),
    check(
      "asset_provider_bindings_external_id_check",
      nullableBounded(table.providerExternalId, 128, false),
    ),
    check("asset_provider_bindings_exchange_check", nullableBounded(table.exchangeCode, 32, false)),
    check("asset_provider_bindings_currency_check", currencyCode(table.currency)),
    check("asset_provider_bindings_status_check", oneOf(table.status, providerBindingStatuses)),
    check(
      "asset_provider_bindings_confidence_check",
      oneOf(table.identityConfidence, providerIdentityConfidences),
    ),
    check(
      "asset_provider_bindings_failure_check",
      nullableBounded(table.lastFailureCode, 100, false),
    ),
    check(
      "asset_provider_bindings_timestamps_check",
      sql\`\${table.createdAtMs} >= 0
        AND \${table.updatedAtMs} >= \${table.createdAtMs}
        AND (\${table.lastValidatedAtMs} IS NULL OR \${table.lastValidatedAtMs} >= 0)\`,
    ),
  ],
);

`;

for (const replacement of replacements) {
  const source = await readFile(replacement.path, "utf8");
  if (!source.includes(replacement.from)) {
    if (source.includes(replacement.to)) continue;
    throw new Error(`Expected source not found in ${replacement.path}: ${replacement.from}`);
  }
  await writeFile(replacement.path, source.replaceAll(replacement.from, replacement.to));
}

const schemaPath = "src/infrastructure/db/schema.ts";
const schema = await readFile(schemaPath, "utf8");
if (!schema.includes('export const assetProviderBindings = sqliteTable(')) {
  const marker = "export const importBatches = sqliteTable(";
  if (!schema.includes(marker)) throw new Error("Could not find importBatches schema marker");
  await writeFile(schemaPath, schema.replace(marker, `${bindingTable}${marker}`));
}
