import type { MarketDataExecutor, MarketDataReadOptions } from "./market-data-service";
import {
  canonicalFxPair,
  selectFxConversion,
  type FxConversion,
  type FxQuote,
} from "@/domain/currency/fx-conversion";
import type { CachedResult, NormalizedFxQuote, ProviderName } from "@/domain/market-data/types";

export interface FxServiceResult {
  readonly conversion: FxConversion | null;
  readonly quote: CachedResult<NormalizedFxQuote> | null;
}

function domainQuote(result: CachedResult<NormalizedFxQuote>): FxQuote | null {
  if (result.data === null) {
    return null;
  }
  const sourceTimestamp =
    result.data.sourceTimestamp ?? result.cache.retrievedAt ?? result.cache.lastSuccessfulAt;
  if (sourceTimestamp === null) {
    return null;
  }
  return {
    baseCurrency: result.data.baseCurrency,
    freshness: result.cache.state,
    providerSymbol: result.data.providerSymbol,
    quoteCurrency: result.data.quoteCurrency,
    rate: result.data.rate,
    sourceTimestamp,
  };
}

export class FxService {
  public constructor(
    private readonly marketData: MarketDataExecutor,
    private readonly provider: ProviderName = "YAHOO",
  ) {}

  public async getConversion(
    fromCurrency: string,
    toCurrency: string,
    options: MarketDataReadOptions = {},
  ): Promise<FxServiceResult> {
    if (fromCurrency === toCurrency) {
      return { conversion: selectFxConversion(fromCurrency, toCurrency, []), quote: null };
    }

    const direct = await this.marketData.execute(
      {
        capability: "FX",
        pair: {
          provider: this.provider,
          providerSymbol: canonicalFxPair(fromCurrency, toCurrency),
        },
      },
      { ...options, ttlMs: options.ttlMs ?? 5 * 60_000 },
    );
    const directQuote = domainQuote(direct);
    if (directQuote !== null) {
      return {
        conversion: selectFxConversion(fromCurrency, toCurrency, [directQuote]),
        quote: direct,
      };
    }

    const inverse = await this.marketData.execute(
      {
        capability: "FX",
        pair: {
          provider: this.provider,
          providerSymbol: canonicalFxPair(toCurrency, fromCurrency),
        },
      },
      { ...options, ttlMs: options.ttlMs ?? 5 * 60_000 },
    );
    const inverseQuote = domainQuote(inverse);
    return {
      conversion:
        inverseQuote === null ? null : selectFxConversion(fromCurrency, toCurrency, [inverseQuote]),
      quote: inverse,
    };
  }
}
