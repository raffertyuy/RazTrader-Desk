import { describe, expect, it } from "vitest";

import {
  CSV_IMPORT_HEADERS,
  CSV_IMPORT_LIMITS,
  assertCsvByteLimit,
  parsePositionCsv,
} from "@/domain/imports/csv-parser";
import { validateImportRow } from "@/domain/imports/import-row";

const HEADER = CSV_IMPORT_HEADERS.join(",");

describe("CSV import limits", () => {
  it("measures the encoded UTF-8 byte size before parsing", () => {
    expect(assertCsvByteLimit("a".repeat(CSV_IMPORT_LIMITS.maxBytes))).toBe(
      CSV_IMPORT_LIMITS.maxBytes,
    );
    expect(() => assertCsvByteLimit("é".repeat(CSV_IMPORT_LIMITS.maxBytes / 2 + 1))).toThrowError(
      expect.objectContaining({ code: "CSV_TOO_LARGE" }),
    );
  });

  it("rejects more than 1,000 data records", () => {
    const rows = Array.from(
      { length: CSV_IMPORT_LIMITS.maxDataRows + 1 },
      (_, index) => `A${index},1,1,,,us_stock`,
    );

    expect(() => parsePositionCsv([HEADER, ...rows].join("\n"))).toThrowError(
      expect.objectContaining({ code: "TOO_MANY_ROWS" }),
    );
  });

  it("rejects a logical record over 16 KiB", () => {
    const oversizedNotes = "x".repeat(CSV_IMPORT_LIMITS.maxRecordBytes + 1);
    expect(() =>
      parsePositionCsv(`${HEADER}\nAAPL,1,1,,"${oversizedNotes}",us_stock`),
    ).toThrowError(expect.objectContaining({ code: "CSV_RECORD_TOO_LARGE" }));
  });

  it("enforces symbol and notes field limits without trimming notes", () => {
    const valid = validateImportRow(
      {
        rowNumber: 2,
        values: ["A".repeat(32), "1", "0", "", "n".repeat(8192), "us_stock"],
      },
      { timezone: "Asia/Singapore" },
    );
    expect(valid.success).toBe(true);

    const invalid = validateImportRow(
      {
        rowNumber: 3,
        values: ["A".repeat(33), "1", "0", "", "n".repeat(8193), "us_stock"],
      },
      { timezone: "Asia/Singapore" },
    );
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      expect(invalid.issues.map((issue) => [issue.field, issue.code])).toEqual(
        expect.arrayContaining([
          ["symbol", "SYMBOL_TOO_LONG"],
          ["notes", "NOTES_TOO_LONG"],
        ]),
      );
    }
  });

  it("parses the supported 1,000-row scale within the five-second requirement", () => {
    const csv = [
      HEADER,
      ...Array.from({ length: 1_000 }, (_, index) => `A${index},1,1,,,us_stock`),
    ].join("\n");
    const startedAt = performance.now();

    const result = parsePositionCsv(csv);

    expect(result.rows).toHaveLength(1_000);
    expect(performance.now() - startedAt).toBeLessThan(5_000);
  });
});
