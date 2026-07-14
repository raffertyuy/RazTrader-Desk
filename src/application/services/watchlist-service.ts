import type { Clock, IdGenerator } from "@/application/ports/system";
import { systemClock, uuidGenerator } from "@/application/ports/system";
import {
  type AssetDto,
  type AssetRecordLike,
  type MarketQuoteSectionDto,
  type QuoteReaderPort,
  toAssetDto,
  unavailableQuote,
  versionFromState,
} from "@/application/services/user-domain-dtos";
import { AppError } from "@/lib/api/errors";

export interface WatchlistEntryRecord {
  readonly id: string;
  readonly assetId: string;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly asset: AssetRecordLike;
}

export interface WatchlistRepositoryPort {
  list(): readonly WatchlistEntryRecord[];
  findByAssetId(assetId: string): WatchlistEntryRecord | null;
  ensureMembership(input: {
    readonly id: string;
    readonly assetId: string;
    readonly createdAt: string;
  }): WatchlistEntryRecord;
  reorder(assetIds: readonly string[]): readonly WatchlistEntryRecord[];
  remove(assetId: string): boolean;
}

export interface WatchlistAssetPort {
  findById(id: string): AssetRecordLike | null;
}

export interface WatchlistItemDto {
  readonly membershipId: string;
  readonly asset: AssetDto;
  readonly order: number;
  readonly addedAt: string;
  readonly quote: MarketQuoteSectionDto;
}

export interface WatchlistSnapshotDto {
  readonly items: readonly WatchlistItemDto[];
  readonly version: number;
  readonly updatedAt: string;
}

export interface WatchlistMembershipRevisionItem {
  readonly membershipId: string;
  readonly assetId: string;
  readonly order: number;
  readonly addedAt: string;
}

export interface WatchlistMembershipRevisionSnapshot {
  readonly items: readonly {
    readonly membershipId: string;
    readonly asset: { readonly id: string };
    readonly order: number;
    readonly addedAt: string;
  }[];
}

export function watchlistMembershipRevision(
  snapshot: WatchlistMembershipRevisionSnapshot,
): readonly WatchlistMembershipRevisionItem[] {
  return snapshot.items.map((item) => ({
    membershipId: item.membershipId,
    assetId: item.asset.id,
    order: item.order,
    addedAt: item.addedAt,
  }));
}

export interface WatchlistServiceDependencies {
  readonly assets: WatchlistAssetPort;
  readonly repository: WatchlistRepositoryPort;
  readonly quotes?: QuoteReaderPort;
  readonly clock?: Clock;
  readonly ids?: IdGenerator;
}

function mapRepositoryError(error: unknown): never {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "WATCHLIST_ORDER_CONFLICT"
  ) {
    throw new AppError({
      code: "VERSION_CONFLICT",
      status: 409,
      message: "The watchlist changed; reload its complete order and try again.",
      cause: error,
    });
  }
  throw error;
}

export class WatchlistService {
  private readonly clock: Clock;
  private readonly ids: IdGenerator;

  constructor(private readonly dependencies: WatchlistServiceDependencies) {
    this.clock = dependencies.clock ?? systemClock;
    this.ids = dependencies.ids ?? uuidGenerator;
  }

  read(): WatchlistSnapshotDto {
    return this.toSnapshot(this.dependencies.repository.list());
  }

  add(assetId: string): { readonly item: WatchlistItemDto; readonly created: boolean } {
    const asset = this.dependencies.assets.findById(assetId);
    if (asset === null) {
      throw new AppError({ code: "NOT_FOUND", status: 404, message: "Asset not found." });
    }
    const current = this.dependencies.repository.findByAssetId(assetId);
    const entry = this.dependencies.repository.ensureMembership({
      id: this.ids.next(),
      assetId,
      createdAt: this.clock.now().toISOString(),
    });
    return { item: this.toItem(entry), created: current === null };
  }

  reorder(assetIds: readonly string[]): WatchlistSnapshotDto {
    try {
      return this.toSnapshot(this.dependencies.repository.reorder(assetIds));
    } catch (error) {
      mapRepositoryError(error);
    }
  }

  remove(assetId: string): boolean {
    return this.dependencies.repository.remove(assetId);
  }

  private toItem(entry: WatchlistEntryRecord): WatchlistItemDto {
    return {
      membershipId: entry.id,
      asset: toAssetDto(entry.asset),
      order: entry.sortOrder,
      addedAt: entry.createdAt,
      quote: this.dependencies.quotes?.getQuote(entry.asset) ?? unavailableQuote(entry.asset),
    };
  }

  private toSnapshot(entries: readonly WatchlistEntryRecord[]): WatchlistSnapshotDto {
    const items = entries.map((entry) => this.toItem(entry));
    const updatedAt = entries.reduce(
      (latest, entry) =>
        Date.parse(entry.asset.updatedAt) > Date.parse(latest) ? entry.asset.updatedAt : latest,
      entries.reduce(
        (latest, entry) =>
          Date.parse(entry.createdAt) > Date.parse(latest) ? entry.createdAt : latest,
        "1970-01-01T00:00:00.000Z",
      ),
    );
    return {
      items,
      version: versionFromState(
        entries.map((entry) => [entry.id, entry.assetId, entry.sortOrder, entry.createdAt]),
      ),
      updatedAt,
    };
  }
}

export interface WatchlistRefreshPort {
  refresh(visibleAssetIds: readonly string[] | null): unknown;
}

let defaultWatchlistService: WatchlistService | null = null;
let defaultWatchlistRefreshService: WatchlistRefreshPort | null = null;

export function setDefaultWatchlistService(service: WatchlistService): void {
  defaultWatchlistService = service;
}

export function getDefaultWatchlistService(): WatchlistService {
  if (defaultWatchlistService === null) {
    throw new AppError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      message: "Watchlist service is unavailable.",
    });
  }
  return defaultWatchlistService;
}

export function setDefaultWatchlistRefreshService(service: WatchlistRefreshPort): void {
  defaultWatchlistRefreshService = service;
}

export function getDefaultWatchlistRefreshService(): WatchlistRefreshPort {
  if (defaultWatchlistRefreshService === null) {
    throw new AppError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      message: "Watchlist refresh is unavailable.",
      retryable: true,
    });
  }
  return defaultWatchlistRefreshService;
}
