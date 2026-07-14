import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createBackupExportHandler,
  createBackupRestoreConfirmHandler,
  createBackupRestorePreviewHandler,
} from "@/app/api/v1/backups/handlers";
import { createAiContextHandler } from "@/app/api/v1/ai/context/handler";
import { IdempotencyRepository } from "@/infrastructure/repositories/idempotency-repository";

import { createTestDatabase, type TestDatabase } from "../db/test-database";

const ORIGIN = "http://127.0.0.1:3000";
const INSTANT = "2026-07-14T00:00:00.000Z";

function request(path: string, body: unknown, idempotencyKey = "backup-restore-key-0001"): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      host: "127.0.0.1:3000",
      "idempotency-key": idempotencyKey,
      origin: ORIGIN,
      "sec-fetch-site": "same-origin",
    },
    body: JSON.stringify(body),
  });
}

describe("backup and context route handlers", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  it("downloads raw strict backup JSON with safe no-store headers", async () => {
    const document = {
      schema: "raz-trader-watchlist-backup",
      schemaVersion: "1.0",
      exportedAt: INSTANT,
      checksumSha256: "a".repeat(64),
    };
    const handler = createBackupExportHandler({
      service: { exportBackup: vi.fn(async () => document) },
    });
    const response = await handler();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-disposition")).toMatch(
      /^attachment; filename="raz-trader-backup-[0-9TZ-]+\.json"$/,
    );
    expect(await response.json()).toEqual(document);
  });

  it("previews bounded raw backup JSON and confirms through same-origin JSON", async () => {
    const previewRestore = vi.fn(async () => ({ restoreToken: "r".repeat(32) }));
    const previewHandler = createBackupRestorePreviewHandler({
      service: { previewRestore },
    });
    const rawDocument = { schema: "raz-trader-watchlist-backup" };
    const previewResponse = await previewHandler(
      request("/api/v1/backups/restore/preview", rawDocument),
    );
    expect(previewResponse.status).toBe(200);
    expect(previewRestore).toHaveBeenCalledWith(JSON.stringify(rawDocument));

    const confirmRestore = vi.fn(async () => ({ replacedExisting: true }));
    const confirmHandler = createBackupRestoreConfirmHandler({
      service: { confirmRestore },
    });
    const confirmation = {
      restoreToken: "r".repeat(32),
      checksumSha256: "a".repeat(64),
      replaceExistingConfirmed: true,
    };
    const confirmResponse = await confirmHandler(
      request("/api/v1/backups/restore/confirm", confirmation),
    );
    expect(confirmResponse.status).toBe(200);
    expect(confirmRestore).toHaveBeenCalledWith(confirmation);
  });

  it("serves raw read-only context with no mutation handler or cacheability", async () => {
    const document = {
      schema: "raz-trader-watchlist-ai-context",
      schemaVersion: "1.0",
      generatedAt: INSTANT,
      readOnly: true,
    };
    const handler = createAiContextHandler({ service: { generate: vi.fn(async () => document) } });
    const response = await handler();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual(document);
  });

  it("durably replays restore confirmation and rejects changed confirmation content", async () => {
    database = createTestDatabase();
    const confirmRestore = vi.fn(async () => ({
      restoredAt: INSTANT,
      schemaVersion: "1.0",
      replacedExisting: true,
    }));
    const handler = createBackupRestoreConfirmHandler({
      idempotency: new IdempotencyRepository(database.client),
      nowMs: () => 1_700_000_000_000,
      service: { confirmRestore },
    });
    const confirmation = {
      restoreToken: "r".repeat(32),
      checksumSha256: "a".repeat(64),
      replaceExistingConfirmed: true,
    };

    const first = await handler(
      request("/api/v1/backups/restore/confirm", confirmation, "restore-replay-key-0001"),
    );
    const replay = await handler(
      request("/api/v1/backups/restore/confirm", confirmation, "restore-replay-key-0001"),
    );
    expect(first.status).toBe(200);
    expect(replay.status).toBe(200);
    expect(await replay.json()).toMatchObject({
      data: { restoredAt: INSTANT, schemaVersion: "1.0", replacedExisting: true },
    });
    expect(confirmRestore).toHaveBeenCalledTimes(1);

    const conflict = await handler(
      request(
        "/api/v1/backups/restore/confirm",
        { ...confirmation, replaceExistingConfirmed: false },
        "restore-replay-key-0001",
      ),
    );
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toMatchObject({ error: { code: "IDEMPOTENCY_CONFLICT" } });
    expect(confirmRestore).toHaveBeenCalledTimes(1);
  });
});
