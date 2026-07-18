import type { LedgerEvent, LedgerProjection } from "@/domain/accounting/ledger-projector";
import type { ProviderName } from "@/domain/market-data/types";
import type { PersonalTarget, PersonalTargetInput } from "@/domain/planning/personal-target";
import type { PositionThesis, ThesisInput } from "@/domain/planning/thesis";

export type AssetType = "US_STOCK" | "US_ETF" | "SG_STOCK" | "SG_ETF" | "FOREX" | "UNKNOWN";

export interface AssetRecord {
  readonly id: string;
  readonly displaySymbol: string;
  readonly providerSymbol: string;
  readonly name: string | null;
  readonly assetType: AssetType;
  readonly exchangeCode: string | null;
  readonly exchangeName: string | null;
  readonly exchangeTimezone: string | null;
  readonly nativeCurrency: string;
  readonly provider: ProviderName;
  readonly providerId: string | null;
  readonly metadataSource: "USER" | "INFERRED" | "PROVIDER";
  readonly enrichmentStatus: "PENDING" | "RESOLVED" | "FAILED";
  readonly enrichmentErrorCode: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type NewAsset = Omit<AssetRecord, "id" | "createdAt" | "updatedAt"> & {
  readonly id?: string;
};

export interface AssetRepositoryPort {
  findById(id: string): AssetRecord | null;
  findByProviderSymbol(
    provider: AssetRecord["provider"],
    providerSymbol: string,
  ): AssetRecord | null;
  upsertCanonical(input: NewAsset): AssetRecord;
  listAll(): readonly AssetRecord[];
  listByIds(ids: readonly string[]): readonly AssetRecord[];
}

export interface WatchlistMembershipRecord {
  readonly id: string;
  readonly assetId: string;
  readonly sortOrder: number;
  readonly createdAt: string;
}

export interface WatchlistRepositoryPort {
  list(): readonly WatchlistMembershipRecord[];
  add(assetId: string): WatchlistMembershipRecord;
  remove(assetId: string): boolean;
  reorder(assetIds: readonly string[]): readonly WatchlistMembershipRecord[];
  contains(assetId: string): boolean;
}

export interface StoredLedgerEvent extends LedgerEvent {
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type LedgerMutationInput = Omit<
  LedgerEvent,
  "id" | "eventOrder" | "source" | "importBatchId"
> & {
  readonly source?: LedgerEvent["source"];
};

export interface LedgerRepositoryPort {
  listForAsset(assetId: string): readonly StoredLedgerEvent[];
  projectForAsset(assetId: string): LedgerProjection;
  listProjectedPositions(): readonly LedgerProjection[];
  create(input: LedgerMutationInput): StoredLedgerEvent;
  update(id: string, input: LedgerMutationInput, expectedUpdatedAt?: string): StoredLedgerEvent;
  delete(id: string, expectedUpdatedAt?: string): boolean;
}

export interface PreferencesRecord {
  readonly baseCurrency: string;
  readonly theme: "LIGHT" | "DARK" | "SYSTEM";
  readonly timezone: string;
  readonly selectedRefreshSeconds: number;
  readonly watchlistRefreshSeconds: number;
  readonly updatedAt: string;
}

export interface PreferencesRepositoryPort {
  get(): PreferencesRecord;
  update(input: Omit<PreferencesRecord, "updatedAt">): PreferencesRecord;
}

export interface PlanningRepositoryPort {
  getThesis(assetId: string): PositionThesis | null;
  saveThesis(assetId: string, input: ThesisInput, expectedUpdatedAt?: string): PositionThesis;
  listTargets(assetId: string): readonly PersonalTarget[];
  findTarget(targetId: string): PersonalTarget | null;
  createTarget(assetId: string, input: PersonalTargetInput): PersonalTarget;
  updateTarget(id: string, input: PersonalTargetInput, expectedUpdatedAt?: string): PersonalTarget;
  deleteTarget(id: string, expectedUpdatedAt?: string): boolean;
}
