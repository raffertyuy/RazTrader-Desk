import type { Clock } from "@/application/ports/system";
import { systemClock } from "@/application/ports/system";
import {
  type AssetDto,
  type AssetRecordLike,
  type MarketQuoteSectionDto,
  type QuoteReaderPort,
  toAssetDto,
  unavailableQuote,
  versionFromInstant,
  versionFromState,
} from "@/application/services/user-domain-dtos";
import {
  calculateUnrealizedResult,
  type LedgerProjection,
} from "@/domain/accounting/ledger-projector";
import { decimal, toDecimalString, type DecimalValue } from "@/domain/shared/decimal";
import { AppError } from "@/lib/api/errors";

export interface PortfolioLedgerRecord {
  readonly updatedAt: string;
}

export interface PortfolioAssetPort {
  findById(id: string): AssetRecordLike | null;
  list(): readonly AssetRecordLike[];
}

export interface PortfolioLedgerPort {
  listForAsset(assetId: string): readonly PortfolioLedgerRecord[];
  projectForAsset(assetId: string): LedgerProjection;
}

export interface PortfolioPreferencesPort {
  get(): { readonly baseCurrency: string };
}

export interface CurrentPositionDto {
  readonly asset: AssetDto;
  readonly quantity: string;
  readonly averageUnitCost: string;
  readonly costBasis: string;
  readonly realizedResult: string;
  readonly currentPrice: string | null;
  readonly marketValue: string | null;
  readonly unrealizedResult: string | null;
  readonly unrealizedResultPercent: string | null;
  readonly dailyMovement: string | null;
  readonly currency: string;
  readonly quote: MarketQuoteSectionDto;
  readonly ledgerVersion: number;
}

export interface NativeSubtotalDto {
  readonly currency: string;
  readonly marketValue: string | null;
  readonly costBasis: string;
  readonly unrealizedResult: string | null;
  readonly realizedResult: string;
  readonly dailyMovement: string | null;
  readonly complete: boolean;
}

export interface BaseCurrencyAggregateDto {
  readonly baseCurrency: string;
  readonly marketValue: string | null;
  readonly costBasis: string | null;
  readonly unrealizedResult: string | null;
  readonly realizedResult: string | null;
  readonly dailyMovement: string | null;
  readonly complete: boolean;
  readonly missingCurrencies: readonly string[];
  readonly conversions: readonly unknown[];
}

export interface PortfolioSnapshotDto {
  readonly positions: readonly CurrentPositionDto[];
  readonly nativeSubtotals: readonly NativeSubtotalDto[];
  readonly baseAggregate: BaseCurrencyAggregateDto;
  readonly version: number;
  readonly calculatedAt: string;
}

export interface PortfolioServiceDependencies {
  readonly assets: PortfolioAssetPort;
  readonly ledger: PortfolioLedgerPort;
  readonly preferences: PortfolioPreferencesPort;
  readonly quotes?: QuoteReaderPort;
  readonly clock?: Clock;
}

interface SubtotalAccumulator {
  basis: DecimalValue;
  realized: DecimalValue;
  market: DecimalValue;
  unrealized: DecimalValue;
  daily: DecimalValue;
  complete: boolean;
}

function sum(values: readonly (string | null)[]): string | null {
  if (values.some((value) => value === null)) return null;
  return toDecimalString(values.reduce((total, value) => total.plus(value!), decimal(0)));
}

export class PortfolioService {
  private readonly clock: Clock;

  constructor(private readonly dependencies: PortfolioServiceDependencies) {
    this.clock = dependencies.clock ?? systemClock;
  }

  read(baseCurrency = this.dependencies.preferences.get().baseCurrency): PortfolioSnapshotDto {
    const positions = this.dependencies.assets
      .list()
      .map((asset) => this.buildPosition(asset))
      .filter((position): position is CurrentPositionDto => position !== null)
      .sort((left, right) =>
        left.asset.displaySymbol.localeCompare(right.asset.displaySymbol, "en"),
      );
    const nativeSubtotals = this.nativeSubtotals(positions);
    const missingCurrencies = nativeSubtotals
      .map((subtotal) => subtotal.currency)
      .filter((currency) => currency !== baseCurrency)
      .sort((left, right) => left.localeCompare(right, "en"));
    const canAggregate = missingCurrencies.length === 0;
    const baseAggregate: BaseCurrencyAggregateDto = canAggregate
      ? {
          baseCurrency,
          marketValue: sum(nativeSubtotals.map((item) => item.marketValue)),
          costBasis: sum(nativeSubtotals.map((item) => item.costBasis)),
          unrealizedResult: sum(nativeSubtotals.map((item) => item.unrealizedResult)),
          realizedResult: sum(nativeSubtotals.map((item) => item.realizedResult)),
          dailyMovement: sum(nativeSubtotals.map((item) => item.dailyMovement)),
          complete: nativeSubtotals.every((item) => item.complete),
          missingCurrencies: [],
          conversions: [],
        }
      : {
          baseCurrency,
          marketValue: null,
          costBasis: null,
          unrealizedResult: null,
          realizedResult: null,
          dailyMovement: null,
          complete: false,
          missingCurrencies,
          conversions: [],
        };
    return {
      positions,
      nativeSubtotals,
      baseAggregate,
      version: versionFromState(positions.map((item) => [item.asset.id, item.ledgerVersion])),
      calculatedAt: this.clock.now().toISOString(),
    };
  }

  getPosition(assetId: string): CurrentPositionDto {
    const result = this.getPositionOrNull(assetId);
    if (result === null) {
      throw new AppError({
        code: "NOT_FOUND",
        status: 404,
        message: "Current position not found.",
      });
    }
    return result;
  }

  getPositionOrNull(assetId: string): CurrentPositionDto | null {
    const asset = this.dependencies.assets.findById(assetId);
    if (asset === null) return null;
    return this.buildPosition(asset);
  }

  private buildPosition(asset: AssetRecordLike): CurrentPositionDto | null {
    const projection = this.dependencies.ledger.projectForAsset(asset.id);
    if (!decimal(projection.quantity).gt(0)) return null;
    const quote = this.dependencies.quotes?.getQuote(asset) ?? unavailableQuote(asset);
    const price =
      quote.data?.currency === asset.nativeCurrency ? quote.data.regularMarketPrice : null;
    const unrealized = price === null ? null : calculateUnrealizedResult(projection, price);
    const dailyMovement =
      quote.data?.regularMarketChange === null || quote.data?.regularMarketChange === undefined
        ? null
        : toDecimalString(decimal(projection.quantity).times(quote.data.regularMarketChange));
    const ledgerRecords = this.dependencies.ledger.listForAsset(asset.id);
    const ledgerVersion = ledgerRecords.reduce(
      (version, record) => Math.max(version, versionFromInstant(record.updatedAt)),
      1,
    );
    return {
      asset: toAssetDto(asset),
      quantity: projection.quantity,
      averageUnitCost: projection.averageCost,
      costBasis: projection.totalCostBasis,
      realizedResult: projection.realizedProfitLoss,
      currentPrice: unrealized?.currentPrice ?? null,
      marketValue: unrealized?.marketValue ?? null,
      unrealizedResult: unrealized?.unrealizedProfitLoss ?? null,
      unrealizedResultPercent: unrealized?.percentage ?? null,
      dailyMovement,
      currency: asset.nativeCurrency,
      quote,
      ledgerVersion,
    };
  }

  private nativeSubtotals(positions: readonly CurrentPositionDto[]): NativeSubtotalDto[] {
    const grouped = new Map<string, SubtotalAccumulator>();
    for (const position of positions) {
      const current = grouped.get(position.currency) ?? {
        basis: decimal(0),
        realized: decimal(0),
        market: decimal(0),
        unrealized: decimal(0),
        daily: decimal(0),
        complete: true,
      };
      current.basis = current.basis.plus(position.costBasis);
      current.realized = current.realized.plus(position.realizedResult);
      if (
        position.marketValue === null ||
        position.unrealizedResult === null ||
        position.dailyMovement === null
      ) {
        current.complete = false;
      } else {
        current.market = current.market.plus(position.marketValue);
        current.unrealized = current.unrealized.plus(position.unrealizedResult);
        current.daily = current.daily.plus(position.dailyMovement);
      }
      grouped.set(position.currency, current);
    }
    return [...grouped.entries()]
      .sort(([left], [right]) => left.localeCompare(right, "en"))
      .map(([currency, value]) => ({
        currency,
        marketValue: value.complete ? toDecimalString(value.market) : null,
        costBasis: toDecimalString(value.basis),
        unrealizedResult: value.complete ? toDecimalString(value.unrealized) : null,
        realizedResult: toDecimalString(value.realized),
        dailyMovement: value.complete ? toDecimalString(value.daily) : null,
        complete: value.complete,
      }));
  }
}

export interface PortfolioApiService {
  read(baseCurrency?: string): PortfolioSnapshotDto | Promise<PortfolioSnapshotDto>;
  getPosition(assetId: string): CurrentPositionDto | Promise<CurrentPositionDto>;
}

let defaultPortfolioService: PortfolioApiService | null = null;

export function setDefaultPortfolioService(service: PortfolioApiService): void {
  defaultPortfolioService = service;
}

export function getDefaultPortfolioService(): PortfolioApiService {
  if (defaultPortfolioService === null) {
    throw new AppError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      message: "Portfolio service is unavailable.",
    });
  }
  return defaultPortfolioService;
}
