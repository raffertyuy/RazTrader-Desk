import {
  calculatedSignedDecimalStringSchema,
  decimal,
  positiveDecimalStringSchema,
  toDecimalString,
} from "../shared/decimal";
import { currencyCodeSchema, instantSchema } from "../shared/schemas";

export type FreshnessState =
  "LIVEISH" | "DELAYED" | "FRESH" | "CACHED" | "STALE" | "UNAVAILABLE" | "NOT_APPLICABLE";

export interface FxQuote {
  readonly baseCurrency: string;
  readonly quoteCurrency: string;
  readonly rate: string;
  readonly providerSymbol: string;
  readonly sourceTimestamp: string;
  readonly freshness: FreshnessState;
}

export type FxConversionDirection = "DIRECT" | "INVERTED" | "IDENTITY";

export interface FxConversion {
  readonly direction: FxConversionDirection;
  readonly freshness: FreshnessState;
  readonly fromCurrency: string;
  readonly providerSymbol: string | null;
  readonly rate: string;
  readonly sourceTimestamp: string | null;
  readonly toCurrency: string;
}

export type FxConversionErrorCode =
  | "INVALID_CURRENCY"
  | "INVALID_RATE"
  | "INVALID_PROVIDER_SYMBOL"
  | "INVALID_SOURCE_TIMESTAMP"
  | "INVALID_FRESHNESS"
  | "INVALID_AMOUNT";

export class FxConversionError extends Error {
  public constructor(
    public readonly code: FxConversionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "FxConversionError";
  }
}

const FRESHNESS_STATES = new Set<FreshnessState>([
  "LIVEISH",
  "DELAYED",
  "FRESH",
  "CACHED",
  "STALE",
  "UNAVAILABLE",
  "NOT_APPLICABLE",
]);

function validateCurrency(value: string): string {
  if (!currencyCodeSchema.safeParse(value).success) {
    throw new FxConversionError(
      "INVALID_CURRENCY",
      "FX currencies must be uppercase three-letter codes",
    );
  }
  return value;
}

export function canonicalFxPair(fromCurrency: string, toCurrency: string): string {
  return `${validateCurrency(fromCurrency)}${validateCurrency(toCurrency)}=X`;
}

function validateQuote(quote: FxQuote): string {
  validateCurrency(quote.baseCurrency);
  validateCurrency(quote.quoteCurrency);
  const rate = positiveDecimalStringSchema.safeParse(quote.rate);
  if (!rate.success) {
    throw new FxConversionError("INVALID_RATE", "FX rate must be a positive decimal");
  }
  if (quote.providerSymbol !== canonicalFxPair(quote.baseCurrency, quote.quoteCurrency)) {
    throw new FxConversionError(
      "INVALID_PROVIDER_SYMBOL",
      "FX provider symbol does not match its currency pair",
    );
  }
  if (!instantSchema.safeParse(quote.sourceTimestamp).success) {
    throw new FxConversionError(
      "INVALID_SOURCE_TIMESTAMP",
      "FX quote source timestamp must be a valid UTC instant",
    );
  }
  if (!FRESHNESS_STATES.has(quote.freshness)) {
    throw new FxConversionError("INVALID_FRESHNESS", "FX quote freshness state is invalid");
  }
  return toDecimalString(rate.data);
}

function fromQuote(
  quote: FxQuote,
  fromCurrency: string,
  toCurrency: string,
  direction: Exclude<FxConversionDirection, "IDENTITY">,
): FxConversion {
  const quoteRate = validateQuote(quote);
  return {
    direction,
    freshness: quote.freshness,
    fromCurrency,
    providerSymbol: quote.providerSymbol,
    rate: direction === "DIRECT" ? quoteRate : toDecimalString(decimal(1).dividedBy(quoteRate)),
    sourceTimestamp: quote.sourceTimestamp,
    toCurrency,
  };
}

export function selectFxConversion(
  fromCurrency: string,
  toCurrency: string,
  quotes: readonly FxQuote[],
): FxConversion | null {
  const from = validateCurrency(fromCurrency);
  const to = validateCurrency(toCurrency);
  if (from === to) {
    return {
      direction: "IDENTITY",
      freshness: "FRESH",
      fromCurrency: from,
      providerSymbol: null,
      rate: "1",
      sourceTimestamp: null,
      toCurrency: to,
    };
  }

  const direct = quotes.find((quote) => quote.baseCurrency === from && quote.quoteCurrency === to);
  if (direct) {
    return fromQuote(direct, from, to, "DIRECT");
  }

  const inverse = quotes.find((quote) => quote.baseCurrency === to && quote.quoteCurrency === from);
  return inverse ? fromQuote(inverse, from, to, "INVERTED") : null;
}

export function convertAmount(amount: string, conversion: FxConversion): string {
  const parsedAmount = calculatedSignedDecimalStringSchema.safeParse(amount);
  if (!parsedAmount.success) {
    throw new FxConversionError("INVALID_AMOUNT", "FX amount must be a canonical decimal");
  }
  const parsedRate = positiveDecimalStringSchema.safeParse(conversion.rate);
  if (!parsedRate.success) {
    throw new FxConversionError("INVALID_RATE", "FX conversion rate must be positive");
  }
  validateCurrency(conversion.fromCurrency);
  validateCurrency(conversion.toCurrency);
  return toDecimalString(decimal(parsedAmount.data).times(parsedRate.data));
}
