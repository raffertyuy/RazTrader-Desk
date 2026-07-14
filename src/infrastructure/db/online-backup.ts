import { chmodSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import Database from "better-sqlite3";

import type { SafetyBackupContext, SafetyBackupPort } from "../../application/ports/backup";
import type { DatabaseClient } from "./client";

export interface OnlineSafetyBackupOptions extends SafetyBackupContext {
  readonly directory: string;
}

export interface OnlineSafetyBackupResult {
  readonly filePath: string;
  readonly fileName: string;
  readonly totalPages: number;
}

function recoveryTimestamp(value: string): string {
  const milliseconds = Date.parse(value);
  if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) {
    throw new TypeError("Safety backup createdAt must be a valid UTC instant");
  }
  return new Date(milliseconds).toISOString().replace(/[-:.]/g, "").replace("Z", "Z");
}

function verifyChecksum(value: string): void {
  if (!/^[a-f0-9]{64}$/.test(value)) {
    throw new TypeError("Safety backup checksum must be lowercase SHA-256 hex");
  }
}

function nextAvailablePath(directory: string, baseName: string): string {
  for (let suffix = 0; suffix < 100; suffix += 1) {
    const fileName = `${baseName}${suffix === 0 ? "" : `-${suffix}`}.sqlite`;
    const candidate = join(directory, fileName);
    if (!existsSync(/* turbopackIgnore: true */ candidate)) return candidate;
  }
  throw new Error("Too many safety backups share the same recovery name");
}

export async function createOnlineSafetyBackup(
  client: DatabaseClient,
  options: OnlineSafetyBackupOptions,
): Promise<OnlineSafetyBackupResult> {
  verifyChecksum(options.checksumSha256);
  const directory = resolve(options.directory);
  mkdirSync(/* turbopackIgnore: true */ directory, { mode: 0o700, recursive: true });
  try {
    chmodSync(/* turbopackIgnore: true */ directory, 0o700);
  } catch {
    // POSIX modes are not available on every supported filesystem.
  }

  const baseName = `raz-trader-safety-${recoveryTimestamp(options.createdAt)}-${options.checksumSha256.slice(0, 12)}`;
  const filePath = nextAvailablePath(directory, baseName);
  if (resolve(filePath) === resolve(client.filePath)) {
    throw new Error("Safety backup destination must differ from the live database");
  }

  try {
    const metadata = await client.sqlite.backup(filePath);
    const verification = new Database(filePath, { fileMustExist: true, readonly: true });
    try {
      if (verification.pragma("quick_check", { simple: true }) !== "ok") {
        throw new Error("Safety backup failed SQLite integrity verification");
      }
      if ((verification.pragma("foreign_key_check") as unknown[]).length > 0) {
        throw new Error("Safety backup failed foreign-key verification");
      }
    } finally {
      verification.close();
    }
    try {
      chmodSync(/* turbopackIgnore: true */ filePath, 0o600);
    } catch {
      // POSIX modes are not available on every supported filesystem.
    }
    return {
      filePath,
      fileName: filePath.slice(dirname(filePath).length + 1),
      totalPages: metadata.totalPages,
    };
  } catch (error) {
    if (existsSync(/* turbopackIgnore: true */ filePath)) {
      rmSync(/* turbopackIgnore: true */ filePath, { force: true });
    }
    throw error;
  }
}

export class OnlineSafetyBackup implements SafetyBackupPort {
  constructor(
    private readonly client: DatabaseClient,
    private readonly directory: string,
  ) {}

  async createSafetyBackup(context: SafetyBackupContext): Promise<void> {
    await createOnlineSafetyBackup(this.client, { ...context, directory: this.directory });
  }
}
