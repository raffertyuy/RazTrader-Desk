import { afterEach, describe, expect, it } from "vitest";

import { PreferencesRepository } from "@/infrastructure/repositories/preferences-repository";
import { createTestDatabase, type TestDatabase } from "@tests/integration/db/test-database";

describe("preferences repository defaults", () => {
  let database: TestDatabase | undefined;

  afterEach(() => database?.cleanup());

  it("applies the configured timezone only while preferences remain untouched", () => {
    database = createTestDatabase();
    const repository = new PreferencesRepository(database.client);

    expect(repository.initializeDefaultTimezone("Asia/Singapore").timezone).toBe("Asia/Singapore");

    repository.update({
      ...repository.get(),
      timezone: "America/New_York",
    });

    expect(repository.initializeDefaultTimezone("Asia/Tokyo").timezone).toBe("America/New_York");
  });
});
