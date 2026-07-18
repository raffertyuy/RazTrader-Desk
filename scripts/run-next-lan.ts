import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

import { main as warnLan } from "./warn-lan";

const mode = process.argv[2];
if (mode !== "dev" && mode !== "start") {
  console.error("Usage: tsx scripts/run-next-lan.ts <dev|start>");
  process.exit(2);
}

warnLan();

const nextBin = resolve("node_modules", "next", "dist", "bin", "next");
const result = spawnSync(
  process.execPath,
  [nextBin, mode, "--hostname", "0.0.0.0", "--port", "3000"],
  {
    stdio: "inherit",
    env: { ...process.env, RAZ_LAN_MODE: "true" },
  },
);

if (result.error !== undefined) throw result.error;
process.exit(result.status ?? 1);
