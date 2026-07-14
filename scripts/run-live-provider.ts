import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export async function main(): Promise<number> {
  const vitest = resolve(process.cwd(), "node_modules", "vitest", "vitest.mjs");
  return await new Promise<number>((resolveExit) => {
    const child = spawn(process.execPath, [vitest, "run", "--project", "live-provider"], {
      cwd: process.cwd(),
      env: { ...process.env, RAZ_RUN_LIVE_PROVIDER: "1" },
      stdio: "inherit",
      windowsHide: true,
    });
    child.once("error", () => resolveExit(1));
    child.once("exit", (code) => resolveExit(code ?? 1));
  });
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  process.exitCode = await main();
}
