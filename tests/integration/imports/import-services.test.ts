import { describe, expect, it } from "vitest";

import type { Clock } from "@/application/ports/system";
import {
  ImportConfirmationService,
  type ImportCommitCommand,
  type ImportCommitPort,
  type ImportCommitResult,
} from "@/application/services/import-confirmation-service";
import {
  ImportPreviewService,
  type ImportPositionReader,
} from "@/application/services/import-preview-service";

const HEADER = "symbol,shares,avg_cost,date,notes,asset_type";
const CSV = `${HEADER}\nAAPL,2,10,,Core,us_stock\nES3,3,2.5,,Income,sg_stock`;
const UUID_A = "11111111-1111-4111-8111-111111111111";
const UUID_B = "22222222-2222-4222-8222-222222222222";
const TOKEN_SECRET = "test-only-preview-secret-that-is-long-enough";

class MutableClock implements Clock {
  constructor(public timestampMs: number) {}
  now(): Date {
    return new Date(this.timestampMs);
  }
  nowMs(): number {
    return this.timestampMs;
  }
}

class FakeImportPort implements ImportPositionReader, ImportCommitPort {
  positions: { assetId: string; providerSymbol: string; quantity: string }[] = [];
  commits: ImportCommitCommand[] = [];
  failures: unknown[] = [];

  async getCurrentPositions(providerSymbols: readonly string[]) {
    const requested = new Set(providerSymbols);
    return this.positions.filter((position) => requested.has(position.providerSymbol));
  }

  async commitSuccessfulImport(command: ImportCommitCommand): Promise<ImportCommitResult> {
    this.commits.push(command);
    const accepted = command.rows.filter((row) => row.decision !== "SKIP_EXISTING");
    return {
      id: "33333333-3333-4333-8333-333333333333",
      safeFileName: command.safeFileName,
      contentSha256: command.contentSha256,
      mode: command.mode,
      status: "SUCCEEDED",
      startedAt: command.startedAt,
      completedAt: command.startedAt,
      sharedBlankDateEffectiveAt: command.sharedBlankDateEffectiveAt,
      dataRowCount: command.rows.length,
      acceptedCount: accepted.length,
      skippedCount: command.rows.length - accepted.length,
      resetCount: command.rows.filter((row) => row.decision === "RESET").length,
      snapshotCount: accepted.length,
      buyCount: 0,
      sellCount: 0,
      watchlistMembershipCount: command.rows.length,
      createdAssetIds: accepted.map((_, index) => (index === 0 ? UUID_A : UUID_B)),
      createdLedgerEventIds: accepted.map((_, index) =>
        index === 0
          ? "44444444-4444-4444-8444-444444444444"
          : "55555555-5555-4555-8555-555555555555",
      ),
      nativeCostBasisByCurrency: [],
      issues: [],
    };
  }

  async recordFailedImport(failure: unknown): Promise<void> {
    this.failures.push(failure);
  }
}

function createServices(port: FakeImportPort, clock: MutableClock) {
  return {
    preview: new ImportPreviewService({ positionReader: port, clock, tokenSecret: TOKEN_SECRET }),
    confirm: new ImportConfirmationService({
      positionReader: port,
      commitPort: port,
      clock,
      tokenSecret: TOKEN_SECRET,
    }),
  };
}

describe("import preview and confirmation services", () => {
  it("previews without writes and confirms the exact CSV through one atomic port call", async () => {
    const port = new FakeImportPort();
    const clock = new MutableClock(Date.parse("2026-07-14T00:00:00.000Z"));
    const services = createServices(port, clock);

    const preview = await services.preview.preview({
      csv: CSV,
      mode: "ADD_NEW_ONLY",
      timezone: "Asia/Singapore",
      fileName: "C:\\private\\positions.csv",
    });

    expect(preview).toMatchObject({
      safeFileName: "positions.csv",
      dataRowCount: 2,
      createCount: 2,
      skipCount: 0,
      invalidCount: 0,
      canConfirm: true,
      expiresAt: "2026-07-14T00:15:00.000Z",
    });
    expect(preview.previewToken.length).toBeGreaterThanOrEqual(32);
    expect(preview).not.toHaveProperty("normalizedRows");
    expect(preview).not.toHaveProperty("decisionSha256");
    expect(preview).not.toHaveProperty("timezone");
    expect(port.commits).toHaveLength(0);

    const result = await services.confirm.confirm({
      previewToken: preview.previewToken,
      contentSha256: preview.contentSha256,
      csvText: CSV,
      mode: "ADD_NEW_ONLY",
      timezone: "Asia/Singapore",
      fileName: "C:\\private\\positions.csv",
      resetConfirmed: false,
    });

    expect(result).toMatchObject({ status: "SUCCEEDED", acceptedCount: 2, snapshotCount: 2 });
    expect(port.commits).toHaveLength(1);
    expect(port.commits[0]?.rows.map((row) => row.effectiveAt)).toEqual([
      "2026-07-14T00:00:00.000Z",
      "2026-07-14T00:00:00.000Z",
    ]);
    expect(port.commits[0]?.expectedDecisionSha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rejects changed bytes, digest, timezone, mode, and expired tokens before commit", async () => {
    const port = new FakeImportPort();
    const clock = new MutableClock(Date.parse("2026-07-14T00:00:00.000Z"));
    const services = createServices(port, clock);
    const preview = await services.preview.preview({
      csv: CSV,
      mode: "ADD_NEW_ONLY",
      timezone: "UTC",
    });
    const base = {
      previewToken: preview.previewToken,
      contentSha256: preview.contentSha256,
      csvText: CSV,
      mode: "ADD_NEW_ONLY" as const,
      timezone: "UTC",
      fileName: null,
      resetConfirmed: false,
    };

    await expect(services.confirm.confirm({ ...base, csvText: `${CSV}\n` })).rejects.toMatchObject({
      code: "IMPORT_CONTENT_MISMATCH",
      status: 409,
    });
    await expect(
      services.confirm.confirm({ ...base, contentSha256: "a".repeat(64) }),
    ).rejects.toMatchObject({ code: "IMPORT_CONTENT_MISMATCH" });
    await expect(
      services.confirm.confirm({ ...base, timezone: "Asia/Singapore" }),
    ).rejects.toMatchObject({ code: "IMPORT_PREVIEW_MISMATCH" });
    await expect(
      services.confirm.confirm({ ...base, mode: "RESET_MATCHING" }),
    ).rejects.toMatchObject({ code: "IMPORT_PREVIEW_MISMATCH" });

    clock.timestampMs += 15 * 60 * 1_000;
    await expect(services.confirm.confirm(base)).rejects.toMatchObject({
      code: "IMPORT_PREVIEW_EXPIRED",
      status: 410,
    });
    expect(port.commits).toHaveLength(0);
  });

  it("detects current-position drift and requires explicit reset acknowledgement", async () => {
    const port = new FakeImportPort();
    const clock = new MutableClock(Date.parse("2026-07-14T00:00:00.000Z"));
    const services = createServices(port, clock);
    const safePreview = await services.preview.preview({
      csv: CSV,
      mode: "ADD_NEW_ONLY",
      timezone: "UTC",
    });
    port.positions = [{ assetId: UUID_A, providerSymbol: "AAPL", quantity: "1" }];

    await expect(
      services.confirm.confirm({
        previewToken: safePreview.previewToken,
        contentSha256: safePreview.contentSha256,
        csvText: CSV,
        mode: "ADD_NEW_ONLY",
        timezone: "UTC",
        fileName: null,
        resetConfirmed: false,
      }),
    ).rejects.toMatchObject({ code: "IMPORT_PREVIEW_DRIFT", status: 409 });

    const resetPreview = await services.preview.preview({
      csv: CSV,
      mode: "RESET_MATCHING",
      timezone: "UTC",
    });
    await expect(
      services.confirm.confirm({
        previewToken: resetPreview.previewToken,
        contentSha256: resetPreview.contentSha256,
        csvText: CSV,
        mode: "RESET_MATCHING",
        timezone: "UTC",
        fileName: null,
        resetConfirmed: false,
      }),
    ).rejects.toMatchObject({ code: "RESET_CONFIRMATION_REQUIRED", status: 400 });
    expect(port.commits).toHaveLength(0);
  });

  it("returns row/field errors in preview and never issues a confirmable plan", async () => {
    const port = new FakeImportPort();
    const clock = new MutableClock(Date.parse("2026-07-14T00:00:00.000Z"));
    const { preview } = createServices(port, clock);
    const result = await preview.preview({
      csv: `${HEADER}\nAAPL,not-a-number,10,,,us_stock`,
      mode: "ADD_NEW_ONLY",
      timezone: "UTC",
    });

    expect(result).toMatchObject({ invalidCount: 1, canConfirm: false });
    expect(result.rows[0]?.issues).toEqual([
      expect.objectContaining({ row: 2, field: "shares", code: "INVALID_DECIMAL" }),
    ]);
    expect(port.commits).toHaveLength(0);
  });

  it("records only bounded failure metadata on an atomic commit failure", async () => {
    const port = new FakeImportPort();
    port.commitSuccessfulImport = async () => {
      throw new Error("SQL failed with private notes and C:\\Users\\name\\data.sqlite");
    };
    const clock = new MutableClock(Date.parse("2026-07-14T00:00:00.000Z"));
    const services = createServices(port, clock);
    const preview = await services.preview.preview({
      csv: CSV,
      mode: "ADD_NEW_ONLY",
      timezone: "UTC",
    });

    await expect(
      services.confirm.confirm({
        previewToken: preview.previewToken,
        contentSha256: preview.contentSha256,
        csvText: CSV,
        mode: "ADD_NEW_ONLY",
        timezone: "UTC",
        fileName: null,
        resetConfirmed: false,
      }),
    ).rejects.toMatchObject({ code: "IMPORT_COMMIT_FAILED", status: 500 });
    expect(port.failures).toHaveLength(1);
    expect(JSON.stringify(port.failures[0])).not.toContain("private notes");
    expect(JSON.stringify(port.failures[0])).not.toContain("Users");
    expect(JSON.stringify(port.failures[0])).not.toContain(CSV);
  });
});
