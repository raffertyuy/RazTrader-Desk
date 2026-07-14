import { afterEach, describe, expect, it, vi } from "vitest";

import { createImportConfirmHandler } from "@/app/api/v1/imports/positions/confirm/handler";
import { createImportPreviewHandler } from "@/app/api/v1/imports/positions/preview/handler";
import { IdempotencyRepository } from "@/infrastructure/repositories/idempotency-repository";

import { createTestDatabase, type TestDatabase } from "../db/test-database";

const ORIGIN = "http://127.0.0.1:3000";
const CSV = "symbol,shares,avg_cost,date,notes,asset_type\nAAPL,1,10,,,us_stock";

function jsonRequest(
  path: string,
  body: unknown,
  origin = ORIGIN,
  idempotencyKey = "import-confirm-key-0001",
): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      host: "127.0.0.1:3000",
      "idempotency-key": idempotencyKey,
      origin,
      "sec-fetch-site": "same-origin",
    },
    body: JSON.stringify(body),
  });
}

describe("import route handlers", () => {
  let database: TestDatabase | undefined;

  afterEach(() => {
    database?.cleanup();
    database = undefined;
  });

  it("accepts pasted CSV preview input and returns the common no-store envelope", async () => {
    const preview = vi.fn(async () => ({
      previewToken: "x".repeat(32),
      expiresAt: "2026-07-14T00:15:00.000Z",
      contentSha256: "a".repeat(64),
      mode: "ADD_NEW_ONLY" as const,
      safeFileName: null,
      dataRowCount: 1,
      createCount: 1,
      skipCount: 0,
      resetCount: 0,
      invalidCount: 0,
      canConfirm: true,
      rows: [],
      issues: [],
    }));
    const handler = createImportPreviewHandler({ service: { preview } });

    const response = await handler(
      jsonRequest("/api/v1/imports/positions/preview", {
        csvText: CSV,
        mode: "ADD_NEW_ONLY",
        fileName: null,
        timezone: "UTC",
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ data: { createCount: 1, canConfirm: true } });
    expect(preview).toHaveBeenCalledWith({
      csv: CSV,
      mode: "ADD_NEW_ONLY",
      fileName: null,
      timezone: "UTC",
    });
  });

  it("supports bounded multipart CSV and rejects cross-origin preview", async () => {
    const preview = vi.fn(async () => ({ ok: true }));
    const handler = createImportPreviewHandler({ service: { preview } });
    const form = new FormData();
    form.set("file", new File([CSV], "positions.csv", { type: "text/csv" }));
    form.set("mode", "ADD_NEW_ONLY");
    form.set("timezone", "UTC");
    const allowed = new Request(`${ORIGIN}/api/v1/imports/positions/preview`, {
      method: "POST",
      headers: { host: "127.0.0.1:3000", origin: ORIGIN, "sec-fetch-site": "same-origin" },
      body: form,
    });
    expect((await handler(allowed)).status).toBe(200);

    const forbidden = jsonRequest(
      "/api/v1/imports/positions/preview",
      { csvText: CSV, mode: "ADD_NEW_ONLY", fileName: null, timezone: "UTC" },
      "https://attacker.test",
    );
    const response = await handler(forbidden);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: "ORIGIN_NOT_ALLOWED" } });
  });

  it("validates confirmation transport and delegates the exact original CSV", async () => {
    const confirm = vi.fn(async () => ({ status: "SUCCEEDED" }));
    const handler = createImportConfirmHandler({ service: { confirm } });
    const input = {
      previewToken: "x".repeat(32),
      contentSha256: "a".repeat(64),
      csvText: CSV,
      mode: "ADD_NEW_ONLY" as const,
      timezone: "UTC",
      fileName: null,
      resetConfirmed: false,
    };
    const response = await handler(jsonRequest("/api/v1/imports/positions/confirm", input));

    expect(response.status).toBe(200);
    expect(confirm).toHaveBeenCalledWith(input);
    expect(await response.json()).toMatchObject({ data: { status: "SUCCEEDED" } });
  });

  it("durably replays import confirmation and maps a changed request hash to conflict", async () => {
    database = createTestDatabase();
    const confirm = vi.fn(async (input: { readonly contentSha256: string }) => ({
      id: "import-batch-1",
      contentSha256: input.contentSha256,
      status: "SUCCEEDED",
    }));
    const handler = createImportConfirmHandler({
      idempotency: new IdempotencyRepository(database.client),
      nowMs: () => 1_700_000_000_000,
      service: { confirm },
    });
    const input = {
      previewToken: "x".repeat(32),
      contentSha256: "a".repeat(64),
      csvText: CSV,
      mode: "ADD_NEW_ONLY" as const,
      timezone: "UTC",
      fileName: null,
      resetConfirmed: false,
    };

    const first = await handler(
      jsonRequest("/api/v1/imports/positions/confirm", input, ORIGIN, "import-replay-key-0001"),
    );
    const replay = await handler(
      jsonRequest("/api/v1/imports/positions/confirm", input, ORIGIN, "import-replay-key-0001"),
    );
    expect(first.status).toBe(200);
    expect(replay.status).toBe(200);
    expect(await replay.json()).toMatchObject({
      data: { id: "import-batch-1", contentSha256: "a".repeat(64) },
    });
    expect(confirm).toHaveBeenCalledTimes(1);

    const conflict = await handler(
      jsonRequest(
        "/api/v1/imports/positions/confirm",
        { ...input, contentSha256: "b".repeat(64) },
        ORIGIN,
        "import-replay-key-0001",
      ),
    );
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toMatchObject({ error: { code: "IDEMPOTENCY_CONFLICT" } });
    expect(confirm).toHaveBeenCalledTimes(1);
  });
});
