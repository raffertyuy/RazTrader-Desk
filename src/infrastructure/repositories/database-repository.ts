import type { DatabaseClient } from "../db/client";

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    (typeof value === "object" || typeof value === "function") &&
    value !== null &&
    "then" in value &&
    typeof value.then === "function"
  );
}

export function assertSynchronous<T>(value: T): Exclude<T, PromiseLike<unknown>> {
  if (isThenable(value)) {
    throw new TypeError("Database transaction callbacks must be synchronous");
  }
  return value as Exclude<T, PromiseLike<unknown>>;
}

/**
 * Reserve SQLite's single writer before executing a bounded, synchronous mutation.
 * Throwing from the callback rolls every write back through better-sqlite3.
 */
export function runInImmediateTransaction<T>(
  client: DatabaseClient,
  operation: () => T,
): Exclude<T, PromiseLike<unknown>> {
  const execute = (): Exclude<T, PromiseLike<unknown>> => assertSynchronous(operation());

  if (client.sqlite.inTransaction) {
    return execute();
  }

  return client.sqlite.transaction(execute).immediate();
}

export abstract class DatabaseRepository {
  protected readonly client: DatabaseClient;

  constructor(client: DatabaseClient) {
    this.client = client;
  }

  protected immediate<T>(operation: () => T): Exclude<T, PromiseLike<unknown>> {
    return runInImmediateTransaction(this.client, operation);
  }
}
