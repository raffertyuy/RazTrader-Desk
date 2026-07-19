import { readFile, writeFile } from "node:fs/promises";

const path = "src/infrastructure/composition-root.ts";
let source = await readFile(path, "utf8");
const from = `    case "ibkr":
      return providers.ibkr;
    case "hybrid":
      return providers.hybrid;`;
const to = `    case "ibkr":
      return config.ibkr.enabled ? providers.ibkr : new OfflineMarketDataProvider();
    case "hybrid":
      return config.ibkr.enabled ? providers.hybrid : providers.yahoo;`;
if (!source.includes(to)) {
  if (!source.includes(from)) {
    throw new Error("Expected IBKR provider selection source was not found.");
  }
  source = source.replace(from, to);
  await writeFile(path, source);
}
