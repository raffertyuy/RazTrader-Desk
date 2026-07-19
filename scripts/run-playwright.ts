import { rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { delimiter, dirname, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { spawn, type ChildProcess } from "node:child_process";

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

const MAX_CAPTURED_OUTPUT_CHARACTERS = 4 * 1_024 * 1_024;
const managedDirectoryRemovalOptions = {
  recursive: true,
  force: true,
  maxRetries: 8,
  retryDelay: 100,
} as const;

function appendBounded(current: string, chunk: string): string {
  const combined = current + chunk;
  return combined.length <= MAX_CAPTURED_OUTPUT_CHARACTERS
    ? combined
    : combined.slice(-MAX_CAPTURED_OUTPUT_CHARACTERS);
}

async function run(
  command: string,
  args: readonly string[],
  environment = process.env,
  inspectServerLogs = false,
): Promise<void> {
  const child = spawn(command, args, {
    cwd: process.cwd(),
    env: environment,
    stdio: inspectServerLogs ? ["ignore", "pipe", "pipe"] : "inherit",
    windowsHide: true,
  });
  let stdout = "";
  let stderr = "";
  if (inspectServerLogs) {
    child.stdout?.setEncoding("utf8");
    child.stderr?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      stdout = appendBounded(stdout, chunk);
    });
    child.stderr?.on("data", (chunk: string) => {
      stderr = appendBounded(stderr, chunk);
    });
  }

  const result = await new Promise<{
    readonly code: number | null;
    readonly signal: string | null;
  }>((resolveResult, reject) => {
    child.once("error", reject);
    child.once("close", (code, signal) => {
      resolveResult({ code, signal });
    });
  });

  if (inspectServerLogs) {
    const capturedOutput = `${stdout}\n${stderr}`;
    assertRuntimeServerLogs(capturedOutput);
    const publicOutput = sanitizeRuntimeTestOutput(capturedOutput);
    if (publicOutput !== "") process.stdout.write(`${publicOutput}\n`);
    child.stdout?.destroy();
    child.stderr?.destroy();
  }

  if (result.code !== 0) {
    throw new Error(
      result.signal === null
        ? `Child process failed with exit code ${result.code ?? 1}.`
        : `Child process ended after signal ${result.signal}.`,
    );
  }
}

interface ManagedServer {
  readonly child: ChildProcess;
  readonly closed: Promise<void>;
  readonly isClosed: () => boolean;
  readonly output: () => string;
}

function startServer(args: readonly string[], environment: NodeJS.ProcessEnv): ManagedServer {
  const child = spawn(process.execPath, args, {
    cwd: process.cwd(),
    detached: process.platform !== "win32",
    env: environment,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  let closed = false;
  const closePromise = new Promise<void>((resolveClose) => {
    child.once("close", () => {
      closed = true;
      resolveClose();
    });
  });
  let stdout = "";
  let stderr = "";
  child.stdout?.setEncoding("utf8");
  child.stderr?.setEncoding("utf8");
  child.stdout?.on("data", (chunk: string) => {
    stdout = appendBounded(stdout, chunk);
  });
  child.stderr?.on("data", (chunk: string) => {
    stderr = appendBounded(stderr, chunk);
  });
  return {
    child,
    closed: closePromise,
    isClosed: () => closed,
    output: () => `${stdout}\n${stderr}`,
  };
}

async function waitForServer(
  server: ManagedServer,
  url: string,
  timeoutMs = 120_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null || server.child.signalCode !== null) {
      throw new Error("The Playwright application server exited before becoming ready.");
    }
    try {
      const response = await fetch(url, {
        headers: { connection: "close" },
        signal: AbortSignal.timeout(2_000),
      });
      if (response.status >= 200 && response.status < 500) return;
    } catch {
      // The server is still starting.
    }
    await delay(250);
  }
  throw new Error("The Playwright application server did not become ready in time.");
}

async function waitForClose(server: ManagedServer, timeoutMs: number): Promise<boolean> {
  if (server.isClosed()) return true;
  return await Promise.race([server.closed.then(() => true), delay(timeoutMs).then(() => false)]);
}

async function stopServer(server: ManagedServer): Promise<void> {
  const pid = server.child.pid;
  if (pid === undefined) {
    if (!(await waitForClose(server, 5_000))) {
      throw new Error("The Playwright application server did not close cleanly.");
    }
    return;
  }

  if (
    process.platform === "win32" &&
    server.child.exitCode === null &&
    server.child.signalCode === null
  ) {
    const taskkill = spawn("taskkill.exe", ["/PID", String(pid), "/T", "/F"], {
      stdio: "ignore",
      windowsHide: true,
    });
    await new Promise<void>((resolveTaskkill) => {
      taskkill.once("error", () => resolveTaskkill());
      taskkill.once("exit", () => resolveTaskkill());
    });
  } else if (server.child.exitCode === null && server.child.signalCode === null) {
    try {
      process.kill(-pid, "SIGTERM");
    } catch {
      server.child.kill("SIGTERM");
    }
  }

  if (await waitForClose(server, 5_000)) return;
  if (process.platform !== "win32") {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      server.child.kill("SIGKILL");
    }
  }
  if (!(await waitForClose(server, 5_000))) {
    throw new Error("The Playwright application server did not close cleanly.");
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

  await rm(absoluteDirectory, managedDirectoryRemovalOptions);
  try {
    const testEnvironment = {
      ...process.env,
      RAZ_E2E_PRODUCTION: suite === "runtime" ? "false" : "true",
      RAZ_E2E_REFERENCE: "true",
      RAZ_E2E_PORT: uniquePort,
      RAZ_E2E_DATA_DIR: uniqueDirectory,
      RAZ_DATA_DIR: uniqueDirectory,
      DATABASE_URL: `file:./${uniqueDirectory.replaceAll("\\", "/")}/raz-trader.sqlite`,
      RAZ_MARKET_DATA_MODE: "fixture",
      RAZ_ENABLE_TEST_FIXTURES: "true",
      RAZ_E2E_EXTERNAL_SERVER: "true",
      [pathKey]: activeNodePath,
    };
    await run(
      process.execPath,
      [require.resolve("tsx/cli"), resolve("scripts/migrate.ts")],
      testEnvironment,
    );
    if (suite !== "runtime") {
      await run(
        process.execPath,
        [require.resolve("next/dist/bin/next"), "build"],
        testEnvironment,
      );
    }
    const server = startServer(
      [
        require.resolve("next/dist/bin/next"),
        suite === "runtime" ? "dev" : "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        uniquePort,
      ],
      testEnvironment,
    );
    try {
      await waitForServer(server, `http://127.0.0.1:${uniquePort}/api/v1/health`);
      const defaultProjects = suite === "runtime" ? ["runtime-chromium"] : ["desktop-chromium"];
      const projects = hasExplicitProject(forwardedArguments)
        ? []
        : projectArguments(defaultProjects);
      const testFiles = suite === "runtime" ? ["tests/e2e/runtime-security.spec.ts"] : [];
      await run(
        process.execPath,
        [
          require.resolve("@playwright/test/cli"),
          "test",
          ...projects,
          ...testFiles,
          ...forwardedArguments,
        ],
        testEnvironment,
      );
    } finally {
      await stopServer(server);
      if (suite === "runtime") {
        assertRuntimeServerLogs(server.output());
      }
    }
  } finally {
    await delay(250);
    await rm(absoluteDirectory, managedDirectoryRemovalOptions);
  }
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  await main();
}
