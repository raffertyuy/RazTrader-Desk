import { createHmac } from "node:crypto";

import { describe, expect, it } from "vitest";

import { computeImportDecisionDigest, planImportPreview } from "@/domain/imports/import-preview";
import {
  sanitizeImportFileName,
  validateImportRow,
  validateImportRows,
} from "@/domain/imports/import-row";
import {
  type ImportPreviewTokenClaims,
  computeCsvSha256,
  createImportPreviewToken,
  verifyImportPreviewToken,
} from "@/domain/imports/preview-token";

const PREVIEW_SECRET = "a".repeat(32);
const BASE_PREVIEW_CLAIMS: ImportPreviewTokenClaims = {
  contentSha256: "b".repeat(64),
  decisionSha256: "c".repeat(64),
  mode: "ADD_NEW_ONLY",
  timezone: "Asia/Singapore",
  issuedAtMs: 1_000,
  expiresAtMs: 901_000,
};

function signRawPreviewPayload(payloadText: string): string {
  const payload = Buffer.from(payloadText, "utf8").toString("base64url");
  const signature = createHmac("sha256", PREVIEW_SECRET)
    .update(`v1.${payload}`, "utf8")
    .digest("base64url");
  return `v1.${payload}.${signature}`;
}

function validRow(
  rowNumber: number,
  values: readonly [string, string, string, string, string, string],
) {
  const result = validateImportRow(
    { rowNumber, values: [...values] },
    { timezone: "Asia/Singapore" },
  );
  if (!result.success) throw new Error(JSON.stringify(result.issues));
  return result.data;
}

describe("import row normalization", () => {
  it("normalizes representative US, Singapore, forex, and date inputs", () => {
    expect(validRow(2, ["BRK.B", "1.2500", "0.50", "", " note ", "us_stock"])).toMatchObject({
      providerSymbol: "BRK-B",
      displaySymbol: "BRK.B",
      shares: "1.2500",
      averageCost: "0.50",
      currency: "USD",
      assetType: "US_STOCK",
      notesMarkdown: " note ",
      effectiveAtOrigin: "CONFIRMATION_TIME",
    });
    expect(validRow(3, ["ES3", "1", "1", "2026-01-02", "", "sg_stock"])).toMatchObject({
      providerSymbol: "ES3.SI",
      currency: "SGD",
      effectiveAt: "2026-01-01T16:00:00.000Z",
      effectiveAtOrigin: "INPUT",
    });
    expect(validRow(4, ["USD/SGD", "1", "1", "", "", "forex"])).toMatchObject({
      providerSymbol: "USDSGD=X",
      displaySymbol: "USD/SGD",
      currency: "SGD",
      assetType: "FOREX",
    });
  });

  it("reports every independent hostile field instead of partially accepting a row", () => {
    const result = validateImportRow(
      {
        rowNumber: 9,
        values: ["BAD SYMBOL", "1e3", "-1", "2026-13-40", "n".repeat(8_193), "bond"],
      },
      { timezone: "UTC" },
    );

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.issues.map(({ field, code }) => [field, code])).toEqual(
        expect.arrayContaining([
          ["symbol", "INVALID_SYMBOL"],
          ["shares", "INVALID_DECIMAL"],
          ["avg_cost", "INVALID_DECIMAL"],
          ["date", "INVALID_DATE"],
          ["notes", "NOTES_TOO_LONG"],
          ["asset_type", "INVALID_ASSET_TYPE"],
        ]),
      );
    }
  });

  it("keeps only a bounded basename for optional import provenance", () => {
    expect(sanitizeImportFileName("C:\\Users\\person\\private\\positions.csv")).toBe(
      "positions.csv",
    );
    expect(sanitizeImportFileName(`/${"a".repeat(300)}.csv`)?.length).toBe(255);
    expect(sanitizeImportFileName("\u0000\u0001")).toBeNull();
    expect(sanitizeImportFileName(" / ")).toBeNull();
  });

  it("validates a mixed batch row-by-row without hiding valid rows", () => {
    const results = validateImportRows(
      [
        { rowNumber: 2, values: ["AAPL", "1", "1", "", "", "us_stock"] },
        { rowNumber: 3, values: ["USD", "1", "1", "", "", "forex"] },
      ],
      { timezone: "UTC" },
    );

    expect(results.map((result) => result.success)).toEqual([true, false]);
  });
});

describe("planImportPreview", () => {
  const aapl = validRow(2, ["AAPL", "1", "10", "", "", "us_stock"]);
  const es3 = validRow(3, ["ES3", "2", "2", "", "", "sg_stock"]);

  it("creates closed-history rows while skipping an existing open position in safe mode", () => {
    const preview = planImportPreview([aapl, es3], {
      mode: "ADD_NEW_ONLY",
      currentPositions: [
        { assetId: "11111111-1111-4111-8111-111111111111", providerSymbol: "AAPL", quantity: "3" },
        {
          assetId: "22222222-2222-4222-8222-222222222222",
          providerSymbol: "ES3.SI",
          quantity: "0",
        },
      ],
    });

    expect(preview.rows.map((row) => row.decision)).toEqual(["SKIP_EXISTING", "CREATE"]);
    expect(preview).toMatchObject({ createCount: 1, skipCount: 1, invalidCount: 0 });
  });

  it("resets only an existing nonzero position in reset mode", () => {
    const preview = planImportPreview([aapl, es3], {
      mode: "RESET_MATCHING",
      currentPositions: [
        { assetId: "11111111-1111-4111-8111-111111111111", providerSymbol: "AAPL", quantity: "3" },
      ],
    });

    expect(preview.rows.map((row) => row.decision)).toEqual(["RESET", "CREATE"]);
    expect(preview).toMatchObject({ createCount: 1, resetCount: 1, canConfirm: true });
  });

  it("marks every repeated canonical symbol invalid without order dependence", () => {
    const dotted = validRow(2, ["BRK.B", "1", "10", "", "", "us_stock"]);
    const alias = validRow(3, ["BRK-B", "2", "10", "", "", "us_stock"]);
    const preview = planImportPreview([dotted, alias], {
      mode: "ADD_NEW_ONLY",
      currentPositions: [],
    });

    expect(preview.rows.map((row) => row.decision)).toEqual(["INVALID", "INVALID"]);
    expect(
      preview.rows.every((row) => row.issues.some(({ code }) => code === "DUPLICATE_SYMBOL")),
    ).toBe(true);
    expect(preview).toMatchObject({ invalidCount: 2, canConfirm: false });
  });
});

describe("preview token and digest helpers", () => {
  it("hashes exact UTF-8 bytes and produces an order-independent decision digest", () => {
    expect(computeCsvSha256("é")).toBe(
      "4a99557e4033c3539de2eb65472017cad5f9557f7a0625a09f1c3f6e2ba69c4c",
    );
    expect(computeCsvSha256(new TextEncoder().encode("é"))).toBe(computeCsvSha256("é"));

    const decisions = [
      { rowNumber: 3, providerSymbol: "ES3.SI", decision: "CREATE" as const, assetId: null },
      { rowNumber: 2, providerSymbol: "AAPL", decision: "SKIP_EXISTING" as const, assetId: "a" },
    ];
    expect(computeImportDecisionDigest(decisions)).toBe(
      computeImportDecisionDigest([...decisions].reverse()),
    );
  });

  it("round-trips bounded claims without CSV or notes and rejects tampering or expiry", () => {
    const token = createImportPreviewToken(BASE_PREVIEW_CLAIMS, PREVIEW_SECRET);

    expect(token.length).toBeLessThanOrEqual(512);
    expect(token).not.toMatch(/csvText|notes/);
    expect(verifyImportPreviewToken(token, PREVIEW_SECRET, 900_999)).toEqual(BASE_PREVIEW_CLAIMS);
    expect(() =>
      verifyImportPreviewToken(`${token.slice(0, -1)}x`, PREVIEW_SECRET, 2_000),
    ).toThrow();
    expect(() => verifyImportPreviewToken(token, PREVIEW_SECRET, 901_001)).toThrowError(
      expect.objectContaining({ code: "PREVIEW_TOKEN_EXPIRED" }),
    );
  });

  it("rejects representative invalid claims, secrets, timezones, and clocks", () => {
    expect(() =>
      createImportPreviewToken(
        { ...BASE_PREVIEW_CLAIMS, extra: true } as ImportPreviewTokenClaims,
        PREVIEW_SECRET,
      ),
    ).toThrowError(expect.objectContaining({ code: "INVALID_PREVIEW_TOKEN" }));
    expect(() =>
      createImportPreviewToken(
        { ...BASE_PREVIEW_CLAIMS, mode: "MERGE" } as unknown as ImportPreviewTokenClaims,
        PREVIEW_SECRET,
      ),
    ).toThrowError(expect.objectContaining({ code: "INVALID_PREVIEW_TOKEN" }));
    expect(() =>
      createImportPreviewToken({ ...BASE_PREVIEW_CLAIMS, timezone: "Not/A_Zone" }, PREVIEW_SECRET),
    ).toThrowError(expect.objectContaining({ code: "INVALID_PREVIEW_TOKEN" }));
    expect(() => createImportPreviewToken(BASE_PREVIEW_CLAIMS, "too-short")).toThrowError(
      expect.objectContaining({ code: "INVALID_PREVIEW_TOKEN" }),
    );

    const token = createImportPreviewToken(BASE_PREVIEW_CLAIMS, PREVIEW_SECRET);
    expect(() => verifyImportPreviewToken(token, PREVIEW_SECRET, Number.NaN)).toThrowError(
      expect.objectContaining({ code: "INVALID_PREVIEW_TOKEN" }),
    );
  });

  it("rejects malformed, wrongly versioned, and invalidly encoded token envelopes", () => {
    const token = createImportPreviewToken(BASE_PREVIEW_CLAIMS, PREVIEW_SECRET);
    const [, payload] = token.split(".");

    for (const malformed of [
      "short",
      "x".repeat(513),
      `v2.${payload}.${"A".repeat(43)}`,
      `v1.${payload}.AA`,
      signRawPreviewPayload("{"),
    ]) {
      expect(() => verifyImportPreviewToken(malformed, PREVIEW_SECRET, 2_000)).toThrowError(
        expect.objectContaining({ code: "INVALID_PREVIEW_TOKEN" }),
      );
    }
  });
});
