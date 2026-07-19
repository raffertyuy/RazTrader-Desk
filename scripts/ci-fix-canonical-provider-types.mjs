import { readFile, writeFile } from "node:fs/promises";

async function update(path, transform) {
  const source = await readFile(path, "utf8");
  const next = transform(source);
  if (next !== source) await writeFile(path, next);
}

await update("src/application/services/market-workspace-service.ts", (source) =>
  source
    .replace("    readonly provider: ProviderName;", '    readonly provider: "YAHOO" | "FIXTURE";')
    .replace("  ProviderName,\n", ""),
);

await update("src/application/services/user-domain-dtos.ts", (source) =>
  source
    .replaceAll("readonly provider: ProviderName;", 'readonly provider: "YAHOO" | "FIXTURE";')
    .replace("  ProviderName,\n", ""),
);
