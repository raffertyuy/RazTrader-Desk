import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

import { runInImmediateTransaction } from "../../../src/infrastructure/repositories/database-repository";
import { createTestDatabase, insertValidAsset, type TestDatabase } from "./test-database";

describe("immediate database transactions", () => {
  let database: TestDatabase | undefined;
  let secondConnection: Database.Database | undefined;

  afterEach(() => {
    secondConnection?.close();
    secondConnection = undefined;
    database?.cleanup();
    database = undefined;
  });

  it("rolls back every write when the synchronous operation throws", () => {
    database = createTestDatabase();

    expect(() =>
      runInImmediateTransaction(database!.client, () => {
        insertValidAsset(database!.client);
        throw new Error("expected rollback");
      }),
    ).toThrow("expected rollback");

    expect(database.client.sqlite.prepare("SELECT COUNT(*) AS count FROM assets").get()).toEqual({
      count: 0,
    });
  });

  it("reserves the writer before executing the operation", () => {
    database = createTestDatabase();
    secondConnection = new Database(database.filePath);
    secondConnection.pragma("busy_timeout = 1");

    runInImmediateTransaction(database.client, () => {
      expect(() =>
        secondConnection!
          .prepare(
            "INSERT INTO user_preferences (id, base_currency, theme, timezone, selected_refresh_seconds, watchlist_refresh_seconds, updated_at_ms) VALUES (2, 'USD', 'SYSTEM', 'UTC', 60, 300, 1)",
          )
          .run(),
      ).toThrow(/locked/i);
    });
  });

  it("rejects asynchronous callbacks before they can escape the transaction", () => {
    database = createTestDatabase();

    expect(() =>
      runInImmediateTransaction(database!.client, (() =>
        Promise.resolve("unsafe")) as unknown as () => string),
    ).toThrow(/synchronous/i);
  });
});
