import { aggregatePortfolio } from "@/domain/currency/portfolio-aggregation";
import type { FxQuote } from "@/domain/currency/fx-conversion";

import type { FxService } from "./fx-service";
import { toCacheMetadataDto } from "./market-workspace-service";
import type { PortfolioService, PortfolioSnapshotDto } from "./portfolio-service";

export class ConvertedPortfolioService {
  public constructor(
    private readonly portfolio: Pick<PortfolioService, "read" | "getPosition">,
    private readonly fx: Pick<FxService, "getConversion">,
  ) {}

  public async read(baseCurrency?: string): Promise<PortfolioSnapshotDto> {
    const native = this.portfolio.read(baseCurrency);
    const target = native.baseAggregate.baseCurrency;
    const currencies = [...new Set(native.positions.map((position) => position.currency))].filter(
      (currency) => currency !== target,
    );
    const results = await Promise.all(
      currencies.map(async (currency) => ({
        currency,
        result: await this.fx.getConversion(currency, target),
      })),
    );
    const quotes: FxQuote[] = results.flatMap(({ result }) => {
      const quote = result.quote;
      if (quote === null) return [];
      const data = quote.data;
      if (data === null || data === undefined) return [];
      const sourceTimestamp =
        data.sourceTimestamp ?? quote.cache.lastSuccessfulAt ?? quote.cache.retrievedAt;
      if (sourceTimestamp === null || sourceTimestamp === undefined) return [];
      return [
        {
          baseCurrency: data.baseCurrency,
          quoteCurrency: data.quoteCurrency,
          rate: data.rate,
          providerSymbol: data.providerSymbol,
          sourceTimestamp,
          freshness: quote.cache.state,
        },
      ];
    });
    const aggregate = aggregatePortfolio(native.positions, target, quotes);
    const resultByCurrency = new Map(results.map((result) => [result.currency, result.result]));
    return {
      ...native,
      nativeSubtotals: aggregate.nativeSubtotals,
      baseAggregate: {
        ...aggregate.baseAggregate,
        conversions: aggregate.baseAggregate.conversions.flatMap((conversion) => {
          if (conversion.direction === "IDENTITY" || conversion.providerSymbol === null) return [];
          const source = resultByCurrency.get(conversion.fromCurrency)?.quote;
          if (source === null || source === undefined) return [];
          return [
            {
              fromCurrency: conversion.fromCurrency,
              toCurrency: conversion.toCurrency,
              providerSymbol: conversion.providerSymbol,
              rate: conversion.rate,
              direction: conversion.direction,
              sourceTimestamp: conversion.sourceTimestamp,
              cache: toCacheMetadataDto(source.cache),
            },
          ];
        }),
      },
    } as PortfolioSnapshotDto;
  }

  public getPosition(assetId: string) {
    return this.portfolio.getPosition(assetId);
  }
}
