import { decimal, toDecimalString } from "@/domain/shared/decimal";
import { currencyCodeSchema, instantSchema, ianaTimezoneSchema } from "@/domain/shared/schemas";
import { normalizeNewsItems } from "@/domain/market-data/news";
import type {
  AnalystTargetSnapshot,
  AssetCandidate,
  ChartBar,
  ChartInterval,
  DividendEvent,
  EarningsSnapshot,
  FundamentalSnapshot,
  NormalizedChart,
  NormalizedDividendHistory,
  NormalizedFxQuote,
  NormalizedQuote,
  ProviderAssetRef,
  ProviderNewsItem,
  SplitEvent,
} from "@/domain/market-data/types";

const SYMBOL_PATTERN = /^[A-Z0-9.^=_-]{1,32}$/;
const SOURCE_LABEL = "Yahoo Finance (unofficial; may be delayed)";

export class YahooNormalizationError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "YahooNormalizationError";
  }
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new YahooNormalizationError(`${label} is not an object`);
  }
  return value as Record<string, unknown>;
}

function optionalRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function requiredString(value: unknown, label: string, maximum = 512): string {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > maximum) {
    throw new YahooNormalizationError(`${label} is invalid`);
  }
  return value.trim();
}

function optionalString(value: unknown, maximum = 512): string | null {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maximum
    ? value.trim()
    : null;
}

function symbol(value: unknown): string {
  const normalized = requiredString(value, "Yahoo symbol", 32).toUpperCase();
  if (!SYMBOL_PATTERN.test(normalized)) {
    throw new YahooNormalizationError("Yahoo symbol contains unsupported characters");
  }
  return normalized;
}

function decimalValue(
  value: unknown,
  label: string,
  options: { nonNegative?: boolean; positive?: boolean } = {},
): string {
  if (typeof value !== "number" && typeof value !== "string") {
    throw new YahooNormalizationError(`${label} is not numeric`);
  }
  let parsed;
  try {
    parsed = decimal(value);
  } catch {
    throw new YahooNormalizationError(`${label} is not finite`);
  }
  if ((options.nonNegative && parsed.isNegative()) || (options.positive && !parsed.gt(0))) {
    throw new YahooNormalizationError(`${label} is outside its allowed range`);
  }
  return toDecimalString(parsed);
}

function optionalDecimal(
  value: unknown,
  label: string,
  options: { nonNegative?: boolean; positive?: boolean } = {},
): string | null {
  return value === undefined || value === null ? null : decimalValue(value, label, options);
}

function instant(value: unknown, label: string): string {
  let date: Date;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === "number" && Number.isFinite(value)) {
    date = new Date(Math.abs(value) < 100_000_000_000 ? value * 1_000 : value);
  } else if (typeof value === "string") {
    date = new Date(value);
  } else {
    throw new YahooNormalizationError(`${label} is not a timestamp`);
  }
  const normalized = Number.isFinite(date.getTime()) ? date.toISOString() : "";
  if (!instantSchema.safeParse(normalized).success) {
    throw new YahooNormalizationError(`${label} is invalid`);
  }
  return normalized;
}

function optionalInstant(value: unknown, label: string): string | null {
  return value === undefined || value === null ? null : instant(value, label);
}

function currency(value: unknown, fallback?: string): string {
  const candidate = typeof value === "string" ? value.toUpperCase() : fallback;
  if (candidate === undefined || !currencyCodeSchema.safeParse(candidate).success) {
    throw new YahooNormalizationError("Yahoo currency is invalid or missing");
  }
  return candidate;
}

function sourceLabel(raw: Record<string, unknown>): string {
  return optionalString(raw.quoteSourceName, 120) ?? SOURCE_LABEL;
}

function normalizedSearchAssetType(
  quoteType: string,
  providerSymbol: string,
): AssetCandidate["assetType"] | null {
  if (quoteType === "CURRENCY" && /^[A-Z]{6}=X$/.test(providerSymbol)) {
    return "FOREX";
  }
  if (quoteType !== "EQUITY" && quoteType !== "ETF") {
    return null;
  }
  const market = providerSymbol.endsWith(".SI") ? "SG" : "US";
  return `${market}_${quoteType === "ETF" ? "ETF" : "STOCK"}` as AssetCandidate["assetType"];
}

export function normalizeYahooSearchResults(
  input: unknown,
  marketHint?: "US" | "SG" | "FOREX",
): readonly AssetCandidate[] {
  const raw = record(input, "Yahoo search result");
  if (!Array.isArray(raw.quotes)) {
    throw new YahooNormalizationError("Yahoo search result has no quote collection");
  }

  const candidates: AssetCandidate[] = [];
  for (const value of raw.quotes) {
    try {
      const quote = record(value, "Yahoo search quote");
      if (quote.isYahooFinance === false) {
        continue;
      }
      const providerSymbol = symbol(quote.symbol);
      const quoteType = requiredString(quote.quoteType, "Yahoo quote type", 32).toUpperCase();
      const assetType = normalizedSearchAssetType(quoteType, providerSymbol);
      if (assetType === null) {
        continue;
      }
      if (
        (marketHint === "FOREX" && assetType !== "FOREX") ||
        (marketHint === "US" && !assetType.startsWith("US_")) ||
        (marketHint === "SG" && !assetType.startsWith("SG_"))
      ) {
        continue;
      }

      const inferredCurrency =
        assetType === "FOREX"
          ? providerSymbol.slice(3, 6)
          : assetType.startsWith("SG_")
            ? "SGD"
            : null;
      const providerCurrency = optionalString(quote.currency, 3)?.toUpperCase() ?? inferredCurrency;
      const validCurrency =
        providerCurrency !== null && currencyCodeSchema.safeParse(providerCurrency).success
          ? providerCurrency
          : null;
      const timezone = optionalString(quote.exchangeTimezoneName, 64);
      candidates.push({
        assetType,
        currency: validCurrency,
        displaySymbol:
          assetType === "FOREX"
            ? `${providerSymbol.slice(0, 3)}/${providerSymbol.slice(3, 6)}`
            : providerSymbol.endsWith(".SI")
              ? providerSymbol.slice(0, -3)
              : providerSymbol,
        exchangeCode: optionalString(quote.exchange, 32),
        exchangeName: optionalString(quote.exchDisp, 128),
        exchangeTimezone:
          timezone !== null && ianaTimezoneSchema.safeParse(timezone).success ? timezone : null,
        identityStatus: validCurrency !== null && timezone !== null ? "CONFIRMED" : "PARTIAL",
        name:
          optionalString(quote.longname, 256) ??
          optionalString(quote.shortname, 256) ??
          providerSymbol,
        provider: "YAHOO",
        providerSymbol,
      });
    } catch (error) {
      if (!(error instanceof YahooNormalizationError)) {
        throw error;
      }
    }
  }
  return candidates;
}

function marketSession(rawState: unknown, providerSymbol: string): NormalizedQuote["session"] {
  if (providerSymbol.endsWith("=X")) {
    return "FOREX_WEEKDAY";
  }
  switch (typeof rawState === "string" ? rawState.toUpperCase() : "") {
    case "PRE":
    case "PREPRE":
      return "PRE_MARKET";
    case "REGULAR":
      return "REGULAR";
    case "POST":
    case "POSTPOST":
      return "POST_MARKET";
    case "CLOSED":
      return "CLOSED";
    default:
      return "UNKNOWN";
  }
}

export function normalizeYahooQuote(input: unknown): NormalizedQuote {
  const raw = record(input, "Yahoo quote");
  const providerSymbol = symbol(raw.symbol);
  const fallbackCurrency = providerSymbol.endsWith("=X") ? providerSymbol.slice(3, 6) : undefined;
  const normalizedCurrency = currency(raw.currency, fallbackCurrency);
  const price = optionalDecimal(raw.regularMarketPrice, "regular market price", {
    nonNegative: true,
  });
  const previousClose = optionalDecimal(
    raw.regularMarketPreviousClose ?? raw.regularMarketPreviousClose,
    "regular previous close",
    { nonNegative: true },
  );
  const suppliedChange = optionalDecimal(raw.regularMarketChange, "regular market change");
  const change =
    suppliedChange ??
    (price !== null && previousClose !== null
      ? toDecimalString(decimal(price).minus(previousClose))
      : null);
  const suppliedPercent = optionalDecimal(
    raw.regularMarketChangePercent,
    "regular market change percent",
  );
  const changePercent =
    suppliedPercent ??
    (change !== null && previousClose !== null && !decimal(previousClose).isZero()
      ? toDecimalString(decimal(change).dividedBy(previousClose).times(100))
      : null);
  const isSingapore = providerSymbol.endsWith(".SI");
  const regularMarketTime = optionalInstant(raw.regularMarketTime, "regular market time");
  const preMarketTime = isSingapore ? null : optionalInstant(raw.preMarketTime, "pre-market time");
  const postMarketTime = isSingapore
    ? null
    : optionalInstant(raw.postMarketTime, "post-market time");
  const delay = raw.exchangeDataDelayedBy;
  if (
    delay !== undefined &&
    delay !== null &&
    (!Number.isSafeInteger(delay) || (delay as number) < 0)
  ) {
    throw new YahooNormalizationError("Yahoo exchange delay is invalid");
  }

  return {
    currency: normalizedCurrency,
    exchangeDelayMinutes: typeof delay === "number" ? delay : null,
    postMarketChange: isSingapore
      ? null
      : optionalDecimal(raw.postMarketChange, "post-market change"),
    postMarketChangePercent: isSingapore
      ? null
      : optionalDecimal(raw.postMarketChangePercent, "post-market change percent"),
    postMarketPrice: isSingapore
      ? null
      : optionalDecimal(raw.postMarketPrice, "post-market price", { nonNegative: true }),
    postMarketTime,
    preMarketChange: isSingapore ? null : optionalDecimal(raw.preMarketChange, "pre-market change"),
    preMarketChangePercent: isSingapore
      ? null
      : optionalDecimal(raw.preMarketChangePercent, "pre-market change percent"),
    preMarketPrice: isSingapore
      ? null
      : optionalDecimal(raw.preMarketPrice, "pre-market price", { nonNegative: true }),
    preMarketTime,
    provider: "YAHOO",
    providerSymbol,
    regularMarketChange: change,
    regularMarketChangePercent: changePercent,
    regularMarketDayHigh: optionalDecimal(raw.regularMarketDayHigh, "regular day high", {
      nonNegative: true,
    }),
    regularMarketDayLow: optionalDecimal(raw.regularMarketDayLow, "regular day low", {
      nonNegative: true,
    }),
    regularMarketOpen: optionalDecimal(raw.regularMarketOpen, "regular open", {
      nonNegative: true,
    }),
    regularMarketPreviousClose: previousClose,
    regularMarketPrice: price,
    regularMarketTime,
    regularMarketVolume: optionalDecimal(raw.regularMarketVolume, "regular volume", {
      nonNegative: true,
    }),
    session: marketSession(raw.marketState, providerSymbol),
    sourceLabel: sourceLabel(raw),
    sourceTimestamp: regularMarketTime ?? preMarketTime ?? postMarketTime,
  };
}

function normalizeChartBar(input: unknown): ChartBar | null {
  const raw = record(input, "Yahoo chart bar");
  if ([raw.open, raw.high, raw.low, raw.close, raw.date].some((value) => value == null)) {
    return null;
  }
  try {
    const open = decimalValue(raw.open, "chart open", { nonNegative: true });
    const high = decimalValue(raw.high, "chart high", { nonNegative: true });
    const low = decimalValue(raw.low, "chart low", { nonNegative: true });
    const close = decimalValue(raw.close, "chart close", { nonNegative: true });
    const highValue = decimal(high);
    const lowValue = decimal(low);
    if (
      highValue.lessThan(open) ||
      highValue.lessThan(close) ||
      highValue.lessThan(low) ||
      lowValue.greaterThan(open) ||
      lowValue.greaterThan(close) ||
      lowValue.greaterThan(high)
    ) {
      return null;
    }
    return {
      adjustedClose: optionalDecimal(raw.adjclose, "adjusted close", { nonNegative: true }),
      close,
      high,
      low,
      open,
      time: instant(raw.date, "chart date"),
      volume: optionalDecimal(raw.volume, "chart volume", { nonNegative: true }),
    };
  } catch (error) {
    if (error instanceof YahooNormalizationError) {
      return null;
    }
    throw error;
  }
}

function sameBar(left: ChartBar, right: ChartBar): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function normalizeDividendEvents(
  input: unknown,
  normalizedCurrency: string,
): readonly DividendEvent[] {
  if (!Array.isArray(input)) {
    return [];
  }
  const events: DividendEvent[] = [];
  for (const value of input) {
    try {
      const raw = record(value, "Yahoo dividend event");
      const exDate = instant(raw.date, "dividend date");
      const amount = decimalValue(raw.amount, "dividend amount", { nonNegative: true });
      events.push({
        amount,
        currency: normalizedCurrency,
        eventId: `dividend:${exDate}:${amount}`,
        exDate,
        paymentDate: optionalInstant(raw.paymentDate, "dividend payment date"),
      });
    } catch (error) {
      if (!(error instanceof YahooNormalizationError)) {
        throw error;
      }
    }
  }
  return events.sort((left, right) => left.exDate.localeCompare(right.exDate));
}

function normalizeSplitEvents(input: unknown): readonly SplitEvent[] {
  if (!Array.isArray(input)) {
    return [];
  }
  const events: SplitEvent[] = [];
  for (const value of input) {
    try {
      const raw = record(value, "Yahoo split event");
      const date = instant(raw.date, "split date");
      const numerator = decimalValue(raw.numerator, "split numerator", { positive: true });
      const denominator = decimalValue(raw.denominator, "split denominator", { positive: true });
      events.push({
        date,
        denominator,
        eventId: `split:${date}:${numerator}:${denominator}`,
        numerator,
      });
    } catch (error) {
      if (!(error instanceof YahooNormalizationError)) {
        throw error;
      }
    }
  }
  return events.sort((left, right) => left.date.localeCompare(right.date));
}

export function normalizeYahooChart(input: unknown, interval: ChartInterval): NormalizedChart {
  const raw = record(input, "Yahoo chart");
  const meta = record(raw.meta, "Yahoo chart metadata");
  if (!Array.isArray(raw.quotes)) {
    throw new YahooNormalizationError("Yahoo chart has no quote array");
  }
  const providerSymbol = symbol(meta.symbol);
  const normalizedCurrency = currency(meta.currency);
  const timezone = requiredString(meta.exchangeTimezoneName, "exchange timezone", 64);
  if (!ianaTimezoneSchema.safeParse(timezone).success) {
    throw new YahooNormalizationError("Yahoo exchange timezone is invalid");
  }
  const byTime = new Map<string, ChartBar | null>();
  for (const value of raw.quotes) {
    const bar = normalizeChartBar(value);
    if (bar === null) {
      continue;
    }
    const previous = byTime.get(bar.time);
    byTime.set(
      bar.time,
      previous === undefined ? bar : previous !== null && sameBar(previous, bar) ? bar : null,
    );
  }
  const events = optionalRecord(raw.events);
  const sourceTimestamp = optionalInstant(meta.regularMarketTime, "chart source time");
  return {
    bars: [...byTime.values()]
      .filter((bar): bar is ChartBar => bar !== null)
      .sort((left, right) => left.time.localeCompare(right.time)),
    currency: normalizedCurrency,
    dividends: normalizeDividendEvents(events.dividends, normalizedCurrency),
    exchangeTimezone: timezone,
    interval,
    provider: "YAHOO",
    providerSymbol,
    sourceLabel: SOURCE_LABEL,
    sourceTimestamp,
    splits: normalizeSplitEvents(events.splits),
  };
}

function firstPresent(...values: unknown[]): unknown {
  return values.find((value) => value !== undefined && value !== null);
}

function dateArray(value: unknown, label: string): readonly string[] {
  const values = Array.isArray(value)
    ? value
    : value === undefined || value === null
      ? []
      : [value];
  return values.flatMap((entry) => {
    try {
      return [instant(entry, label)];
    } catch {
      return [];
    }
  });
}

export function normalizeYahooFundamentals(
  asset: ProviderAssetRef,
  quoteInput: unknown,
  summaryInput: unknown,
): FundamentalSnapshot {
  const quote = record(quoteInput, "Yahoo quote");
  const summary = record(summaryInput, "Yahoo quote summary");
  const details = optionalRecord(summary.summaryDetail);
  const statistics = optionalRecord(summary.defaultKeyStatistics);
  const financial = optionalRecord(summary.financialData);
  const calendar = optionalRecord(summary.calendarEvents);
  const earnings = optionalRecord(calendar.earnings);
  const sourceTimestamp = optionalInstant(quote.regularMarketTime, "fundamental source time");
  const optional = (value: unknown, label: string) => optionalDecimal(value, label);
  return {
    averageVolume: optional(
      firstPresent(details.averageVolume, quote.averageDailyVolume3Month),
      "average volume",
    ),
    currency: (() => {
      const rawValue = optionalString(firstPresent(financial.financialCurrency, quote.currency), 3);
      const value = rawValue === null ? null : rawValue.toUpperCase();
      return value !== null && currencyCodeSchema.safeParse(value).success ? value : null;
    })(),
    dayHigh: optional(firstPresent(details.dayHigh, quote.regularMarketDayHigh), "day high"),
    dayLow: optional(firstPresent(details.dayLow, quote.regularMarketDayLow), "day low"),
    dividendRate: optional(details.dividendRate, "dividend rate"),
    dividendYield: optional(details.dividendYield, "dividend yield"),
    exDividendDate: optionalInstant(details.exDividendDate, "ex-dividend date"),
    fiftyTwoWeekHigh: optional(
      firstPresent(details.fiftyTwoWeekHigh, quote.fiftyTwoWeekHigh),
      "52-week high",
    ),
    fiftyTwoWeekLow: optional(
      firstPresent(details.fiftyTwoWeekLow, quote.fiftyTwoWeekLow),
      "52-week low",
    ),
    forwardEps: optional(financial.forwardEps, "forward EPS"),
    forwardPe: optional(firstPresent(statistics.forwardPE, details.forwardPE), "forward PE"),
    marketCapitalization: optional(
      firstPresent(details.marketCap, quote.marketCap),
      "market capitalization",
    ),
    nextEarningsDates: dateArray(earnings.earningsDate, "earnings date"),
    open: optional(firstPresent(details.open, quote.regularMarketOpen), "open"),
    previousClose: optional(
      firstPresent(details.previousClose, quote.regularMarketPreviousClose),
      "previous close",
    ),
    provider: "YAHOO",
    providerSymbol: asset.providerSymbol,
    sourceLabel: sourceLabel(quote),
    sourceTimestamp,
    trailingEps: optional(statistics.trailingEps, "trailing EPS"),
    trailingPe: optional(firstPresent(details.trailingPE, statistics.trailingPE), "trailing PE"),
    volume: optional(firstPresent(details.volume, quote.regularMarketVolume), "volume"),
  };
}

export function normalizeYahooAnalystTargets(
  asset: ProviderAssetRef,
  summaryInput: unknown,
): AnalystTargetSnapshot {
  const summary = record(summaryInput, "Yahoo analyst summary");
  const financial = optionalRecord(summary.financialData);
  const analystCount = financial.numberOfAnalystOpinions;
  if (
    analystCount !== undefined &&
    analystCount !== null &&
    (!Number.isSafeInteger(analystCount) || (analystCount as number) < 0)
  ) {
    throw new YahooNormalizationError("Yahoo analyst count is invalid");
  }
  const rawCurrencyValue = optionalString(financial.financialCurrency, 3);
  const currencyValue = rawCurrencyValue === null ? null : rawCurrencyValue.toUpperCase();
  return {
    analystCount: typeof analystCount === "number" ? analystCount : null,
    asOf: null,
    currency:
      currencyValue !== null && currencyCodeSchema.safeParse(currencyValue).success
        ? currencyValue
        : null,
    high: optionalDecimal(financial.targetHighPrice, "analyst high target"),
    horizon: null,
    low: optionalDecimal(financial.targetLowPrice, "analyst low target"),
    mean: optionalDecimal(financial.targetMeanPrice, "analyst mean target"),
    median: optionalDecimal(financial.targetMedianPrice, "analyst median target"),
    provider: "YAHOO",
    providerSymbol: asset.providerSymbol,
    sourceLabel: SOURCE_LABEL,
    sourceTimestamp: null,
  };
}

export function normalizeYahooEarnings(
  asset: ProviderAssetRef,
  summaryInput: unknown,
): EarningsSnapshot {
  const summary = record(summaryInput, "Yahoo earnings summary");
  const calendar = optionalRecord(summary.calendarEvents);
  const calendarEarnings = optionalRecord(calendar.earnings);
  const earnings = optionalRecord(summary.earnings);
  const earningsChart = optionalRecord(earnings.earningsChart);
  const rawQuarterly = Array.isArray(earningsChart.quarterly) ? earningsChart.quarterly : [];
  return {
    isEstimate:
      typeof calendarEarnings.isEarningsDateEstimate === "boolean"
        ? calendarEarnings.isEarningsDateEstimate
        : null,
    nextDates: dateArray(calendarEarnings.earningsDate, "next earnings date"),
    provider: "YAHOO",
    providerSymbol: asset.providerSymbol,
    quarterly: rawQuarterly.flatMap((value) => {
      try {
        const row = record(value, "quarterly earnings");
        const period = requiredString(row.date ?? row.period, "earnings period", 32);
        return [
          {
            actualEps: optionalDecimal(row.actual, "actual EPS"),
            estimatedEps: optionalDecimal(row.estimate, "estimated EPS"),
            period,
          },
        ];
      } catch {
        return [];
      }
    }),
    sourceLabel: SOURCE_LABEL,
    sourceTimestamp: null,
  };
}

export function normalizeYahooNews(
  asset: ProviderAssetRef,
  input: unknown,
  limit: number,
): readonly ProviderNewsItem[] {
  const raw = record(input, "Yahoo news search");
  if (!Array.isArray(raw.news)) {
    throw new YahooNormalizationError("Yahoo news search has no news collection");
  }
  const items: ProviderNewsItem[] = raw.news.flatMap((value) => {
    try {
      const item = record(value, "Yahoo news item");
      const thumbnail = optionalRecord(item.thumbnail);
      const resolutions = Array.isArray(thumbnail.resolutions) ? thumbnail.resolutions : [];
      const image = resolutions
        .map((resolution) => optionalRecord(resolution))
        .find((resolution) => typeof resolution.url === "string");
      return [
        {
          articleUrl: requiredString(item.link, "news article URL", 2_048),
          headline: requiredString(item.title, "news headline", 1_000),
          provider: "YAHOO" as const,
          providerItemId: optionalString(item.uuid, 128),
          providerSymbol: asset.providerSymbol,
          publishedAt: instant(item.providerPublishTime, "news publication time"),
          publisher: requiredString(item.publisher, "news publisher", 512),
          relatedProviderSymbols: Array.isArray(item.relatedTickers)
            ? item.relatedTickers.filter((ticker): ticker is string => typeof ticker === "string")
            : [],
          summary: null,
          thumbnailUrl: optionalString(image?.url, 2_048),
        },
      ];
    } catch {
      return [];
    }
  });
  return normalizeNewsItems(items, limit);
}

export function normalizeYahooDividends(
  asset: ProviderAssetRef,
  chartInput: unknown,
): NormalizedDividendHistory {
  const raw = record(chartInput, "Yahoo dividend chart");
  const meta = record(raw.meta, "Yahoo dividend metadata");
  const normalizedCurrency = currency(meta.currency);
  const events = optionalRecord(raw.events);
  return {
    currency: normalizedCurrency,
    events: normalizeDividendEvents(events.dividends, normalizedCurrency),
    provider: "YAHOO",
    providerSymbol: asset.providerSymbol,
    sourceLabel: SOURCE_LABEL,
    sourceTimestamp: optionalInstant(meta.regularMarketTime, "dividend source time"),
  };
}

export function normalizeYahooFxQuote(input: unknown): NormalizedFxQuote {
  const quote = normalizeYahooQuote(input);
  if (
    !/^[A-Z]{6}=X$/.test(quote.providerSymbol) ||
    quote.regularMarketPrice === null ||
    !decimal(quote.regularMarketPrice).gt(0)
  ) {
    throw new YahooNormalizationError("Yahoo FX quote is missing a valid positive rate");
  }
  return {
    baseCurrency: quote.providerSymbol.slice(0, 3),
    freshness: "FRESH",
    provider: "YAHOO",
    providerSymbol: quote.providerSymbol,
    quoteCurrency: quote.providerSymbol.slice(3, 6),
    rate: quote.regularMarketPrice,
    sourceLabel: quote.sourceLabel,
    sourceTimestamp: quote.sourceTimestamp,
  };
}
