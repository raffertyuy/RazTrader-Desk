import { describe, expect, it } from "vitest";

import { CSV_IMPORT_HEADERS, CsvImportError, parsePositionCsv } from "@/domain/imports/csv-parser";
import { validateImportRow } from "@/domain/imports/import-row";

const HEADER = CSV_IMPORT_HEADERS.join(",");

describe("parsePositionCsv", () => {
  it("accepts a BOM and RFC 4180 quoted multiline fields", () => {
    const csv =
      `\uFEFF${HEADER}\r\n` +
      `AAPL,42,274.07,,"Long-term, core",us_stock\r\n` +
      `BRK.B,1,500,,"First line\r\nSecond ""quoted"" line",us_stock`;

    const result = parsePositionCsv(csv);

    expect(result.byteLength).toBe(new TextEncoder().encode(csv).byteLength);
    expect(result.rows).toEqual([
      {
        rowNumber: 2,
        values: ["AAPL", "42", "274.07", "", "Long-term, core", "us_stock"],
      },
      {
        rowNumber: 3,
        values: ["BRK.B", "1", "500", "", 'First line\r\nSecond "quoted" line', "us_stock"],
      },
    ]);
  });

  it("decodes byte input as fatal UTF-8", () => {
    expect(() => parsePositionCsv(Uint8Array.of(0xff, 0xfe))).toThrowError(
      expect.objectContaining({ code: "INVALID_UTF8" }),
    );
  });

  it("requires the exact ordered six-column header", () => {
    expect(() =>
      parsePositionCsv("shares,symbol,avg_cost,date,notes,asset_type\n1,AAPL,1,,,us_stock"),
    ).toThrowError(expect.objectContaining({ code: "INVALID_HEADER", row: 1 }));
  });

  it("maps malformed column counts and unclosed quotes to stable errors", () => {
    expect(() => parsePositionCsv(`${HEADER}\nAAPL,1,1,,missing-column`)).toThrowError(
      expect.objectContaining({ code: "INVALID_COLUMN_COUNT", row: 2 }),
    );
    expect(() => parsePositionCsv(`${HEADER}\nAAPL,1,1,,"never closed,us_stock`)).toThrow(
      CsvImportError,
    );
  });

  it("ignores blank physical lines while retaining a six-blank-value logical row", () => {
    const result = parsePositionCsv(`${HEADER}\n\nAAPL,1,1,,,us_stock\n,,,,,`);

    expect(result.rows.map(({ rowNumber }) => rowNumber)).toEqual([2, 3]);
    expect(result.rows[1]?.values).toEqual(["", "", "", "", "", ""]);
  });

  it("preserves decimal and formula-like note text without evaluating it", () => {
    const notes = "=2+5";
    const parsed = parsePositionCsv(`${HEADER}\nAAPL,1.00,2.000,,"${notes}",us_stock`);
    const validated = validateImportRow(parsed.rows[0]!, { timezone: "UTC" });

    expect(parsed.rows[0]?.values.slice(1, 3)).toEqual(["1.00", "2.000"]);
    expect(validated).toMatchObject({ success: true, data: { notesMarkdown: notes } });
  });
});
