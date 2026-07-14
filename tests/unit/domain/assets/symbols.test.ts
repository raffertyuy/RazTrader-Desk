import { describe, expect, it } from "vitest";

import {
  SymbolNormalizationError,
  canonicalProviderIdentity,
  normalizeSymbol,
} from "../../../../src/domain/assets/symbols";

describe("asset symbol normalization", () => {
  it("preserves BRK.B for display and maps it to Yahoo BRK-B", () => {
    expect(normalizeSymbol("brk.b", "US")).toEqual({
      assetType: "US_STOCK",
      displaySymbol: "BRK.B",
      metadataSource: "INFERRED",
      nativeCurrency: "USD",
      providerSymbol: "BRK-B",
    });
  });

  it("adds the Singapore suffix without changing the friendly input", () => {
    expect(normalizeSymbol(" ES3 ", "SG")).toEqual({
      assetType: "SG_STOCK",
      displaySymbol: "ES3",
      metadataSource: "INFERRED",
      nativeCurrency: "SGD",
      providerSymbol: "ES3.SI",
    });
    expect(canonicalProviderIdentity("YAHOO", "ES3.SI")).toBe(
      canonicalProviderIdentity("YAHOO", normalizeSymbol("ES3", "sg_stock").providerSymbol),
    );
  });

  it("canonicalizes slash, compact, and Yahoo forex forms", () => {
    for (const input of ["USD/SGD", "usdsgd", "USDSGD=X"]) {
      expect(normalizeSymbol(input, "FOREX")).toEqual({
        assetType: "FOREX",
        baseCurrency: "USD",
        displaySymbol: "USD/SGD",
        metadataSource: "INFERRED",
        nativeCurrency: "SGD",
        providerSymbol: "USDSGD=X",
        quoteCurrency: "SGD",
      });
    }
  });

  it("rejects ambiguous or unsafe symbols", () => {
    expect(() => normalizeSymbol("USD/SGD", "US")).toThrow(SymbolNormalizationError);
    expect(() => normalizeSymbol("AAPL?url=https://example.com", "US")).toThrow(
      SymbolNormalizationError,
    );
    expect(() => normalizeSymbol("USDSG=X", "FOREX")).toThrow(SymbolNormalizationError);
  });
});
