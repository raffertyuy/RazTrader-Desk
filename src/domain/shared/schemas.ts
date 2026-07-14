import { z } from "zod";

export {
  calculatedDecimalStringSchema,
  calculatedSignedDecimalStringSchema,
  decimalStringSchema,
  positiveDecimalStringSchema,
  signedDecimalStringSchema,
} from "./decimal";
export type {
  CalculatedDecimalString,
  CalculatedSignedDecimalString,
  DecimalString,
  PositiveDecimalString,
  SignedDecimalString,
} from "./decimal";

export type PortableId = string & { readonly __portableId: unique symbol };
export type CurrencyCode = string & { readonly __currencyCode: unique symbol };
export type Instant = string & { readonly __instant: unique symbol };
export type IanaTimezone = string & { readonly __ianaTimezone: unique symbol };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export const portableIdSchema = z
  .string()
  .regex(UUID_PATTERN, "Expected a lowercase canonical UUID")
  .transform((value) => value as PortableId);

export const currencyCodeSchema = z
  .string()
  .regex(/^[A-Z]{3}$/, "Expected an uppercase three-letter currency code")
  .transform((value) => value as CurrencyCode);

const UTC_INSTANT_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?Z$/;

function isValidUtcInstant(value: string): boolean {
  const match = UTC_INSTANT_PATTERN.exec(value);
  if (!match) {
    return false;
  }

  const [, yearText, monthText, dayText, hourText, minuteText, secondText, millisText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const millis = Number((millisText ?? "0").padEnd(3, "0"));
  const timestamp = Date.parse(value);
  const date = new Date(timestamp);

  return (
    Number.isFinite(timestamp) &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute &&
    date.getUTCSeconds() === second &&
    date.getUTCMilliseconds() === millis
  );
}

export const instantSchema = z
  .string()
  .refine(isValidUtcInstant, "Expected a valid RFC 3339 UTC instant")
  .transform((value) => value as Instant);

function isIanaTimezone(value: string): boolean {
  if (value.length === 0 || value.length > 64) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(0);
    return true;
  } catch {
    return false;
  }
}

export const ianaTimezoneSchema = z
  .string()
  .refine(isIanaTimezone, "Expected a valid IANA timezone")
  .transform((value) => value as IanaTimezone);
