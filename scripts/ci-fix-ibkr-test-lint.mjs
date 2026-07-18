import { readFile, writeFile } from "node:fs/promises";

const path = "tests/unit/market-data/ibkr-provider.test.ts";
let source = await readFile(path, "utf8");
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
await writeFile(path, source);
