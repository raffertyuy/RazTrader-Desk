import type { AssetDto, CacheMetadataDto, DecimalString, QuoteSectionDto } from "./market-data";
import type { TargetDto, ThesisDto } from "./planning";

export interface NativeSubtotalDto {
  readonly currency: string;
  readonly marketValue: DecimalString | null;
  readonly costBasis: DecimalString;
  readonly unrealizedResult: DecimalString | null;
  readonly realizedResult: DecimalString;
  readonly dailyMovement: DecimalString | null;
  readonly complete: boolean;
}

export interface FxConversionDto {
  readonly fromCurrency: string;
  readonly toCurrency: string;
  readonly providerSymbol: string;
  readonly rate: DecimalString;
  readonly direction: "DIRECT" | "INVERTED";
  readonly sourceTimestamp: string | null;
  readonly cache: CacheMetadataDto;
}

export interface BaseCurrencyAggregateDto {
  readonly baseCurrency: string;
  readonly marketValue: DecimalString | null;
  readonly costBasis: DecimalString | null;
  readonly unrealizedResult: DecimalString | null;
  readonly realizedResult: DecimalString | null;
  readonly dailyMovement: DecimalString | null;
  readonly complete: boolean;
  readonly missingCurrencies: readonly string[];
  readonly conversions: readonly FxConversionDto[];
}

export interface CurrentPositionDto {
  readonly asset: AssetDto;
  readonly quantity: DecimalString;
  readonly averageUnitCost: DecimalString;
  readonly costBasis: DecimalString;
  readonly realizedResult: DecimalString;
  readonly currentPrice: DecimalString | null;
  readonly marketValue: DecimalString | null;
  readonly unrealizedResult: DecimalString | null;
  readonly unrealizedResultPercent: DecimalString | null;
  readonly dailyMovement: DecimalString | null;
  readonly currency: string;
  readonly quote: QuoteSectionDto;
  readonly ledgerVersion: number;
}

export interface PortfolioSnapshotDto {
  readonly positions: readonly CurrentPositionDto[];
  readonly nativeSubtotals: readonly NativeSubtotalDto[];
  readonly baseAggregate: BaseCurrencyAggregateDto;
  readonly version: number;
  readonly calculatedAt: string;
}

export type LedgerEventType = "BUY" | "SELL" | "POSITION_SNAPSHOT";

export interface LedgerEventAuditDto {
  readonly quantityBefore: DecimalString;
  readonly quantityChange: DecimalString;
  readonly quantityAfter: DecimalString;
  readonly costBasisBefore: DecimalString;
  readonly costBasisChange: DecimalString;
  readonly costBasisAfter: DecimalString;
  readonly averageCostBefore: DecimalString;
  readonly averageCostAfter: DecimalString;
  readonly netProceeds: DecimalString | null;
  readonly soldCostBasis: DecimalString | null;
  readonly realizedChange: DecimalString;
  readonly realizedAfter: DecimalString;
}

export interface LedgerEventDto {
  readonly id: string;
  readonly assetId: string;
  readonly eventType: LedgerEventType;
  readonly quantity: DecimalString;
  readonly unitPrice: DecimalString | null;
  readonly averageUnitCost: DecimalString | null;
  readonly currency: string;
  readonly fees: DecimalString;
  readonly effectiveAt: string;
  readonly stableOrder: number;
  readonly noteMarkdown: string | null;
  readonly classification: "USER_ENTERED";
  readonly importBatchId: string | null;
  readonly realizedResult: DecimalString | null;
  readonly audit: LedgerEventAuditDto;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export interface LedgerEventsDto {
  readonly assetId: string;
  readonly events: readonly LedgerEventDto[];
  readonly version: number;
}

export interface LedgerTradeInputDto {
  readonly eventType: "BUY" | "SELL";
  readonly quantity: DecimalString;
  readonly unitPrice: DecimalString;
  readonly currency: string;
  readonly fees: DecimalString;
  readonly effectiveAt: string;
  readonly noteMarkdown: string | null;
}

export interface LedgerSnapshotInputDto {
  readonly eventType: "POSITION_SNAPSHOT";
  readonly quantity: DecimalString;
  readonly averageUnitCost: DecimalString;
  readonly currency: string;
  readonly effectiveAt: string;
  readonly noteMarkdown: string | null;
  readonly resetConfirmed: boolean;
}

export type LedgerMutationRequestDto = LedgerTradeInputDto | LedgerSnapshotInputDto;

export interface LedgerMutationDto {
  readonly event: LedgerEventDto;
  readonly position: CurrentPositionDto;
  readonly watchlistMembershipAdded: boolean;
}

export interface LedgerDeleteDto {
  readonly deletedEventId: string;
  readonly position: CurrentPositionDto | null;
}

export interface PositionDetailDto {
  readonly position: CurrentPositionDto;
  readonly ledger: readonly LedgerEventDto[];
  readonly thesis: ThesisDto | null;
  readonly targets: readonly TargetDto[];
}
