import { decimal, decimalStringSchema, toDecimalString } from "../shared/decimal";
import { currencyCodeSchema, instantSchema } from "../shared/schemas";

export interface DividendEventInput {
  readonly amount: string;
  readonly currency: string;
  readonly exDate: string;
  readonly paymentDate?: string | null;
}

export interface AnnualDividendTotal {
  readonly amount: string;
  readonly classification: "CALCULATED";
  readonly currency: string;
  readonly year: number;
}

export interface DividendStatistics {
  readonly annualTotals: readonly AnnualDividendTotal[];
  readonly consecutivePaymentYears: number;
  readonly recordedYearCount: number;
}

export class DividendAnalysisError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "DividendAnalysisError";
  }
}

function longestConsecutiveRun(years: readonly number[]): number {
  let longest = 0;
  let current = 0;
  let previous: number | null = null;
  for (const year of years) {
    current = previous !== null && year === previous + 1 ? current + 1 : 1;
    longest = Math.max(longest, current);
    previous = year;
  }
  return longest;
}

export function calculateDividendStatistics(
  events: readonly DividendEventInput[],
): DividendStatistics {
  if (events.length === 0) {
    return { annualTotals: [], consecutivePaymentYears: 0, recordedYearCount: 0 };
  }

  const currency = events[0]!.currency;
  if (!currencyCodeSchema.safeParse(currency).success) {
    throw new DividendAnalysisError("Dividend currency is invalid");
  }

  const totals = new Map<number, ReturnType<typeof decimal>>();
  for (const event of events) {
    if (!currencyCodeSchema.safeParse(event.currency).success || event.currency !== currency) {
      throw new DividendAnalysisError("Dividend events must use one currency");
    }
    const amount = decimalStringSchema.safeParse(event.amount);
    if (!amount.success) {
      throw new DividendAnalysisError("Dividend amount is invalid");
    }
    if (!instantSchema.safeParse(event.exDate).success) {
      throw new DividendAnalysisError("Dividend ex-date is invalid");
    }
    if (
      event.paymentDate !== undefined &&
      event.paymentDate !== null &&
      !instantSchema.safeParse(event.paymentDate).success
    ) {
      throw new DividendAnalysisError("Dividend payment date is invalid");
    }

    const year = new Date(event.exDate).getUTCFullYear();
    totals.set(year, (totals.get(year) ?? decimal(0)).plus(amount.data));
  }

  const years = [...totals.keys()].sort((left, right) => left - right);
  return {
    annualTotals: years.map((year) => ({
      amount: toDecimalString(totals.get(year)!),
      classification: "CALCULATED",
      currency,
      year,
    })),
    consecutivePaymentYears: longestConsecutiveRun(years),
    recordedYearCount: years.length,
  };
}
