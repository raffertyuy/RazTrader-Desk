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
    to: 'export const marketProviders = ["YAHOO", "IBKR", "FIXTURE"] as const;',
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
];

for (const replacement of replacements) {
  const source = await readFile(replacement.path, "utf8");
  if (source.includes(replacement.to)) continue;
  if (!source.includes(replacement.from)) {
    throw new Error(`Expected source not found in ${replacement.path}: ${replacement.from}`);
  }
  await writeFile(replacement.path, source.replace(replacement.from, replacement.to));
}
