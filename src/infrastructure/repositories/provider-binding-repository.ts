import { randomUUID } from "node:crypto";

import type { ProviderName } from "@/domain/market-data/types";

import type { DatabaseClient } from "../db/client";
import { DatabaseRepository } from "./database-repository";

export const providerBindingStatuses = ["RESOLVED", "AMBIGUOUS", "FAILED", "DISABLED"] as const;
export type ProviderBindingStatus = (typeof providerBindingStatuses)[number];
export type ProviderIdentityConfidence = "CONFIRMED" | "PARTIAL";

export interface ProviderBindingRecord {
  readonly id: string;
  readonly assetId: string;
  readonly provider: ProviderName;
  readonly providerSymbol: string;
  readonly providerExternalId: string | null;
  readonly exchangeCode: string | null;
  readonly currency: string;
  readonly status: ProviderBindingStatus;
  readonly identityConfidence: ProviderIdentityConfidence;
  readonly lastValidatedAt: string | null;
  readonly lastFailureCode: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface ProviderBindingRow {
  readonly id: string;
  readonly asset_id: string;
  readonly provider: ProviderName;
  readonly provider_symbol: string;
  readonly provider_external_id: string | null;
  readonly exchange_code: string | null;
  readonly currency: string;
  readonly status: ProviderBindingStatus;
  readonly identity_confidence: ProviderIdentityConfidence;
  readonly last_validated_at_ms: number | null;
  readonly last_failure_code: string | null;
  readonly created_at_ms: number;
  readonly updated_at_ms: number;
}

function instant(value: number | null): string | null {
  return value === null ? null : new Date(value).toISOString();
}

function mapRow(row: ProviderBindingRow): ProviderBindingRecord {
  return {
    id: row.id,
    assetId: row.asset_id,
    provider: row.provider,
    providerSymbol: row.provider_symbol,
    providerExternalId: row.provider_external_id,
    exchangeCode: row.exchange_code,
    currency: row.currency,
    status: row.status,
    identityConfidence: row.identity_confidence,
    lastValidatedAt: instant(row.last_validated_at_ms),
    lastFailureCode: row.last_failure_code,
    createdAt: instant(row.created_at_ms)!,
    updatedAt: instant(row.updated_at_ms)!,
  };
}

const SELECT_BINDING = `
  SELECT id, asset_id, provider, provider_symbol, provider_external_id, exchange_code,
         currency, status, identity_confidence, last_validated_at_ms, last_failure_code,
         created_at_ms, updated_at_ms
    FROM asset_provider_bindings`;

export interface ResolvedProviderBindingInput {
  readonly provider: ProviderName;
  readonly providerSymbol: string;
  readonly providerExternalId: string;
  readonly exchangeCode: string | null;
  readonly currency: string;
  readonly identityConfidence: ProviderIdentityConfidence;
  readonly validatedAt: string;
}

export interface IbkrBindingStore {
  findResolvedByCanonicalSymbol(providerSymbol: string): ProviderBindingRecord | null;
  saveResolvedByCanonicalSymbol(
    canonicalProviderSymbol: string,
    binding: ResolvedProviderBindingInput,
  ): ProviderBindingRecord | null;
}

export class ProviderBindingRepository extends DatabaseRepository implements IbkrBindingStore {
  public constructor(
    client: DatabaseClient,
    private readonly options: {
      readonly idGenerator?: () => string;
      readonly now?: () => Date;
    } = {},
  ) {
    super(client);
  }

  private id(): string {
    return (this.options.idGenerator ?? randomUUID)();
  }

  private now(): Date {
    return (this.options.now ?? (() => new Date()))();
  }

  public find(assetId: string, provider: ProviderName): ProviderBindingRecord | null {
    const row = this.client.sqlite
      .prepare(`${SELECT_BINDING} WHERE asset_id = ? AND provider = ?`)
      .get(assetId, provider) as ProviderBindingRow | undefined;
    return row === undefined ? null : mapRow(row);
  }

  public findResolvedByCanonicalSymbol(providerSymbol: string): ProviderBindingRecord | null {
    const row = this.client.sqlite
      .prepare(
        `${SELECT_BINDING}
           WHERE provider = 'IBKR' AND status = 'RESOLVED'
             AND asset_id = (
               SELECT id FROM assets
                WHERE provider_symbol = ?
                ORDER BY CASE provider WHEN 'YAHOO' THEN 0 ELSE 1 END, id
                LIMIT 1
             )`,
      )
      .get(providerSymbol.trim().toUpperCase()) as ProviderBindingRow | undefined;
    return row === undefined ? null : mapRow(row);
  }

  public saveResolvedByCanonicalSymbol(
    canonicalProviderSymbol: string,
    binding: ResolvedProviderBindingInput,
  ): ProviderBindingRecord | null {
    const asset = this.client.sqlite
      .prepare(
        `SELECT id FROM assets
          WHERE provider_symbol = ?
          ORDER BY CASE provider WHEN 'YAHOO' THEN 0 ELSE 1 END, id
          LIMIT 1`,
      )
      .get(canonicalProviderSymbol.trim().toUpperCase()) as { readonly id: string } | undefined;
    if (asset === undefined) return null;

    const nowMs = this.now().getTime();
    const validatedAtMs = Date.parse(binding.validatedAt);
    if (
      !Number.isSafeInteger(nowMs) ||
      nowMs < 0 ||
      !Number.isSafeInteger(validatedAtMs) ||
      validatedAtMs < 0
    ) {
      throw new TypeError("Provider binding timestamps must be valid non-negative instants.");
    }

    this.immediate(() => {
      this.client.sqlite
        .prepare(
          `INSERT INTO asset_provider_bindings (
             id, asset_id, provider, provider_symbol, provider_external_id, exchange_code,
             currency, status, identity_confidence, last_validated_at_ms, last_failure_code,
             created_at_ms, updated_at_ms
           ) VALUES (?, ?, ?, ?, ?, ?, ?, 'RESOLVED', ?, ?, NULL, ?, ?)
           ON CONFLICT(asset_id, provider) DO UPDATE SET
             provider_symbol = excluded.provider_symbol,
             provider_external_id = excluded.provider_external_id,
             exchange_code = excluded.exchange_code,
             currency = excluded.currency,
             status = 'RESOLVED',
             identity_confidence = excluded.identity_confidence,
             last_validated_at_ms = excluded.last_validated_at_ms,
             last_failure_code = NULL,
             updated_at_ms = excluded.updated_at_ms`,
        )
        .run(
          this.id(),
          asset.id,
          binding.provider,
          binding.providerSymbol.trim().toUpperCase(),
          binding.providerExternalId,
          binding.exchangeCode,
          binding.currency,
          binding.identityConfidence,
          validatedAtMs,
          nowMs,
          nowMs,
        );
    });
    return this.find(asset.id, binding.provider);
  }
}
