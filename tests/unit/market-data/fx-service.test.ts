import { describe, expect, it } from "vitest";

import { FxService } from "@/application/services/fx-service";
import { MarketDataService } from "@/application/services/market-data-service";
import { fixedClock } from "@/application/ports/system";
import {
  FixtureMarketDataProvider,
  type FixtureDataset,
} from "@/infrastructure/market-data/fixtures/fixture-provider";
import { recordedFixtureDataset } from "@tests/fixtures/market-data/recorded-market-data";
import { InMemoryMarketCacheRepository } from "@tests/integration/market-data/in-memory-market-cache";

function fxService(dataset: FixtureDataset = recordedFixtureDataset): FxService {
  const provider = new FixtureMarketDataProvider(dataset, { testFixturesEnabled: true });
  return new FxService(
    new MarketDataService({
      cache: new InMemoryMarketCacheRepository(),
      clock: fixedClock("2026-07-14T00:00:00.000Z"),
      provider,
    }),
    "FIXTURE",
  );
}

describe("FX service", () => {
  it("retrieves the direct canonical pair and preserves cache provenance", async () => {
    const result = await fxService().getConversion("USD", "SGD");

    expect(result.conversion).toMatchObject({
      direction: "DIRECT",
      providerSymbol: "USDSGD=X",
      rate: "1.35",
    });
    expect(result.quote?.cache.state).toBe("FRESH");
  });

  it("does not call the provider for an identity conversion", async () => {
    const result = await fxService().getConversion("SGD", "SGD");
    expect(result).toMatchObject({ conversion: { direction: "IDENTITY", rate: "1" }, quote: null });
  });

  it("falls back to a disclosed inverse and returns null when neither pair exists", async () => {
    const inverse: FixtureDataset = {
      ...recordedFixtureDataset,
      fxQuotes: {
        "SGDUSD=X": {
          baseCurrency: "SGD",
          freshness: "FRESH",
          provider: "FIXTURE",
          providerSymbol: "SGDUSD=X",
          quoteCurrency: "USD",
          rate: "0.8",
          sourceLabel: "FIXTURE — TEST DATA",
          sourceTimestamp: "2026-07-14T00:00:00.000Z",
        },
      },
    };

    await expect(fxService(inverse).getConversion("USD", "SGD")).resolves.toMatchObject({
      conversion: { direction: "INVERTED", rate: "1.25" },
    });
    await expect(fxService(inverse).getConversion("EUR", "JPY")).resolves.toMatchObject({
      conversion: null,
    });
  });
});
