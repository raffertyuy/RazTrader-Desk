import { readFile, writeFile } from "node:fs/promises";

const testPath = "tests/unit/market-data/ibkr-provider.test.ts";
let source = await readFile(testPath, "utf8");
source = source
  .replace(
    'import {\n  MarketDataProviderError,\n  type MarketDataProvider,\n} from "@/application/ports/market-data-provider";',
    'import type { MarketDataProvider } from "@/application/ports/market-data-provider";',
  )
  .replace('  ChartRequest,\n', "")
  .replace('  NormalizedChart,\n', "")
  .replace('  ProviderFailure,\n', "")
  .replace('  ProviderItemResult,\n', "")
  .replace(
    /\nfunction failure\(code: ProviderFailure\["code"\]\): ProviderFailure \{[\s\S]*?\n\}\n\nfunction capabilities/,
    "\nfunction capabilities",
  );
await writeFile(testPath, source);

const clientPath = "src/infrastructure/market-data/ibkr/ibkr-market-data-client.ts";
source = await readFile(clientPath, "utf8");
source = source.replace(
  "    if (!SYMBOL_PATTERN.test(normalized)) {",
  "    if (\n      !SYMBOL_PATTERN.test(normalized) ||\n      normalized.includes(\"..\") ||\n      normalized.startsWith(\"/\") ||\n      normalized.endsWith(\"/\") ||\n      normalized.includes(\"//\")\n    ) {",
);
await writeFile(clientPath, source);
