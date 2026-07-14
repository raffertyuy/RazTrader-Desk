import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const scripts = ["format:check", "lint", "typecheck", "test", "build"] as const;

export function main(): void {
  const npmCli = process.env.npm_execpath;
  if (!npmCli)
    throw new Error("npm_execpath is required; run verification through npm run verify.");

  for (const script of scripts) {
    const result = spawnSync(process.execPath, [npmCli, "run", script], {
      stdio: "inherit",
    });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main();
}
