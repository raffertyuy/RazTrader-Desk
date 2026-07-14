import {
  calculatedSignedDecimalStringSchema,
  decimal,
  decimalStringSchema,
  toDecimalString,
  type DecimalValue,
} from "../shared/decimal";

export interface PricePoint {
  readonly time: string;
  readonly value: string;
}

export interface IndicatorPoint {
  readonly time: string;
  readonly value: string;
}

export interface MacdOptions {
  readonly fastPeriod: number;
  readonly slowPeriod: number;
  readonly signalPeriod: number;
}

export interface MacdResult {
  readonly macd: readonly IndicatorPoint[];
  readonly signal: readonly IndicatorPoint[];
  readonly histogram: readonly IndicatorPoint[];
}

function validatePeriod(period: number, name = "period"): void {
  if (!Number.isSafeInteger(period) || period <= 0) {
    throw new RangeError(`${name} must be a positive safe integer`);
  }
}

function parsePoints(points: readonly PricePoint[], signed = false): DecimalValue[] {
  const schema = signed ? calculatedSignedDecimalStringSchema : decimalStringSchema;
  return points.map((point, index) => {
    if (typeof point.time !== "string" || point.time.length === 0) {
      throw new TypeError(`Observation ${index + 1} requires a time value`);
    }
    const parsed = schema.safeParse(point.value);
    if (!parsed.success) {
      throw new TypeError(`Observation ${index + 1} is not a canonical decimal`);
    }
    return decimal(parsed.data);
  });
}

export function calculateSma(
  points: readonly PricePoint[],
  period: number,
): readonly IndicatorPoint[] {
  validatePeriod(period);
  const values = parsePoints(points);
  if (values.length < period) {
    return [];
  }

  const output: IndicatorPoint[] = [];
  let runningSum = decimal(0);
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (!value) {
      continue;
    }
    runningSum = runningSum.plus(value);
    if (index >= period) {
      runningSum = runningSum.minus(values[index - period]!);
    }
    if (index >= period - 1) {
      output.push({
        time: points[index]!.time,
        value: toDecimalString(runningSum.dividedBy(String(period))),
      });
    }
  }
  return output;
}

function emaFromParsed(
  points: readonly PricePoint[],
  values: readonly DecimalValue[],
  period: number,
): IndicatorPoint[] {
  if (values.length < period) {
    return [];
  }

  let seed = decimal(0);
  for (let index = 0; index < period; index += 1) {
    seed = seed.plus(values[index]!);
  }
  let current = seed.dividedBy(String(period));
  const multiplier = decimal(2).dividedBy(String(period + 1));
  const output: IndicatorPoint[] = [
    { time: points[period - 1]!.time, value: toDecimalString(current) },
  ];

  for (let index = period; index < values.length; index += 1) {
    current = values[index]!.minus(current).times(multiplier).plus(current);
    output.push({ time: points[index]!.time, value: toDecimalString(current) });
  }
  return output;
}

export function calculateEma(
  points: readonly PricePoint[],
  period: number,
): readonly IndicatorPoint[] {
  validatePeriod(period);
  return emaFromParsed(points, parsePoints(points), period);
}

function rsiValue(averageGain: DecimalValue, averageLoss: DecimalValue): DecimalValue {
  if (averageGain.isZero() && averageLoss.isZero()) {
    return decimal(50);
  }
  if (averageLoss.isZero()) {
    return decimal(100);
  }
  if (averageGain.isZero()) {
    return decimal(0);
  }
  const relativeStrength = averageGain.dividedBy(averageLoss);
  return decimal(100).minus(decimal(100).dividedBy(decimal(1).plus(relativeStrength)));
}

export function calculateRsi(
  points: readonly PricePoint[],
  period: number,
): readonly IndicatorPoint[] {
  validatePeriod(period);
  const values = parsePoints(points);
  if (values.length <= period) {
    return [];
  }

  let gainSum = decimal(0);
  let lossSum = decimal(0);
  for (let index = 1; index <= period; index += 1) {
    const change = values[index]!.minus(values[index - 1]!);
    if (change.isPositive()) {
      gainSum = gainSum.plus(change);
    } else if (change.isNegative()) {
      lossSum = lossSum.plus(change.abs());
    }
  }

  let averageGain = gainSum.dividedBy(String(period));
  let averageLoss = lossSum.dividedBy(String(period));
  const output: IndicatorPoint[] = [
    { time: points[period]!.time, value: toDecimalString(rsiValue(averageGain, averageLoss)) },
  ];
  const priorWeight = decimal(String(period - 1));

  for (let index = period + 1; index < values.length; index += 1) {
    const change = values[index]!.minus(values[index - 1]!);
    const gain = change.isPositive() ? change : decimal(0);
    const loss = change.isNegative() ? change.abs() : decimal(0);
    averageGain = averageGain.times(priorWeight).plus(gain).dividedBy(String(period));
    averageLoss = averageLoss.times(priorWeight).plus(loss).dividedBy(String(period));
    output.push({
      time: points[index]!.time,
      value: toDecimalString(rsiValue(averageGain, averageLoss)),
    });
  }
  return output;
}

export function calculateMacd(
  points: readonly PricePoint[],
  options: MacdOptions = { fastPeriod: 12, signalPeriod: 9, slowPeriod: 26 },
): MacdResult {
  validatePeriod(options.fastPeriod, "fastPeriod");
  validatePeriod(options.slowPeriod, "slowPeriod");
  validatePeriod(options.signalPeriod, "signalPeriod");
  if (options.fastPeriod >= options.slowPeriod) {
    throw new RangeError("fastPeriod must be less than slowPeriod");
  }

  const values = parsePoints(points);
  const fast = emaFromParsed(points, values, options.fastPeriod);
  const slow = emaFromParsed(points, values, options.slowPeriod);
  const fastOffset = options.slowPeriod - options.fastPeriod;
  const macd: IndicatorPoint[] = slow.map((slowPoint, index) => ({
    time: slowPoint.time,
    value: toDecimalString(decimal(fast[index + fastOffset]!.value).minus(slowPoint.value)),
  }));

  const signal = emaFromParsed(macd, parsePoints(macd, true), options.signalPeriod);
  const signalOffset = options.signalPeriod - 1;
  const histogram = signal.map((signalPoint, index) => ({
    time: signalPoint.time,
    value: toDecimalString(decimal(macd[index + signalOffset]!.value).minus(signalPoint.value)),
  }));

  return { histogram, macd, signal };
}
