import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { connect } from "node:net";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { pathToFileURL } from "node:url";

import packageMetadata from "../package.json";

import { assertSupportedRuntime } from "./require-runtime";

export const LOOPBACK_HOST = "127.0.0.1";
export const GATEWAY_PORT = 5000;
export const APPLICATION_PORT = 3000;

const GATEWAY_START_TIMEOUT_MS = 60_000;
const PORT_PROBE_TIMEOUT_MS = 750;
const PORT_PROBE_INTERVAL_MS = 250;
const APPLICATION_STOP_TIMEOUT_MS = 10_000;
const CAPTURED_OUTPUT_LIMIT = 64 * 1024;
const DEFAULT_ALTERNATE_PORT = 3200;

export type OccupiedAppChoice = "keep" | "restart-default" | "restart-other-port";

export interface GatewayFiles {
  readonly config: string;
  readonly configArgument: string;
  readonly launcher: string;
  readonly root: string;
}

export interface CommandSpec {
  readonly args: readonly string[];
  readonly command: string;
}

interface VerifiedRazTraderProcess {
  readonly pid: number;
}

export class IbkrStartupError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "IbkrStartupError";
  }
}

export function gatewayFiles(
  repositoryRoot: string,
  platform: NodeJS.Platform = process.platform,
): GatewayFiles {
  const root = join(repositoryRoot, "clientportal.gw");
  const windows = platform === "win32";
  return {
    config: join(root, "root", "conf.yaml"),
    configArgument: windows ? "root\\conf.yaml" : "root/conf.yaml",
    launcher: join(root, "bin", windows ? "run.bat" : "run.sh"),
    root,
  };
}

export function validateGatewayFiles(files: GatewayFiles): void {
  if (!existsSync(files.launcher) || !existsSync(files.config)) {
    throw new IbkrStartupError(
      [
        "Interactive Brokers Client Portal Gateway is not extracted in clientportal.gw/.",
        `Expected launcher: ${files.launcher}`,
        `Expected config: ${files.config}`,
        "Download the official Gateway, extract it there, and retry.",
      ].join("\n"),
    );
  }
}

export function gatewayCommand(
  files: GatewayFiles,
  platform: NodeJS.Platform = process.platform,
): CommandSpec {
  if (platform === "win32") {
    return {
      command: process.env.ComSpec ?? "cmd.exe",
      args: ["/d", "/s", "/c", `bin\\run.bat ${files.configArgument}`],
    };
  }
  return { command: "/bin/sh", args: [files.launcher, files.configArgument] };
}

export function hybridEnvironment(
  environment: Partial<NodeJS.ProcessEnv> = process.env,
): NodeJS.ProcessEnv {
  return {
    ...process.env,
    ...environment,
    RAZ_IBKR_BASE_URL:
      environment.RAZ_IBKR_BASE_URL ?? `https://${LOOPBACK_HOST}:${GATEWAY_PORT}/v1/api`,
    RAZ_IBKR_TLS_MODE: environment.RAZ_IBKR_TLS_MODE ?? "local-self-signed",
    RAZ_MARKET_DATA_MODE: "hybrid",
  };
}

export function parseOccupiedAppChoice(
  value: string,
  options: { readonly restartAllowed: boolean },
): OccupiedAppChoice | null {
  const normalized = value.trim().toLowerCase();
  if (normalized === "" || normalized === "k" || normalized === "keep") return "keep";
  if (
    normalized === "p" ||
    normalized === "port" ||
    normalized === "other" ||
    normalized === "restart-other-port"
  ) {
    return "restart-other-port";
  }
  if (
    options.restartAllowed &&
    (normalized === "r" || normalized === "restart" || normalized === "restart-default")
  ) {
    return "restart-default";
  }
  return null;
}

export function isValidApplicationPort(value: number): boolean {
  return Number.isInteger(value) && value >= 1024 && value <= 65_535 && value !== GATEWAY_PORT;
}

export function nextDevelopmentArguments(port: number): readonly string[] {
  if (!isValidApplicationPort(port)) {
    throw new IbkrStartupError(`Port ${port} is not a supported local application port.`);
  }
  return port === APPLICATION_PORT ? ["run", "dev"] : ["run", "dev", "--", "--port", String(port)];
}

export function razTraderDevelopmentCommand(
  port: number,
  platform: NodeJS.Platform = process.platform,
  commandProcessor: string = process.env.ComSpec ?? "cmd.exe",
): CommandSpec {
  const args = nextDevelopmentArguments(port);
  return platform === "win32"
    ? { command: commandProcessor, args: ["/d", "/s", "/c", "npm.cmd", ...args] }
    : { command: "npm", args };
}

function normalizedCommandPath(value: string, platform: NodeJS.Platform): string {
  const normalized = value.replaceAll("\\", "/");
  return platform === "win32" ? normalized.toLowerCase() : normalized;
}

export function isRazTraderProcessCommand(
  commandLine: string,
  repositoryRoot: string,
  platform: NodeJS.Platform = process.platform,
): boolean {
  const command = normalizedCommandPath(commandLine, platform);
  const root = normalizedCommandPath(repositoryRoot, platform).replace(/\/$/u, "");
  const belongsToCheckout = command.includes(`${root}/`);
  const isNextRuntime =
    command.includes(`${root}/node_modules/next/`) || command.includes(`${root}/.next/`);
  return belongsToCheckout && isNextRuntime;
}

export function parseProcessId(value: string): number | null {
  const processIds = new Set<number>();
  for (const token of value.trim().split(/\s+/u)) {
    if (!/^\d+$/u.test(token)) continue;
    const pid = Number(token);
    if (Number.isSafeInteger(pid) && pid > 0) processIds.add(pid);
  }
  return processIds.size === 1 ? [...processIds][0]! : null;
}

export function isTcpPortListening(
  port: number,
  host: string = LOOPBACK_HOST,
  timeoutMs: number = PORT_PROBE_TIMEOUT_MS,
): Promise<boolean> {
  return new Promise((resolveProbe) => {
    const socket = connect({ host, port });
    let settled = false;

    const finish = (listening: boolean): void => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolveProbe(listening);
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.once("timeout", () => finish(false));
  });
}

async function delay(milliseconds: number): Promise<void> {
  await new Promise<void>((resolveDelay) => setTimeout(resolveDelay, milliseconds));
}

export async function waitForTcpPort(
  port: number,
  options: {
    readonly host?: string;
    readonly intervalMs?: number;
    readonly timeoutMs?: number;
  } = {},
): Promise<boolean> {
  const host = options.host ?? LOOPBACK_HOST;
  const intervalMs = options.intervalMs ?? PORT_PROBE_INTERVAL_MS;
  const timeoutMs = options.timeoutMs ?? GATEWAY_START_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;

  do {
    if (await isTcpPortListening(port, host)) return true;
    await delay(intervalMs);
  } while (Date.now() < deadline);

  return false;
}

async function waitForProcessAndPortToClose(
  pid: number,
  port: number,
  timeoutMs: number,
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  do {
    if (!(await isTcpPortListening(port)) && (await processCommandLine(pid)) === null) {
      await delay(500);
      return true;
    }
    await delay(PORT_PROBE_INTERVAL_MS);
  } while (Date.now() < deadline);
  return false;
}

function captureCommand(command: string, args: readonly string[]): Promise<string | null> {
  return new Promise((resolveCapture) => {
    const child = spawn(command, [...args], {
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true,
    });
    let output = "";
    let settled = false;

    const finish = (value: string | null): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolveCapture(value);
    };

    const timeout = setTimeout(() => {
      child.kill();
      finish(null);
    }, 5_000);

    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      output += chunk;
      if (Buffer.byteLength(output, "utf8") > CAPTURED_OUTPUT_LIMIT) {
        child.kill();
        finish(null);
      }
    });
    child.once("error", () => finish(null));
    child.once("exit", (code) => finish(code === 0 ? output : null));
  });
}

export async function listeningProcessId(port: number): Promise<number | null> {
  if (process.platform === "win32") {
    const script = [
      `$connections = @(Get-NetTCPConnection -State Listen -LocalPort ${port} -ErrorAction SilentlyContinue | Where-Object { $_.LocalAddress -eq '127.0.0.1' })`,
      "if ($connections.Count -eq 1) { [Console]::Out.Write($connections[0].OwningProcess) }",
    ].join("; ");
    return parseProcessId(
      (await captureCommand("powershell.exe", [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        script,
      ])) ?? "",
    );
  }

  return parseProcessId(
    (await captureCommand("lsof", [
      "-nP",
      `-iTCP@${LOOPBACK_HOST}:${port}`,
      "-sTCP:LISTEN",
      "-t",
    ])) ?? "",
  );
}

async function processCommandLine(pid: number): Promise<string | null> {
  if (process.platform === "win32") {
    const script = [
      `$candidate = Get-CimInstance Win32_Process -Filter 'ProcessId = ${pid}' -ErrorAction SilentlyContinue`,
      "if ($null -ne $candidate) { [Console]::Out.Write($candidate.CommandLine) }",
    ].join("; ");
    return await captureCommand("powershell.exe", [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      script,
    ]);
  }

  return await captureCommand("ps", ["-p", String(pid), "-o", "command="]);
}

function launchGateway(files: GatewayFiles): ChildProcess {
  const command = gatewayCommand(files);
  return spawn(command.command, command.args, {
    cwd: files.root,
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
}

async function waitForStartedGateway(child: ChildProcess): Promise<void> {
  let launchError: Error | undefined;
  child.once("error", (error) => {
    launchError = error;
  });

  const deadline = Date.now() + GATEWAY_START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (launchError !== undefined) {
      throw new IbkrStartupError(`Client Portal Gateway could not start: ${launchError.message}`);
    }
    if (await isTcpPortListening(GATEWAY_PORT)) return;
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new IbkrStartupError(
        `Client Portal Gateway exited before port ${GATEWAY_PORT} became available (exit code ${child.exitCode ?? "none"}, signal ${child.signalCode ?? "none"}).`,
      );
    }
    await delay(PORT_PROBE_INTERVAL_MS);
  }

  throw new IbkrStartupError(
    `Client Portal Gateway did not open ${LOOPBACK_HOST}:${GATEWAY_PORT} within ${GATEWAY_START_TIMEOUT_MS / 1000} seconds.`,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isRazTraderHealthPayload(body: unknown): boolean {
  if (!isRecord(body) || !isRecord(body.data)) return false;
  return (
    body.data.appVersion === packageMetadata.version &&
    body.data.localOnly === true &&
    body.data.status === "READY" &&
    body.data.database === "READY" &&
    typeof body.data.schemaVersion === "number"
  );
}

async function isRazTraderRunning(port: number): Promise<boolean> {
  if (!(await isTcpPortListening(port))) return false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2_000);
  try {
    const response = await fetch(`http://${LOOPBACK_HOST}:${port}/api/v1/health`, {
      headers: { connection: "close" },
      redirect: "error",
      signal: controller.signal,
    });
    if (!response.ok) return false;
    const bodyText = await response.text();
    if (Buffer.byteLength(bodyText, "utf8") > 4_096) return false;
    const body: unknown = JSON.parse(bodyText);
    return isRazTraderHealthPayload(body);
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

async function checkoutProcessOnPort(
  repositoryRoot: string,
  port: number,
): Promise<VerifiedRazTraderProcess | null> {
  const pid = await listeningProcessId(port);
  if (pid === null) return null;
  const commandLine = await processCommandLine(pid);
  return commandLine !== null && isRazTraderProcessCommand(commandLine, repositoryRoot)
    ? { pid }
    : null;
}

async function stillMatchesVerifiedProcess(
  repositoryRoot: string,
  port: number,
  expected: VerifiedRazTraderProcess,
): Promise<boolean> {
  if (!(await isRazTraderRunning(port))) return false;
  const current = await checkoutProcessOnPort(repositoryRoot, port);
  return current?.pid === expected.pid;
}

async function requestProcessStop(pid: number, force: boolean): Promise<void> {
  if (process.platform === "win32") {
    const args = ["/PID", String(pid), "/T"];
    if (force) args.push("/F");
    await captureCommand("taskkill.exe", args);
    return;
  }

  process.kill(pid, force ? "SIGKILL" : "SIGTERM");
}

async function stopVerifiedRazTrader(
  repositoryRoot: string,
  port: number,
  expected: VerifiedRazTraderProcess,
): Promise<void> {
  if (!(await stillMatchesVerifiedProcess(repositoryRoot, port, expected))) {
    throw new IbkrStartupError(
      "RazTrader process ownership changed before restart; nothing was terminated.",
    );
  }

  await requestProcessStop(expected.pid, false);
  if (await waitForProcessAndPortToClose(expected.pid, port, APPLICATION_STOP_TIMEOUT_MS / 2)) {
    return;
  }

  if (!(await stillMatchesVerifiedProcess(repositoryRoot, port, expected))) {
    throw new IbkrStartupError(
      "RazTrader did not stop cleanly and could no longer be verified; force-stop was refused.",
    );
  }

  await requestProcessStop(expected.pid, true);
  if (!(await waitForProcessAndPortToClose(expected.pid, port, APPLICATION_STOP_TIMEOUT_MS / 2))) {
    throw new IbkrStartupError(
      `The verified RazTrader process did not release port ${port}; no replacement was started.`,
    );
  }
}

async function findAvailableAlternatePort(): Promise<number> {
  for (let port = DEFAULT_ALTERNATE_PORT; port < DEFAULT_ALTERNATE_PORT + 100; port += 1) {
    if (!(await isTcpPortListening(port))) return port;
  }
  throw new IbkrStartupError(
    `No available application port was found from ${DEFAULT_ALTERNATE_PORT} through ${DEFAULT_ALTERNATE_PORT + 99}.`,
  );
}

async function promptForAlternatePort(
  question: (prompt: string) => Promise<string>,
): Promise<number> {
  const suggested = await findAvailableAlternatePort();
  while (true) {
    const answer = (await question(`Alternate loopback port [${suggested}]: `)).trim();
    const port = answer === "" ? suggested : Number(answer);
    if (!isValidApplicationPort(port) || port === APPLICATION_PORT) {
      console.log(`Choose an integer port from 1024 to 65535 other than 3000 or ${GATEWAY_PORT}.`);
      continue;
    }
    if (await isTcpPortListening(port)) {
      console.log(`Port ${port} is already occupied; choose another port.`);
      continue;
    }
    return port;
  }
}

async function resolveApplicationPort(repositoryRoot: string): Promise<number | null> {
  if (!(await isTcpPortListening(APPLICATION_PORT))) return APPLICATION_PORT;

  const healthMatches = await isRazTraderRunning(APPLICATION_PORT);
  const checkoutProcess = await checkoutProcessOnPort(repositoryRoot, APPLICATION_PORT);
  const verified = healthMatches && checkoutProcess !== null ? checkoutProcess : null;

  if ((healthMatches && checkoutProcess === null) || (!healthMatches && checkoutProcess !== null)) {
    console.log(
      `Port ${APPLICATION_PORT} appears related to RazTrader, but its identity could not be verified safely.`,
    );
    console.log(
      "No process will be stopped and no same-workspace second instance will be started.",
    );
    return null;
  }

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.log(
      `Port ${APPLICATION_PORT} is occupied. Interactive input is unavailable, so the launcher will leave it unchanged and exit.`,
    );
    return null;
  }

  const reader = createInterface({ input: process.stdin, output: process.stdout });
  try {
    if (verified !== null) {
      console.log(`RazTrader from this checkout is already running on port ${APPLICATION_PORT}.`);
      while (true) {
        const answer = await reader.question(
          "[K]eep it, [R]estart on port 3000, or restart on another [P]ort? [K]: ",
        );
        const choice = parseOccupiedAppChoice(answer, { restartAllowed: true });
        if (choice === null) {
          console.log("Enter K, R, or P.");
          continue;
        }
        if (choice === "keep") return null;
        const targetPort =
          choice === "restart-default"
            ? APPLICATION_PORT
            : await promptForAlternatePort((prompt) => reader.question(prompt));
        console.log(`Stopping verified RazTrader process ${verified.pid} ...`);
        await stopVerifiedRazTrader(repositoryRoot, APPLICATION_PORT, verified);
        return targetPort;
      }
    }

    console.log(`Port ${APPLICATION_PORT} is occupied by another application.`);
    while (true) {
      const answer = await reader.question(
        "[K]eep it and exit, or start RazTrader on another [P]ort? [K]: ",
      );
      const choice = parseOccupiedAppChoice(answer, { restartAllowed: false });
      if (choice === "keep") return null;
      if (choice === "restart-other-port") {
        return await promptForAlternatePort((prompt) => reader.question(prompt));
      }
      console.log("Enter K or P.");
    }
  } catch {
    console.log("Input closed; no process was changed.");
    return null;
  } finally {
    reader.close();
  }
}

async function waitForNextDevelopmentLockRelease(
  repositoryRoot: string,
  timeoutMs: number = 5_000,
): Promise<boolean> {
  const lockPath = join(repositoryRoot, ".next", "dev", "lock");
  const deadline = Date.now() + timeoutMs;
  do {
    if (!existsSync(lockPath)) return true;
    await delay(PORT_PROBE_INTERVAL_MS);
  } while (Date.now() < deadline);
  return false;
}

function runRazTrader(repositoryRoot: string, port: number): Promise<number> {
  const command = razTraderDevelopmentCommand(port);
  const child = spawn(command.command, [...command.args], {
    cwd: repositoryRoot,
    stdio: "inherit",
    env: hybridEnvironment(),
  });

  return new Promise((resolveExit, rejectExit) => {
    child.once("error", rejectExit);
    child.once("exit", (code, signal) => {
      if (code !== null) {
        resolveExit(code);
        return;
      }
      resolveExit(signal === "SIGINT" ? 130 : 1);
    });
  });
}

export async function main(
  repositoryRoot: string = resolve(import.meta.dirname, ".."),
): Promise<number> {
  try {
    assertSupportedRuntime();

    if (await isTcpPortListening(GATEWAY_PORT)) {
      console.log(
        `Client Portal Gateway: ${LOOPBACK_HOST}:${GATEWAY_PORT} is already listening; startup skipped.`,
      );
    } else {
      const files = gatewayFiles(repositoryRoot);
      validateGatewayFiles(files);
      console.log("Starting Interactive Brokers Client Portal Gateway from clientportal.gw/ ...");
      const child = launchGateway(files);
      await waitForStartedGateway(child);
      child.unref();
      console.log(`Client Portal Gateway is listening on ${LOOPBACK_HOST}:${GATEWAY_PORT}.`);
    }

    console.log(`Gateway login: https://localhost:${GATEWAY_PORT}`);
    console.log("Complete the interactive IBKR login and MFA in your browser if required.");
    console.log(
      "Security reminder: keep the Gateway loopback-only or restrict port 5000 with its IP allowlist/firewall.",
    );

    const applicationPort = await resolveApplicationPort(repositoryRoot);
    if (applicationPort === null) return 0;
    if (!(await waitForNextDevelopmentLockRelease(repositoryRoot))) {
      throw new IbkrStartupError(
        "The existing Next.js development lock is still active. No second same-workspace server was started; stop the prior RazTrader process and retry.",
      );
    }

    console.log(
      "Development rebuild: Next.js will compile changed source automatically; a separate production build is not needed.",
    );
    console.log("Starting RazTrader in hybrid mode (IBKR preferred, Yahoo fallback) ...");
    console.log(`RazTrader: http://${LOOPBACK_HOST}:${applicationPort}`);
    return await runRazTrader(repositoryRoot, applicationPort);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown startup failure.";
    console.error(`\nStartup failed:\n${message}`);
    console.error(
      "For Gateway diagnostics, run its bin/run script manually from clientportal.gw/ so its vendor output remains visible.",
    );
    return 1;
  }
}

const entryPoint = process.argv[1];
if (entryPoint !== undefined && import.meta.url === pathToFileURL(resolve(entryPoint)).href) {
  process.exitCode = await main();
}
