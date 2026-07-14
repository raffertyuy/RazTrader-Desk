import { assetTypes, enrichmentStatuses, marketProviders, metadataSources } from "../db/schema";
import type { DatabaseClient } from "../db/client";
import { DatabaseRepository } from "./database-repository";

export type AssetType = (typeof assetTypes)[number];
export type AssetProvider = (typeof marketProviders)[number];
export type AssetMetadataSource = (typeof metadataSources)[number];
export type AssetEnrichmentStatus = (typeof enrichmentStatuses)[number];

export interface AssetWrite {
  readonly id: string;
  readonly displaySymbol: string;
  readonly providerSymbol: string;
  readonly name: string | null;
  readonly assetType: AssetType;
  readonly exchangeCode: string | null;
  readonly exchangeName: string | null;
  readonly exchangeTimezone: string | null;
  readonly nativeCurrency: string;
  readonly provider: AssetProvider;
  readonly providerId: string | null;
  readonly metadataSource: AssetMetadataSource;
  readonly enrichmentStatus: AssetEnrichmentStatus;
  readonly enrichmentErrorCode: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type AssetRecord = AssetWrite;

export interface AssetDatabaseRow {
  readonly id: string;
  readonly display_symbol: string;
  readonly provider_symbol: string;
  readonly name: string | null;
  readonly asset_type: AssetType;
  readonly exchange_code: string | null;
  readonly exchange_name: string | null;
  readonly exchange_timezone: string | null;
  readonly native_currency: string;
  readonly provider: AssetProvider;
  readonly provider_id: string | null;
  readonly metadata_source: AssetMetadataSource;
  readonly enrichment_status: AssetEnrichmentStatus;
  readonly enrichment_error_code: string | null;
  readonly created_at_ms: number;
  readonly updated_at_ms: number;
}

export class AssetWriteConflictError extends Error {
  readonly code = "ASSET_WRITE_CONFLICT";

  constructor() {
    super("The canonical asset has been updated since this write was prepared");
    this.name = "AssetWriteConflictError";
  }
}

function instantToMs(value: string, field: string): number {
  const milliseconds = Date.parse(value);
  if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) {
    throw new TypeError(`${field} must be a valid non-negative UTC instant`);
  }
  return milliseconds;
}

function msToInstant(value: number): string {
  return new Date(value).toISOString();
}

export function mapAssetRow(row: AssetDatabaseRow): AssetRecord {
  return {
    id: row.id,
    displaySymbol: row.display_symbol,
    providerSymbol: row.provider_symbol,
    name: row.name,
    assetType: row.asset_type,
    exchangeCode: row.exchange_code,
    exchangeName: row.exchange_name,
    exchangeTimezone: row.exchange_timezone,
    nativeCurrency: row.native_currency,
    provider: row.provider,
    providerId: row.provider_id,
    metadataSource: row.metadata_source,
    enrichmentStatus: row.enrichment_status,
    enrichmentErrorCode: row.enrichment_error_code,
    createdAt: msToInstant(row.created_at_ms),
    updatedAt: msToInstant(row.updated_at_ms),
  };
}

const SELECT_ASSET = `
  SELECT id, display_symbol, provider_symbol, name, asset_type, exchange_code,
         exchange_name, exchange_timezone, native_currency, provider, provider_id,
         metadata_source, enrichment_status, enrichment_error_code, created_at_ms, updated_at_ms
  FROM assets`;

export interface AssetRepositoryOptions {
  readonly idGenerator?: () => string;
  readonly now?: () => Date;
}

export class AssetRepository extends DatabaseRepository implements AssetRepositoryPort {
  private readonly idGenerator: () => string;
  private readonly now: () => Date;

  constructor(client: DatabaseClient, options: AssetRepositoryOptions = {}) {
    super(client);
    this.idGenerator = options.idGenerator ?? randomUUID;
    this.now = options.now ?? (() => new Date());
  }

  findById(id: string): AssetRecord | null {
    const row = this.client.sqlite.prepare(`${SELECT_ASSET} WHERE id = ?`).get(id) as
      AssetDatabaseRow | undefined;
    return row === undefined ? null : mapAssetRow(row);
  }

  findByCanonicalIdentity(provider: string, providerSymbol: string): AssetRecord | null {
    const row = this.client.sqlite
      .prepare(`${SELECT_ASSET} WHERE provider = ? AND provider_symbol = ?`)
      .get(provider.trim().toUpperCase(), providerSymbol.trim().toUpperCase()) as
      AssetDatabaseRow | undefined;
    return row === undefined ? null : mapAssetRow(row);
  }

  findByProviderSymbol(provider: AssetProvider, providerSymbol: string): AssetRecord | null {
    return this.findByCanonicalIdentity(provider, providerSymbol);
  }

  list(): readonly AssetRecord[] {
    return (
      this.client.sqlite
        .prepare(`${SELECT_ASSET} ORDER BY provider, provider_symbol, id`)
        .all() as AssetDatabaseRow[]
    ).map(mapAssetRow);
  }

  listAll(): readonly AssetRecord[] {
    return this.list();
  }

  listByIds(ids: readonly string[]): readonly AssetRecord[] {
    const records = new Map(this.list().map((asset) => [asset.id, asset]));
    return ids.flatMap((id) => {
      const asset = records.get(id);
      return asset === undefined ? [] : [asset];
    });
  }

  upsertCanonical(input: NewAsset): AssetRecord;
  upsertCanonical(input: AssetWrite): AssetRecord;
  upsertCanonical(input: NewAsset | AssetWrite): AssetRecord {
    const timestamp = this.now().toISOString();
    const write: AssetWrite =
      "createdAt" in input
        ? input
        : {
            ...input,
            id: input.id ?? this.idGenerator(),
            createdAt: timestamp,
            updatedAt: timestamp,
          };
    const provider = write.provider.trim().toUpperCase() as AssetProvider;
    const providerSymbol = write.providerSymbol.trim().toUpperCase();
    const createdAtMs = instantToMs(write.createdAt, "createdAt");
    const updatedAtMs = instantToMs(write.updatedAt, "updatedAt");

    return this.immediate(() => {
      const existing = this.client.sqlite
        .prepare(`${SELECT_ASSET} WHERE provider = ? AND provider_symbol = ?`)
        .get(provider, providerSymbol) as AssetDatabaseRow | undefined;

      if (existing === undefined) {
        this.client.sqlite
          .prepare(
            `INSERT INTO assets (
              id, display_symbol, provider_symbol, name, asset_type, exchange_code,
              exchange_name, exchange_timezone, native_currency, provider, provider_id,
              metadata_source, enrichment_status, enrichment_error_code, created_at_ms, updated_at_ms
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            write.id,
            write.displaySymbol,
            providerSymbol,
            write.name,
            write.assetType,
            write.exchangeCode,
            write.exchangeName,
            write.exchangeTimezone,
            write.nativeCurrency,
            provider,
            write.providerId,
            write.metadataSource,
            write.enrichmentStatus,
            write.enrichmentErrorCode,
            createdAtMs,
            updatedAtMs,
          );
        return this.findById(write.id)!;
      }

      if (updatedAtMs < existing.updated_at_ms) {
        throw new AssetWriteConflictError();
      }
      if (write.nativeCurrency !== existing.native_currency) {
        const history = this.client.sqlite
          .prepare("SELECT 1 FROM ledger_events WHERE asset_id = ? LIMIT 1")
          .get(existing.id);
        if (history !== undefined) {
          throw new AssetWriteConflictError();
        }
      }

      this.client.sqlite
        .prepare(
          `UPDATE assets SET
             display_symbol = ?, name = ?, asset_type = ?, exchange_code = ?,
             exchange_name = ?, exchange_timezone = ?, native_currency = ?, provider_id = ?,
             metadata_source = ?, enrichment_status = ?, enrichment_error_code = ?, updated_at_ms = ?
           WHERE id = ?`,
        )
        .run(
          write.displaySymbol,
          write.name,
          write.assetType,
          write.exchangeCode,
          write.exchangeName,
          write.exchangeTimezone,
          write.nativeCurrency,
          write.providerId,
          write.metadataSource,
          write.enrichmentStatus,
          write.enrichmentErrorCode,
          updatedAtMs,
          existing.id,
        );
      return this.findById(existing.id)!;
    });
  }
}
import { randomUUID } from "node:crypto";

import type { AssetRepositoryPort, NewAsset } from "../../application/ports/repositories";
