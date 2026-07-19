import { describe, expect, it } from "vitest";

import { IbkrMarketDataClient } from "@/infrastructure/market-data/ibkr/ibkr-market-data-client";
import { IbkrMarketDataProvider } from "@/infrastructure/market-data/ibkr/ibkr-provider";
import { loadConfig } from "@/lib/config/env";

const live = process.env.RAZ_RUN_LIVE_IBKR === "1";

function context() {
  return {
    attemptedAt: new Date().toISOString(),
    locale: "en-SG",
    requestId: "optional-live-ibkr-smoke",
    signal: AbortSignal.timeout(20_000),
  } as const;
}

describe.runIf(live)("bounded authenticated IBKR market-data observation", () => {
  it("resolves and reads AAPL, one SGX instrument, and USD/SGD through the normalized boundary", async () => {
    const config = loadConfig({
      ...process.env,
      RAZ_MARKET_DATA_MODE: "ibkr",
    });
    const provider = new IbkrMarketDataProvider({
      client: new IbkrMarketDataClient(config.ibkr),
    });

    const aapl = await provider.getQuotes(
      [{ provider: "IBKR", providerSymbol: "AAPL" }],
      context(),
    );
    const aaplObservation = aapl.get("AAPL");
    expect(aaplObservation).toBeDefined();
    if (aaplObservation?.ok === true) {
      expect(aaplObservation.value).toMatchObject({
        provider: "IBKR",
        providerSymbol: "AAPL",
        currency: "USD",
        sourceLabel: expect.stringMatching(/Interactive Brokers/),
      });
    } else {
      expect(["ENTITLEMENT_REQUIRED", "NO_DATA"]).toContain(aaplObservation?.failure.code);
    }

    const sgxSymbol = process.env.RAZ_IBKR_LIVE_SGX_SYMBOL ?? "ES3.SI";
    const sgx = await provider.getQuotes(
      [{ provider: "IBKR", providerSymbol: sgxSymbol }],
      context(),
    );
    const sgxObservation = sgx.get(sgxSymbol);
    expect(sgxObservation).toBeDefined();
    if (sgxObservation?.ok === true) {
      expect(sgxObservation.value).toMatchObject({
        provider: "IBKR",
        providerSymbol: sgxSymbol,
        currency: "SGD",
      });
    } else {
      expect(["ENTITLEMENT_REQUIRED", "NO_DATA"]).toContain(sgxObservation?.failure.code);
    }

    try {
      const fxObservation = await provider.getFxQuote(
        { provider: "IBKR", providerSymbol: "USDSGD=X" },
        context(),
      );
      expect(fxObservation).toMatchObject({
        provider: "IBKR",
        baseCurrency: "USD",
        quoteCurrency: "SGD",
        rate: expect.any(String),
      });
    } catch (error) {
      expect(error).toMatchObject({
        failure: {
          provider: "IBKR",
          code: expect.stringMatching(/^(?:ENTITLEMENT_REQUIRED|NO_DATA)$/),
        },
      });
    }
  }, 60_000);
});
