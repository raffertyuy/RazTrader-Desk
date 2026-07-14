import { randomUUID } from "node:crypto";

export interface Clock {
  now(): Date;
  nowMs(): number;
}

export interface IdGenerator {
  next(): string;
}

export const systemClock: Clock = Object.freeze({
  now: () => new Date(),
  nowMs: () => Date.now(),
});

export const uuidGenerator: IdGenerator = Object.freeze({
  next: () => randomUUID(),
});

export function fixedClock(instant: Date | string | number): Clock {
  const milliseconds = new Date(instant).getTime();
  if (!Number.isFinite(milliseconds))
    throw new TypeError("A fixed clock requires a valid instant.");
  return Object.freeze({
    now: () => new Date(milliseconds),
    nowMs: () => milliseconds,
  });
}
