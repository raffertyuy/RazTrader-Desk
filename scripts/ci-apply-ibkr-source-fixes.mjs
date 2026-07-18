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

for (const replacement of replacements) {
  const source = await readFile(replacement.path, "utf8");
  if (!source.includes(replacement.from)) {
    if (source.includes(replacement.to)) continue;
    throw new Error(`Expected source not found in ${replacement.path}: ${replacement.from}`);
  }
  await writeFile(replacement.path, source.replaceAll(replacement.from, replacement.to));
}
