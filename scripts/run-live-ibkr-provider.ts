import { spawnSync } from "node:child_process";

if (process.env.RAZ_RUN_LIVE_IBKR !== "1") {
  console.error(
    "Refusing to run the live IBKR smoke without RAZ_RUN_LIVE_IBKR=1. Start and authenticate Client Portal Gateway locally first.",
  );
  process.exit(2);
}

const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const result = spawnSync(
  npmCommand,
  [
    "exec",
    "--",
    "vitest",
    "run",
    "--project",
    "live-provider",
    "tests/live/ibkr-provider.live.test.ts",
  ],
  {
    stdio: "inherit",
    env: process.env,
  },
);

if (result.error !== undefined) {
  throw result.error;
}
process.exit(result.status ?? 1);
