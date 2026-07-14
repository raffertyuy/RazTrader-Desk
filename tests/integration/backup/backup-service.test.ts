import { describe, expect, it } from "vitest";

import type {
  BackupPortableData,
  BackupRepository,
  RestoreCounts,
  SafetyBackupPort,
} from "@/application/ports/backup";
import type { Clock, IdGenerator } from "@/application/ports/system";
import { BackupService, InMemoryRestorePreviewStore } from "@/application/services/backup-service";
import { verifyBackupChecksum } from "@/domain/backup/checksum";

const INSTANT = "2026-07-14T00:00:00.000Z";

function emptyPortableData(): BackupPortableData {
  return {
    assets: [],
    watchlist: [],
    ledgerEvents: [],
    theses: [],
    personalTargets: [],
    preferences: {
      baseCurrency: "SGD",
      theme: "SYSTEM",
      timezone: "Asia/Singapore",
      selectedRefreshSeconds: 60,
      watchlistRefreshSeconds: 300,
      updatedAt: INSTANT,
    },
    importBatches: [],
  };
}

class FakeBackupRepository implements BackupRepository {
  data: BackupPortableData = emptyPortableData();
  targetHasData = false;
  replacements: unknown[] = [];
  order: string[] = [];

  async exportPortableData(): Promise<BackupPortableData> {
    return this.data;
  }
  async hasUserData(): Promise<boolean> {
    return this.targetHasData;
  }
  async replacePortableData(document: Parameters<BackupRepository["replacePortableData"]>[0]) {
    this.order.push("replace");
    this.replacements.push(document);
    return countsFor(document);
  }
}

class FakeSafetyBackup implements SafetyBackupPort {
  calls: unknown[] = [];
  constructor(private readonly order: string[]) {}
  async createSafetyBackup(context: Parameters<SafetyBackupPort["createSafetyBackup"]>[0]) {
    this.order.push("safety");
    this.calls.push(context);
  }
}

function countsFor(document: {
  assets: readonly unknown[];
  watchlist: readonly unknown[];
  ledgerEvents: readonly unknown[];
  theses: readonly unknown[];
  personalTargets: readonly unknown[];
  importBatches: readonly unknown[];
}): RestoreCounts {
  return {
    assets: document.assets.length,
    watchlistItems: document.watchlist.length,
    ledgerEvents: document.ledgerEvents.length,
    theses: document.theses.length,
    personalTargets: document.personalTargets.length,
    importBatches: document.importBatches.length,
  };
}

function service(
  repository: FakeBackupRepository,
  safety = new FakeSafetyBackup(repository.order),
) {
  const clock: Clock = {
    now: () => new Date(INSTANT),
    nowMs: () => Date.parse(INSTANT),
  };
  const ids: IdGenerator = { next: () => "11111111-1111-4111-8111-111111111111" };
  return {
    backup: new BackupService({
      repository,
      safetyBackup: safety,
      previewStore: new InMemoryRestorePreviewStore(),
      clock,
      ids,
      appVersion: "0.1.0",
    }),
    safety,
  };
}

describe("BackupService", () => {
  it("exports only strict portable collections with a valid canonical checksum", async () => {
    const repository = new FakeBackupRepository();
    const { backup } = service(repository);

    const document = await backup.exportBackup();

    expect(document).toMatchObject({
      schema: "raz-trader-watchlist-backup",
      schemaVersion: "1.0",
      exportedAt: INSTANT,
      appVersion: "0.1.0",
    });
    expect(verifyBackupChecksum(document)).toBe(true);
    expect(document).not.toHaveProperty("marketCache");
    expect(document).not.toHaveProperty("idempotencyRecords");
  });

  it("previews a strict checksummed document without writes", async () => {
    const repository = new FakeBackupRepository();
    repository.targetHasData = true;
    const { backup, safety } = service(repository);
    const document = await backup.exportBackup();

    const preview = await backup.previewRestore(JSON.stringify(document));

    expect(preview).toMatchObject({
      schemaVersion: "1.0",
      checksumSha256: document.checksumSha256,
      counts: {
        assets: 0,
        watchlistItems: 0,
        ledgerEvents: 0,
        theses: 0,
        personalTargets: 0,
        importBatches: 0,
      },
      targetHasData: true,
      replacementConfirmationRequired: true,
      expiresAt: "2026-07-14T00:15:00.000Z",
    });
    expect(repository.replacements).toHaveLength(0);
    expect(safety.calls).toHaveLength(0);
  });

  it("requires replacement confirmation, creates safety backup, then calls one atomic replace", async () => {
    const repository = new FakeBackupRepository();
    repository.targetHasData = true;
    const { backup, safety } = service(repository);
    const document = await backup.exportBackup();
    const preview = await backup.previewRestore(JSON.stringify(document));

    await expect(
      backup.confirmRestore({
        restoreToken: preview.restoreToken,
        checksumSha256: preview.checksumSha256,
        replaceExistingConfirmed: false,
      }),
    ).rejects.toMatchObject({ code: "RESTORE_CONFIRMATION_REQUIRED", status: 409 });

    const result = await backup.confirmRestore({
      restoreToken: preview.restoreToken,
      checksumSha256: preview.checksumSha256,
      replaceExistingConfirmed: true,
    });

    expect(repository.order).toEqual(["safety", "replace"]);
    expect(safety.calls).toHaveLength(1);
    expect(repository.replacements).toHaveLength(1);
    expect(result).toMatchObject({ schemaVersion: "1.0", replacedExisting: true });
  });

  it("does not replace when strict parsing/checksum or the safety copy fails", async () => {
    const repository = new FakeBackupRepository();
    const failingSafety = new FakeSafetyBackup(repository.order);
    failingSafety.createSafetyBackup = async () => {
      throw new Error("disk unavailable C:\\private\\backup.sqlite");
    };
    const { backup } = service(repository, failingSafety);

    await expect(backup.previewRestore('{"schemaVersion":"2.0"}')).rejects.toMatchObject({
      code: "INVALID_BACKUP",
      status: 422,
    });
    const document = await backup.exportBackup();
    const preview = await backup.previewRestore(JSON.stringify(document));
    await expect(
      backup.confirmRestore({
        restoreToken: preview.restoreToken,
        checksumSha256: preview.checksumSha256,
        replaceExistingConfirmed: true,
      }),
    ).rejects.toMatchObject({ code: "SAFETY_BACKUP_FAILED", status: 500 });
    expect(repository.replacements).toHaveLength(0);
  });
});
