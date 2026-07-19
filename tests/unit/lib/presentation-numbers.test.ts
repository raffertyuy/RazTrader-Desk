import { describe, expect, it } from "vitest";

import {
  formatDecimal,
  formatFxRate,
  formatInteger,
  formatMoney,
  formatPercent,
  formatPrice,
  formatQuantity,
  formatRatio,
} from "@/lib/presentation/numbers";

describe("financial number presentation", () => {
  it("rounds display values without binary floating-point coercion", () => {
    expect(formatMoney("12345678901234567890.125")).toBe("12,345,678,901,234,567,890.13");
    expect(formatDecimal("-0.004", { maximumFractionDigits: 2 })).toBe("0");
  });

  it("uses two decimals for percentages and at most two for ratios and money", () => {
    expect(formatPercent("0.6311102")).toBe("0.63");
    expect(formatPercent("1")).toBe("1.00");
    expect(formatRatio("38.46182")).toBe("38.46");
    expect(formatMoney("317.31000")).toBe("317.31");
  });

  it("keeps market-relevant precision for US, Singapore, and forex prices", () => {
    expect(formatPrice("317.019989", { assetType: "US_STOCK", currency: "USD" })).toBe("317.02");
    expect(formatPrice("0.12345", { assetType: "US_STOCK", currency: "USD" })).toBe("0.1235");
    expect(formatPrice("5.565", { assetType: "SG_STOCK", currency: "SGD" })).toBe("5.565");
    expect(formatPrice("1.35678", { assetType: "FOREX", currency: "SGD" })).toBe("1.3568");
    expect(formatFxRate("1.3")).toBe("1.3000");
  });

  it("formats counts and display quantities independently", () => {
    expect(formatInteger("43214700")).toBe("43,214,700");
    expect(formatQuantity("12.345678")).toBe("12.3457");
  });
});
