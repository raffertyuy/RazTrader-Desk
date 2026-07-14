import type { DatabaseClient } from "../db/client";
import { AssetRepository, type AssetRecord } from "./asset-repository";
import { DatabaseRepository } from "./database-repository";

interface WatchlistDatabaseRow {
  readonly id: string;
  readonly asset_id: string;
  readonly sort_order: number;
  readonly created_at_ms: number;
}

export interface EnsureWatchlistMembershipInput {
  readonly id: string;
  readonly assetId: string;
  readonly createdAt: string;
}

export interface WatchlistEntry {
  readonly id: string;
  readonly assetId: string;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly asset: AssetRecord;
}

export class WatchlistOrderConflictError extends Error {
  readonly code = "WATCHLIST_ORDER_CONFLICT";

  constructor() {
    super("The reordered asset IDs must match the current watchlist exactly");
    this.name = "WatchlistOrderConflictError";
  }
}

function toMs(value: string): number {
  const milliseconds = Date.parse(value);
  if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) {
    throw new TypeError("Watchlist createdAt must be a valid non-negative UTC instant");
  }
  return milliseconds;
}

function mapEntry(row: WatchlistDatabaseRow, asset: AssetRecord): WatchlistEntry {
  return {
    id: row.id,
    assetId: row.asset_id,
    sortOrder: row.sort_order,
    createdAt: new Date(row.created_at_ms).toISOString(),
    asset,
  };
}

export interface WatchlistRepositoryOptions {
  readonly idGenerator?: () => string;
  readonly now?: () => Date;
}

export class WatchlistRepository extends DatabaseRepository implements WatchlistRepositoryPort {
  private readonly assets: AssetRepository;
  private readonly idGenerator: () => string;
  private readonly now: () => Date;

  constructor(client: DatabaseClient, options: WatchlistRepositoryOptions = {}) {
    super(client);
    this.assets = new AssetRepository(client);
    this.idGenerator = options.idGenerator ?? randomUUID;
    this.now = options.now ?? (() => new Date());
  }

  list(): readonly WatchlistEntry[] {
    const rows = this.client.sqlite
      .prepare(
        `SELECT id, asset_id, sort_order, created_at_ms
         FROM watchlist_memberships
         ORDER BY sort_order, id`,
      )
      .all() as WatchlistDatabaseRow[];
    const assets = new Map(this.assets.list().map((asset) => [asset.id, asset]));
    return rows.map((row) => {
      const asset = assets.get(row.asset_id);
      if (asset === undefined) {
        throw new Error("Watchlist membership references a missing asset");
      }
      return mapEntry(row, asset);
    });
  }

  findByAssetId(assetId: string): WatchlistEntry | null {
    const row = this.client.sqlite
      .prepare(
        `SELECT id, asset_id, sort_order, created_at_ms
         FROM watchlist_memberships WHERE asset_id = ?`,
      )
      .get(assetId) as WatchlistDatabaseRow | undefined;
    if (row === undefined) return null;
    const asset = this.assets.findById(assetId);
    if (asset === null) throw new Error("Watchlist membership references a missing asset");
    return mapEntry(row, asset);
  }

  contains(assetId: string): boolean {
    return this.findByAssetId(assetId) !== null;
  }

  add(assetId: string): WatchlistEntry {
    return this.ensureMembership({
      id: this.idGenerator(),
      assetId,
      createdAt: this.now().toISOString(),
    });
  }

  ensureMembership(input: EnsureWatchlistMembershipInput): WatchlistEntry {
    return this.immediate(() => {
      const existing = this.findByAssetId(input.assetId);
      if (existing !== null) return existing;

      const next = this.client.sqlite
        .prepare("SELECT COALESCE(MAX(sort_order), -1) + 1 AS value FROM watchlist_memberships")
        .get() as { value: number };
      this.client.sqlite
        .prepare(
          "INSERT INTO watchlist_memberships (id, asset_id, sort_order, created_at_ms) VALUES (?, ?, ?, ?)",
        )
        .run(input.id, input.assetId, next.value, toMs(input.createdAt));
      return this.findByAssetId(input.assetId)!;
    });
  }

  reorder(assetIds: readonly string[]): readonly WatchlistEntry[] {
    return this.immediate(() => {
      const current = this.list();
      const requested = new Set(assetIds);
      const currentIds = new Set(current.map((entry) => entry.assetId));
      if (
        requested.size !== assetIds.length ||
        currentIds.size !== requested.size ||
        [...currentIds].some((assetId) => !requested.has(assetId))
      ) {
        throw new WatchlistOrderConflictError();
      }

      this.moveOrdersOutOfRange(current);
      const update = this.client.sqlite.prepare(
        "UPDATE watchlist_memberships SET sort_order = ? WHERE asset_id = ?",
      );
      assetIds.forEach((assetId, index) => update.run(index, assetId));
      return this.list();
    });
  }

  remove(assetId: string): boolean {
    return this.immediate(() => {
      const deleted = this.client.sqlite
        .prepare("DELETE FROM watchlist_memberships WHERE asset_id = ?")
        .run(assetId).changes;
      if (deleted === 0) return false;

      const remaining = this.list();
      this.moveOrdersOutOfRange(remaining);
      const update = this.client.sqlite.prepare(
        "UPDATE watchlist_memberships SET sort_order = ? WHERE asset_id = ?",
      );
      remaining.forEach((entry, index) => update.run(index, entry.assetId));
      return true;
    });
  }

  private moveOrdersOutOfRange(entries: readonly WatchlistEntry[]): void {
    if (entries.length === 0) return;
    const maximum = entries.reduce((value, entry) => Math.max(value, entry.sortOrder), 0);
    const offset = maximum + entries.length + 1;
    this.client.sqlite
      .prepare("UPDATE watchlist_memberships SET sort_order = sort_order + ?")
      .run(offset);
  }
}
import { randomUUID } from "node:crypto";

import type { WatchlistRepositoryPort } from "../../application/ports/repositories";
