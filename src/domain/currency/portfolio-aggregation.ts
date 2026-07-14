import {
  calculatedDecimalStringSchema,
  calculatedSignedDecimalStringSchema,
  decimal,
  toDecimalString,
} from "../shared/decimal";
import { currencyCodeSchema } from "../shared/schemas";
import {
  convertAmount,
  selectFxConversion,
  type FxConversion,
  type FxQuote,
} from "./fx-conversion";

export interface PortfolioPositionAmounts {
  readonly currency: string;
  readonly costBasis: string;
  readonly marketValue: string | null;
  readonly realizedResult: string;
  readonly unrealizedResult: string | null;
  readonly dailyMovement: string | null;
}

type AmountComponent =
  "costBasis" | "marketValue" | "realizedResult" | "unrealizedResult" | "dailyMovement";

export interface NativePortfolioSubtotal {
  readonly currency: string;
  readonly complete: boolean;
  readonly costBasis: string;
  readonly marketValue: string | null;
  readonly realizedResult: string;
  readonly unrealizedResult: string | null;
  readonly dailyMovement: string | null;
}

export interface BasePortfolioAggregate {
  readonly baseCurrency: string;
  readonly complete: boolean;
  readonly costBasis: string | null;
  readonly marketValue: string | null;
  readonly realizedResult: string | null;
  readonly unrealizedResult: string | null;
  readonly dailyMovement: string | null;
  readonly missingCurrencies: readonly string[];
  readonly conversions: readonly FxConversion[];
}

export interface PortfolioAggregate {
  readonly nativeSubtotals: readonly NativePortfolioSubtotal[];
  readonly baseAggregate: BasePortfolioAggregate;
}

export class PortfolioAggregationError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "PortfolioAggregationError";
  }
}

const COMPONENTS: readonly AmountComponent[] = [
  "costBasis",
  "marketValue",
  "realizedResult",
  "unrealizedResult",
  "dailyMovement",
];

function validateAmount(component: AmountComponent, value: string): void {
  const schema =
    component === "costBasis" || component === "marketValue"
      ? calculatedDecimalStringSchema
      : calculatedSignedDecimalStringSchema;
  if (!schema.safeParse(value).success) {
    throw new PortfolioAggregationError(`Invalid ${component} decimal`);
  }
}

function subtotal(
  currency: string,
  positions: readonly PortfolioPositionAmounts[],
): NativePortfolioSubtotal {
  const values = Object.fromEntries(
    COMPONENTS.map((component) => {
      let total = decimal(0);
      for (const position of positions) {
        const value = position[component];
        if (value === null) {
          return [component, null];
        }
        validateAmount(component, value);
        total = total.plus(value);
      }
      return [component, toDecimalString(total)];
    }),
  ) as Record<AmountComponent, string | null>;

  if (values.costBasis === null || values.realizedResult === null) {
    throw new PortfolioAggregationError("Authoritative native accounting values cannot be null");
  }
  return {
    complete: COMPONENTS.every((component) => values[component] !== null),
    costBasis: values.costBasis,
    currency,
    dailyMovement: values.dailyMovement,
    marketValue: values.marketValue,
    realizedResult: values.realizedResult,
    unrealizedResult: values.unrealizedResult,
  };
}

function nullBaseAggregate(
  baseCurrency: string,
  missingCurrencies: readonly string[],
  conversions: readonly FxConversion[],
): BasePortfolioAggregate {
  return {
    baseCurrency,
    complete: false,
    conversions,
    costBasis: null,
    dailyMovement: null,
    marketValue: null,
    missingCurrencies,
    realizedResult: null,
    unrealizedResult: null,
  };
}

export function aggregatePortfolio(
  positions: readonly PortfolioPositionAmounts[],
  baseCurrency: string,
  quotes: readonly FxQuote[],
): PortfolioAggregate {
  if (!currencyCodeSchema.safeParse(baseCurrency).success) {
    throw new PortfolioAggregationError("Base currency must be an uppercase three-letter code");
  }

  const grouped = new Map<string, PortfolioPositionAmounts[]>();
  for (const position of positions) {
    if (!currencyCodeSchema.safeParse(position.currency).success) {
      throw new PortfolioAggregationError("Position currency is invalid");
    }
    validateAmount("costBasis", position.costBasis);
    validateAmount("realizedResult", position.realizedResult);
    const group = grouped.get(position.currency) ?? [];
    group.push(position);
    grouped.set(position.currency, group);
  }

  const nativeSubtotals = [...grouped.entries()]
    .sort(([left], [right]) => left.localeCompare(right, "en"))
    .map(([currency, groupedPositions]) => subtotal(currency, groupedPositions));

  if (nativeSubtotals.length === 0) {
    return {
      baseAggregate: {
        baseCurrency,
        complete: true,
        conversions: [],
        costBasis: "0",
        dailyMovement: "0",
        marketValue: "0",
        missingCurrencies: [],
        realizedResult: "0",
        unrealizedResult: "0",
      },
      nativeSubtotals,
    };
  }

  const conversions: FxConversion[] = [];
  const missingCurrencies: string[] = [];
  for (const native of nativeSubtotals) {
    const conversion = selectFxConversion(native.currency, baseCurrency, quotes);
    if (conversion === null) {
      missingCurrencies.push(native.currency);
    } else {
      conversions.push(conversion);
    }
  }

  if (missingCurrencies.length > 0) {
    return {
      baseAggregate: nullBaseAggregate(
        baseCurrency,
        missingCurrencies.sort((left, right) => left.localeCompare(right, "en")),
        conversions,
      ),
      nativeSubtotals,
    };
  }

  const conversionByCurrency = new Map(
    conversions.map((conversion) => [conversion.fromCurrency, conversion]),
  );
  const aggregateValues = Object.fromEntries(
    COMPONENTS.map((component) => {
      let total = decimal(0);
      for (const native of nativeSubtotals) {
        const value = native[component];
        if (value === null) {
          return [component, null];
        }
        total = total.plus(convertAmount(value, conversionByCurrency.get(native.currency)!));
      }
      return [component, toDecimalString(total)];
    }),
  ) as Record<AmountComponent, string | null>;

  return {
    baseAggregate: {
      baseCurrency,
      complete: COMPONENTS.every((component) => aggregateValues[component] !== null),
      conversions,
      costBasis: aggregateValues.costBasis,
      dailyMovement: aggregateValues.dailyMovement,
      marketValue: aggregateValues.marketValue,
      missingCurrencies: [],
      realizedResult: aggregateValues.realizedResult,
      unrealizedResult: aggregateValues.unrealizedResult,
    },
    nativeSubtotals,
  };
}
