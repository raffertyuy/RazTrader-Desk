import type {
  AssetRecordLike,
  MarketQuoteSectionDto,
  QuoteReaderPort,
} from "@/application/services/user-domain-dtos";
import { toQuoteDto } from "@/application/services/market-workspace-service";
import type { NormalizedQuote, ProviderItemResult } from "@/domain/market-data/types";

import type { DatabaseClient } from "../db/client";

interface QuoteCacheRow {
  readonly provider: "YAHOO" | "FIXTURE";
  readonly payload_json: string;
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
  | "NOT_FOUND"
  | "NO_DATA"
  | "UNKNOWN";

function publicFailureCode(value: string | null | undefined): PublicFailureCode {
  return value !== null && value !== undefined && publicFailureCodes.has(value as PublicFailureCode)
    ? (value as PublicFailureCode)
    : "UNKNOWN";
}

function parseQuote(
  payloadJson: string,
  providerSymbol: string,
): ProviderItemResult<NormalizedQuote> | null {
  const parsed = JSON.parse(payloadJson) as unknown;
  if (!Array.isArray(parsed)) return null;
  const entry = parsed.find(
    (candidate): candidate is [string, ProviderItemResult<NormalizedQuote>] =>
      Array.isArray(candidate) && candidate[0] === providerSymbol && candidate.length === 2,
  );
  return entry?.[1] ?? null;
}

export class SqliteQuoteReader implements QuoteReaderPort {
  public constructor(
    private readonly client: DatabaseClient,
    private readonly nowMs: () => number = Date.now,
  ) {}

  public getQuote(asset: AssetRecordLike): MarketQuoteSectionDto {
    const rows = this.client.sqlite
      .prepare(
        `SELECT provider, payload_json, source_at_ms, fetched_at_ms, last_success_at_ms,
                fresh_until_ms, stale_since_ms, last_attempt_at_ms,
                last_error_code, last_error_message
           FROM market_cache_entries
          WHERE data_kind = 'QUOTE' AND provider = ? AND payload_json IS NOT NULL
          ORDER BY last_success_at_ms DESC, updated_at_ms DESC
          LIMIT 100`,
      )
      .all(asset.provider) as QuoteCacheRow[];

    for (const row of rows) {
      const item = parseQuote(row.payload_json, asset.providerSymbol);
      if (item === null) continue;
      const quote = item.ok ? item.value : null;
      const failure = item.ok ? null : item.failure;
      const expired = row.fresh_until_ms === null || row.fresh_until_ms < this.nowMs();
      return {
        data: quote === null ? null : toQuoteDto(quote),
        cache: {
          provider: row.provider,
          sourceLabel:
            quote?.sourceLabel ??
            (row.provider === "YAHOO" ? "Yahoo Finance" : "Synthetic fixture data (test only)"),
          sourceTimestamp: quote?.sourceTimestamp ?? instant(row.source_at_ms),
          retrievedAt: instant(row.fetched_at_ms),
          lastSuccessfulAt: instant(row.last_success_at_ms),
          freshUntil: instant(row.fresh_until_ms),
          staleSince: expired
            ? (instant(row.stale_since_ms) ?? instant(row.fresh_until_ms))
            : instant(row.stale_since_ms),
          state: failure !== null ? "UNAVAILABLE" : expired ? "STALE" : "CACHED",
          session: quote?.session ?? "UNKNOWN",
          ageSeconds:
            row.source_at_ms === null
              ? null
              : Math.max(0, Math.floor((this.nowMs() - row.source_at_ms) / 1_000)),
          revalidating: false,
          lastError:
            failure === null && row.last_error_code === null
              ? null
              : {
                  code: publicFailureCode(failure?.code ?? row.last_error_code),
                  message:
                    failure?.safeMessage ??
                    row.last_error_message ??
                    "The last quote refresh did not complete.",
                  retryable: failure?.retryable ?? false,
                  occurredAt:
                    failure?.occurredAt ??
                    instant(row.last_attempt_at_ms) ??
                    new Date(this.nowMs()).toISOString(),
                },
        },
      };
    }

    return {
      data: null,
      cache: {
        provider: asset.provider,
        sourceLabel:
          asset.provider === "YAHOO" ? "Yahoo Finance" : "Synthetic fixture data (test only)",
        sourceTimestamp: null,
        retrievedAt: null,
        lastSuccessfulAt: null,
        freshUntil: null,
        staleSince: null,
        state: "UNAVAILABLE",
        session: "UNKNOWN",
        ageSeconds: null,
        revalidating: false,
        lastError: null,
      },
    };
  }
}
