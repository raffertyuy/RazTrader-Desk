import { rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { delimiter, dirname, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const runtimeServerPolicyErrorPatterns = [
  /eval\(\) is not supported/iu,
  /content security policy[^\r\n]*(?:blocked|refused|unsafe-eval|violation)/iu,
] as const;

export function assertRuntimeServerLogs(output: string): void {
  if (runtimeServerPolicyErrorPatterns.some((pattern) => pattern.test(output))) {
    throw new Error("Development server emitted a Content Security Policy error.");
  }
}

export function sanitizeRuntimeTestOutput(output: string): string {
  return output
    .split(/\r?\n/u)
    .filter((line) => !line.includes("[WebServer]"))
    .join("\n")
    .trim();
}

function run(
  command: string,
  args: readonly string[],
  environment = process.env,
  inspectServerLogs = false,
): void {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    env: environment,
    encoding: "utf8",
    stdio: inspectServerLogs ? "pipe" : "inherit",
  });

  if (inspectServerLogs) {
    const stdout = result.stdout ?? "";
    const stderr = result.stderr ?? "";
    const capturedOutput = `${stdout}\n${stderr}`;
    assertRuntimeServerLogs(capturedOutput);
    const publicOutput = sanitizeRuntimeTestOutput(capturedOutput);
    if (publicOutput !== "") process.stdout.write(`${publicOutput}\n`);
  }

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Child process failed with exit code ${result.status ?? 1}.`);
  }
}

const require = createRequire(import.meta.url);
type Suite = "e2e" | "runtime";

function isSuite(value: string | undefined): value is Suite {
  return value === "e2e" || value === "runtime";
}

function projectArguments(projects: readonly string[]): string[] {
  return projects.map((project) => `--project=${project}`);
}

function hasExplicitProject(args: readonly string[]): boolean {
  return args.some((argument) => argument === "--project" || argument.startsWith("--project="));
}

export async function main(): Promise<void> {
  const suiteArgument = process.argv[2];
  const suite: Suite = isSuite(suiteArgument) ? suiteArgument : "e2e";
  const forwardedArguments = process.argv.slice(isSuite(suiteArgument) ? 3 : 2);
  const uniqueDirectory = `.data/e2e-${suite}-${process.pid}`;
  const uniquePort = process.env.RAZ_E2E_PORT ?? String(32_000 + (process.pid % 10_000));
  const pathKey = Object.keys(process.env).find((key) => key.toLowerCase() === "path") ?? "PATH";
  const activeNodePath = [dirname(process.execPath), process.env[pathKey]]
    .filter((part): part is string => typeof part === "string" && part !== "")
    .join(delimiter);
  const absoluteDirectory = resolve(uniqueDirectory);
  const allowedRoot = `${resolve(".data")}${sep}`;
  if (!absoluteDirectory.startsWith(allowedRoot)) {
    throw new Error("Refusing to manage an E2E data directory outside .data.");
  }

  await rm(absoluteDirectory, { recursive: true, force: true });
  try {
    const testEnvironment = {
      ...process.env,
      RAZ_E2E_PRODUCTION: suite === "runtime" ? "false" : "true",
      RAZ_E2E_REFERENCE: "true",
      RAZ_E2E_PORT: uniquePort,
      RAZ_E2E_DATA_DIR: uniqueDirectory,
      RAZ_DATA_DIR: uniqueDirectory,
      DATABASE_URL: `file:./${uniqueDirectory.replaceAll("\\", "/")}/raz-trader.sqlite`,
      [pathKey]: activeNodePath,
    };
    run(
      process.execPath,
      [require.resolve("tsx/cli"), resolve("scripts/migrate.ts")],
      testEnvironment,
    );
    if (suite !== "runtime") {
      run(process.execPath, [require.resolve("next/dist/bin/next"), "build"]);
    }
    const defaultProjects = suite === "runtime" ? ["runtime-chromium"] : ["desktop-chromium"];
    const projects = hasExplicitProject(forwardedArguments)
      ? []
      : projectArguments(defaultProjects);
    const testFiles = suite === "runtime" ? ["tests/e2e/runtime-security.spec.ts"] : [];
    run(
      process.execPath,
      [
        require.resolve("@playwright/test/cli"),
        "test",
        ...projects,
        ...testFiles,
        ...forwardedArguments,
      ],
      testEnvironment,
      suite === "runtime",
    );
  } finally {
    await rm(absoluteDirectory, { recursive: true, force: true });
  }
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  await main();
}
