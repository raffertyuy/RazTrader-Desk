export type SupportedAssetType = "US_STOCK" | "US_ETF" | "SG_STOCK" | "SG_ETF" | "FOREX";

export type AssetTypeHint =
  | "US"
  | "SG"
  | "FOREX"
  | "US_STOCK"
  | "US_ETF"
  | "SG_STOCK"
  | "SG_ETF"
  | "us_stock"
  | "us_etf"
  | "sg_stock"
  | "sg_etf"
  | "forex";

export interface NormalizedEquitySymbol {
  readonly assetType: Exclude<SupportedAssetType, "FOREX">;
  readonly displaySymbol: string;
  readonly metadataSource: "INFERRED";
  readonly nativeCurrency: "USD" | "SGD";
  readonly providerSymbol: string;
}

export interface NormalizedForexSymbol {
  readonly assetType: "FOREX";
  readonly baseCurrency: string;
  readonly displaySymbol: string;
  readonly metadataSource: "INFERRED";
  readonly nativeCurrency: string;
  readonly providerSymbol: string;
  readonly quoteCurrency: string;
}

export type NormalizedSymbol = NormalizedEquitySymbol | NormalizedForexSymbol;

export type SymbolNormalizationErrorCode =
  | "EMPTY_SYMBOL"
  | "INVALID_ASSET_HINT"
  | "INVALID_SYMBOL"
  | "INVALID_FOREX_PAIR"
  | "AMBIGUOUS_SYMBOL";

export class SymbolNormalizationError extends Error {
  public constructor(
    public readonly code: SymbolNormalizationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "SymbolNormalizationError";
  }
}

function normalizeHint(hint: string): SupportedAssetType {
  switch (hint.trim().toUpperCase()) {
    case "US":
    case "US_STOCK":
      return "US_STOCK";
    case "US_ETF":
      return "US_ETF";
    case "SG":
    case "SG_STOCK":
      return "SG_STOCK";
    case "SG_ETF":
      return "SG_ETF";
    case "FOREX":
      return "FOREX";
    default:
      throw new SymbolNormalizationError("INVALID_ASSET_HINT", "Unsupported asset-type hint");
  }
}

function validateRawSymbol(rawSymbol: string): string {
  const value = rawSymbol.trim().toUpperCase();
  if (value.length === 0) {
    throw new SymbolNormalizationError("EMPTY_SYMBOL", "A symbol is required");
  }
  if (value.length > 32 || !/^[A-Z0-9.^:=/-]+$/.test(value)) {
    throw new SymbolNormalizationError("INVALID_SYMBOL", "Symbol contains unsupported characters");
  }
  return value;
}

function normalizeForex(value: string): NormalizedForexSymbol {
  let compact: string;
  if (/^[A-Z]{3}\/[A-Z]{3}$/.test(value)) {
    compact = value.replace("/", "");
  } else if (/^[A-Z]{6}$/.test(value)) {
    compact = value;
  } else if (/^[A-Z]{6}=X$/.test(value)) {
    compact = value.slice(0, 6);
  } else {
    throw new SymbolNormalizationError(
      "INVALID_FOREX_PAIR",
      "Forex symbols must contain two three-letter currencies",
    );
  }

  const baseCurrency = compact.slice(0, 3);
  const quoteCurrency = compact.slice(3);
  if (baseCurrency === quoteCurrency) {
    throw new SymbolNormalizationError("INVALID_FOREX_PAIR", "Forex currencies must be different");
  }

  return {
    assetType: "FOREX",
    baseCurrency,
    displaySymbol: `${baseCurrency}/${quoteCurrency}`,
    metadataSource: "INFERRED",
    nativeCurrency: quoteCurrency,
    providerSymbol: `${compact}=X`,
    quoteCurrency,
  };
}

export function normalizeSymbol(rawSymbol: string, hint: AssetTypeHint | string): NormalizedSymbol {
  const assetType = normalizeHint(hint);
  const value = validateRawSymbol(rawSymbol);

  if (assetType === "FOREX") {
    return normalizeForex(value);
  }
  if (value.includes("/") || value.endsWith("=X")) {
    throw new SymbolNormalizationError(
      "AMBIGUOUS_SYMBOL",
      "A forex-shaped symbol requires the FOREX hint",
    );
  }
  if (!/^[A-Z0-9^][A-Z0-9.^:-]{0,31}$/.test(value)) {
    throw new SymbolNormalizationError("INVALID_SYMBOL", "Unsupported equity symbol form");
  }

  if (assetType === "SG_STOCK" || assetType === "SG_ETF") {
    const withoutSuffix = value.endsWith(".SI") ? value.slice(0, -3) : value;
    if (withoutSuffix.length === 0 || withoutSuffix.includes(".")) {
      throw new SymbolNormalizationError("INVALID_SYMBOL", "Unsupported Singapore symbol form");
    }
    return {
      assetType,
      displaySymbol: withoutSuffix,
      metadataSource: "INFERRED",
      nativeCurrency: "SGD",
      providerSymbol: `${withoutSuffix}.SI`,
    };
  }

  return {
    assetType,
    displaySymbol: value,
    metadataSource: "INFERRED",
    nativeCurrency: "USD",
    providerSymbol: value.replaceAll(".", "-"),
  };
}

export function canonicalProviderIdentity(provider: string, providerSymbol: string): string {
  const normalizedProvider = provider.trim().toUpperCase();
  const normalizedSymbol = providerSymbol.trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_-]{0,31}$/.test(normalizedProvider)) {
    throw new SymbolNormalizationError("INVALID_SYMBOL", "Invalid provider identity");
  }
  validateRawSymbol(normalizedSymbol);
  return `${normalizedProvider}:${normalizedSymbol}`;
}
