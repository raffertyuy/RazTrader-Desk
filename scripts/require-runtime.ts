import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const VERSION_PATTERN = /^v?(\d+\.\d+\.\d+)$/u;
const PINNED_RUNTIME_FILE = fileURLToPath(new URL("../.nvmrc", import.meta.url));

export const RUNTIME_CONFIGURATION_FAILURE_MESSAGE =
  "RazTrader Desk could not read a valid pinned Node.js runtime. Restore .nvmrc and retry.";

export class RuntimePreflightError extends Error {
  readonly code = "ERR_UNSUPPORTED_RUNTIME";

  constructor(message: string) {
    super(message);
    this.name = "RuntimePreflightError";
  }
}

function normalizedVersion(value: string): string | undefined {
  return VERSION_PATTERN.exec(value.trim())?.[1];
}

function publicVersion(value: string): string {
  return normalizedVersion(value) ?? "unknown";
}

export function readPinnedNodeVersion(): string {
  try {
    const value = readFileSync(PINNED_RUNTIME_FILE, "utf8").trim();
    const normalized = normalizedVersion(value);
    if (normalized === undefined || value !== normalized) {
      throw new RuntimePreflightError(RUNTIME_CONFIGURATION_FAILURE_MESSAGE);
    }
    return normalized;
  } catch (error) {
    if (error instanceof RuntimePreflightError) throw error;
    throw new RuntimePreflightError(RUNTIME_CONFIGURATION_FAILURE_MESSAGE);
  }
}

export function getRuntimeDiagnostic(
  activeVersion: string,
  pinnedVersion: string = readPinnedNodeVersion(),
): string | undefined {
  const required = normalizedVersion(pinnedVersion);
  if (required === undefined) return RUNTIME_CONFIGURATION_FAILURE_MESSAGE;

  const active = publicVersion(activeVersion);
  if (active === required) return undefined;

  return `RazTrader Desk requires Node.js ${required}; the active runtime is ${active} and is unsupported. Activate Node.js ${required}, run npm ci, then retry.`;
}

export function assertSupportedRuntime(
  activeVersion: string = process.versions.node,
  pinnedVersion: string = readPinnedNodeVersion(),
): void {
  const diagnostic = getRuntimeDiagnostic(activeVersion, pinnedVersion);
  if (diagnostic !== undefined) throw new RuntimePreflightError(diagnostic);
}

interface RuntimePreflightOptions {
  readonly activeVersion?: string;
  readonly pinnedVersion?: string;
  readonly writeError?: (message: string) => void;
}

export function runRuntimePreflight(options: RuntimePreflightOptions = {}): 0 | 1 {
  const writeError = options.writeError ?? ((message: string) => process.stderr.write(message));

  let diagnostic: string | undefined;
  try {
    diagnostic = getRuntimeDiagnostic(
      options.activeVersion ?? process.versions.node,
      options.pinnedVersion ?? readPinnedNodeVersion(),
    );
  } catch {
    diagnostic = RUNTIME_CONFIGURATION_FAILURE_MESSAGE;
  }

  if (diagnostic === undefined) return 0;
  writeError(`${diagnostic}\n`);
  return 1;
}

const entryPoint = process.argv[1];
if (entryPoint !== undefined && import.meta.url === pathToFileURL(resolve(entryPoint)).href) {
  process.exitCode = runRuntimePreflight();
}
