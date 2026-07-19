import type {
  AssetRecordLike,
  MarketQuoteSectionDto,
  QuoteReaderPort,
} from "@/application/services/user-domain-dtos";
import { toQuoteDto } from "@/application/services/market-workspace-service";
import type {
  NormalizedQuote,
  ProviderFallback,
  ProviderItemResult,
  ProviderName,
} from "@/domain/market-data/types";
import type { MarketDataMode } from "@/lib/config/env";

import type { DatabaseClient } from "../db/client";

interface QuoteCacheRow {
  readonly provider: ProviderName;
  readonly provider_symbol: string;
  readonly asset_id: string | null;
  readonly payload_json: string | null;
  readonly source_at_ms: number | null;
  readonly fetched_at_ms: number | null;
  readonly last_success_at_ms: number | null;
  readonly fresh_until_ms: number | null;
  readonly stale_since_ms: number | null;
  readonly last_attempt_at_ms: number | null;
  readonly last_error_code: string | null;
  readonly last_error_message: string | null;
}

function instant(value: number | null): string | null {
  return value === null ? null : new Date(value).toISOString();
}

const publicFailureCodes = new Set([
  "RATE_LIMITED",
  "TIMEOUT",
  "NETWORK",
  "UPSTREAM_UNAVAILABLE",
  "UPSTREAM_RESPONSE_CHANGED",
  "AUTHENTICATION_REQUIRED",
  "ENTITLEMENT_REQUIRED",
  "AMBIGUOUS_CONTRACT",
  "PRIVACY_BLOCKED",
  "MAINTENANCE",
  "NOT_FOUND",
  "NO_DATA",
  "UNKNOWN",
] as const);

type PublicFailureCode =
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "NETWORK"
  | "UPSTREAM_UNAVAILABLE"
  | "UPSTREAM_RESPONSE_CHANGED"
  | "AUTHENTICATION_REQUIRED"
  | "ENTITLEMENT_REQUIRED"
  | "AMBIGUOUS_CONTRACT"
  | "PRIVACY_BLOCKED"
  | "MAINTENANCE"
  | "NOT_FOUND"
  | "NO_DATA"
  | "UNKNOWN";

function publicFailureCode(value: string | null | undefined): PublicFailureCode {
  return value !== null && value !== undefined && publicFailureCodes.has(value as PublicFailureCode)
    ? (value as PublicFailureCode)
    : "UNKNOWN";
}

const retryableFailureCodes = new Set<PublicFailureCode>([
  "RATE_LIMITED",
  "TIMEOUT",
  "NETWORK",
  "UPSTREAM_UNAVAILABLE",
]);

function fallbackReasonCode(code: string): string {
  let reasonCode: string;
  switch (code) {
    case "AUTHENTICATION_REQUIRED":
      reasonCode = "IBKR_LOGIN_REQUIRED";
      break;
    case "ENTITLEMENT_REQUIRED":
      reasonCode = "IBKR_ENTITLEMENT_REQUIRED";
      break;
    case "AMBIGUOUS_CONTRACT":
      reasonCode = "IBKR_CONTRACT_AMBIGUOUS";
      break;
    case "PRIVACY_BLOCKED":
      reasonCode = "IBKR_PRIVACY_REVIEW_REQUIRED";
      break;
    case "NOT_FOUND":
    case "NO_DATA":
    case "UNSUPPORTED_ASSET":
      reasonCode = "IBKR_DATA_UNAVAILABLE";
      break;
    case "RATE_LIMITED":
      reasonCode = "IBKR_RATE_LIMITED";
      break;
    case "MAINTENANCE":
    case "UPSTREAM_UNAVAILABLE":
      reasonCode = "IBKR_MAINTENANCE";
      break;
    case "TIMEOUT":
    case "NETWORK":
      reasonCode = "IBKR_GATEWAY_UNREACHABLE";
      break;
    case "CANCELLED":
      reasonCode = "IBKR_REQUEST_CANCELLED";
      break;
    default:
      reasonCode = "IBKR_REQUEST_FAILED";
      break;
  }
  return reasonCode;
}

function ibkrFallback(
  row: QuoteCacheRow | undefined,
  item: ProviderItemResult<NormalizedQuote> | null,
): ProviderFallback | null {
  if (row?.provider !== "IBKR") return null;
  const code = item !== null && !item.ok ? item.failure.code : row.last_error_code;
  return code === null ? null : { attemptedProvider: "IBKR", reasonCode: fallbackReasonCode(code) };
}

function isProviderName(value: unknown): value is ProviderName {
  return value === "YAHOO" || value === "IBKR" || value === "FIXTURE";
}

function parseQuote(
  payloadJson: string,
  providerSymbol: string,
): ProviderItemResult<NormalizedQuote> | null {
  const parsed = JSON.parse(payloadJson) as unknown;
  if (!Array.isArray(parsed)) return null;
  const entry = parsed.find(
    (candidate) =>
      Array.isArray(candidate) && candidate[0] === providerSymbol && candidate.length === 2,
  );
  if (!Array.isArray(entry)) return null;
  const item = entry[1] as unknown;
  if (item === null || typeof item !== "object" || Array.isArray(item) || !("ok" in item)) {
    return null;
  }
  const record = item as Record<string, unknown>;
  if (record.ok === true) {
    const value = record.value;
    return value !== null &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      isProviderName((value as Record<string, unknown>).provider) &&
      typeof (value as Record<string, unknown>).providerSymbol === "string"
      ? (item as ProviderItemResult<NormalizedQuote>)
      : null;
  }
  if (record.ok === false) {
    const failure = record.failure;
    return failure !== null &&
      typeof failure === "object" &&
      !Array.isArray(failure) &&
      isProviderName((failure as Record<string, unknown>).provider)
      ? (item as ProviderItemResult<NormalizedQuote>)
      : null;
  }
  return null;
}

function normalizeSymbol(value: string): string {
  return value.trim().toUpperCase();
}

function itemMatchesProvider(
  row: QuoteCacheRow,
  item: ProviderItemResult<NormalizedQuote>,
  providerSymbol: string,
): boolean {
  return item.ok
    ? item.value.provider === row.provider &&
        normalizeSymbol(item.value.providerSymbol) === normalizeSymbol(providerSymbol)
    : item.failure.provider === row.provider;
}

function rowCorrelatesToAsset(
  row: QuoteCacheRow,
  asset: AssetRecordLike,
  parsedItem: ProviderItemResult<NormalizedQuote> | null,
): boolean {
  if (row.asset_id === asset.id) return true;
  if (row.asset_id !== null) return false;
  return (
    normalizeSymbol(row.provider_symbol) === normalizeSymbol(asset.providerSymbol) ||
    parsedItem !== null
  );
}

function failureTimestamp(row: QuoteCacheRow): number {
  return row.last_attempt_at_ms ?? -1;
}

function sourceLabel(provider: ProviderName): string {
  return provider === "YAHOO"
    ? "Yahoo Finance"
    : provider === "IBKR"
      ? "Interactive Brokers"
      : "Synthetic fixture data (test only)";
}

function lastError(
  row: QuoteCacheRow,
  failure: ProviderItemResult<NormalizedQuote> | null,
  nowMs: number,
): MarketQuoteSectionDto["cache"]["lastError"] {
  const itemFailure = failure !== null && !failure.ok ? failure.failure : null;
  const code = publicFailureCode(itemFailure?.code ?? row.last_error_code);
  if (itemFailure === null && row.last_error_code === null) return null;
  return {
    code,
    message:
      itemFailure?.safeMessage ??
      row.last_error_message ??
      "The last quote refresh did not complete.",
    retryable: itemFailure?.retryable ?? retryableFailureCodes.has(code),
    occurredAt:
      itemFailure?.occurredAt ?? instant(row.last_attempt_at_ms) ?? new Date(nowMs).toISOString(),
  };
}

export class SqliteQuoteReader implements QuoteReaderPort {
  public constructor(
    private readonly client: DatabaseClient,
    private readonly nowMs: () => number = Date.now,
    private readonly mode: MarketDataMode = "offline",
  ) {}

  public getQuote(asset: AssetRecordLike): MarketQuoteSectionDto {
    const providers: readonly ProviderName[] =
      this.mode === "yahoo"
        ? ["YAHOO"]
        : this.mode === "ibkr"
          ? ["IBKR"]
          : this.mode === "fixture"
            ? ["FIXTURE"]
            : this.mode === "hybrid"
              ? ["IBKR", "YAHOO"]
              : ["IBKR", "YAHOO", "FIXTURE"];
    const placeholders = providers.map(() => "?").join(", ");
    const rows = this.client.sqlite
      .prepare(
        `SELECT provider, provider_symbol, asset_id, payload_json, source_at_ms,
                fetched_at_ms, last_success_at_ms, fresh_until_ms, stale_since_ms, last_attempt_at_ms,
                last_error_code, last_error_message
           FROM market_cache_entries
          WHERE data_kind = 'QUOTE'
            AND provider IN (${placeholders})
            AND (asset_id = ? OR asset_id IS NULL)
          ORDER BY last_success_at_ms DESC, updated_at_ms DESC
          LIMIT 100`,
      )
      .all(...providers, asset.id) as QuoteCacheRow[];
    const nowMs = this.nowMs();
    const parsedRows = rows.map((row) => {
      const parsedItem =
        row.payload_json === null ? null : parseQuote(row.payload_json, asset.providerSymbol);
      return {
        correlated: rowCorrelatesToAsset(row, asset, parsedItem),
        item:
          parsedItem !== null && itemMatchesProvider(row, parsedItem, asset.providerSymbol)
            ? parsedItem
            : null,
        row,
      };
    });
    const candidates = parsedRows.filter(
      (
        entry,
      ): entry is {
        readonly correlated: true;
        readonly item: ProviderItemResult<NormalizedQuote>;
        readonly row: QuoteCacheRow;
      } => entry.correlated && entry.item !== null,
    );
    const selected =
      this.mode === "hybrid"
        ? (candidates.find(
            ({ item, row }) =>
              row.provider === "IBKR" &&
              item.ok &&
              row.last_error_code === null &&
              row.fresh_until_ms !== null &&
              row.fresh_until_ms >= nowMs,
          ) ??
          candidates.find(
            ({ item, row }) =>
              row.provider === "YAHOO" &&
              item.ok &&
              row.last_error_code === null &&
              row.fresh_until_ms !== null &&
              row.fresh_until_ms >= nowMs,
          ) ??
          candidates.find(({ item, row }) => row.provider === "YAHOO" && item.ok) ??
          candidates.find(({ item, row }) => row.provider === "IBKR" && item.ok) ??
          candidates.find(({ row }) => row.provider === "IBKR") ??
          candidates.find(({ row }) => row.provider === "YAHOO"))
        : candidates[0];
    const fallbackEntry =
      this.mode === "hybrid"
        ? parsedRows
            .filter(
              ({ correlated, item, row }) =>
                correlated &&
                row.provider === "IBKR" &&
                (row.last_error_code !== null || (item !== null && !item.ok)),
            )
            .sort((left, right) => failureTimestamp(right.row) - failureTimestamp(left.row))[0]
        : undefined;
    const fallback =
      fallbackEntry === undefined ? null : ibkrFallback(fallbackEntry.row, fallbackEntry.item);

    if (selected !== undefined) {
      const { item, row } = selected;
      const quote = item.ok ? item.value : null;
      const expired = row.fresh_until_ms === null || row.fresh_until_ms < nowMs;
      return {
        data: quote === null ? null : toQuoteDto(quote),
        cache: {
          provider: quote?.provider ?? row.provider,
          sourceLabel: quote?.sourceLabel ?? sourceLabel(row.provider),
          sourceTimestamp: quote?.sourceTimestamp ?? instant(row.source_at_ms),
          retrievedAt: instant(row.fetched_at_ms),
          lastSuccessfulAt: instant(row.last_success_at_ms),
          freshUntil: instant(row.fresh_until_ms),
          staleSince: expired
            ? (instant(row.stale_since_ms) ?? instant(row.fresh_until_ms))
            : instant(row.stale_since_ms),
          state: !item.ok ? "UNAVAILABLE" : expired ? "STALE" : "CACHED",
          session: quote?.session ?? "UNKNOWN",
          ageSeconds:
            row.source_at_ms === null
              ? null
              : Math.max(0, Math.floor((nowMs - row.source_at_ms) / 1_000)),
          revalidating: false,
          fallback:
            quote?.fallback ??
            (quote?.provider === "YAHOO" || row.provider === "YAHOO" ? fallback : null),
          lastError: lastError(row, item, nowMs),
        },
      };
    }

    const unavailableProvider: ProviderName =
      this.mode === "ibkr" ? "IBKR" : this.mode === "fixture" ? "FIXTURE" : asset.provider;
    const failedRow = parsedRows
      .filter(
        ({ correlated, row }) =>
          correlated && row.provider === unavailableProvider && row.last_error_code !== null,
      )
      .sort((left, right) => failureTimestamp(right.row) - failureTimestamp(left.row))[0]?.row;
    return {
      data: null,
      cache: {
        provider: unavailableProvider,
        sourceLabel: sourceLabel(unavailableProvider),
        sourceTimestamp: instant(failedRow?.source_at_ms ?? null),
        retrievedAt: instant(failedRow?.fetched_at_ms ?? null),
        lastSuccessfulAt: instant(failedRow?.last_success_at_ms ?? null),
        freshUntil: instant(failedRow?.fresh_until_ms ?? null),
        staleSince: instant(failedRow?.stale_since_ms ?? null),
        state: "UNAVAILABLE",
        session: "UNKNOWN",
        ageSeconds:
          failedRow?.source_at_ms === null || failedRow?.source_at_ms === undefined
            ? null
            : Math.max(0, Math.floor((nowMs - failedRow.source_at_ms) / 1_000)),
        revalidating: false,
        fallback: null,
        lastError: failedRow === undefined ? null : lastError(failedRow, null, nowMs),
      },
    };
  }
}
