import { createHash } from "node:crypto";

import type {
  AiContextReadPort,
  AiContextSnapshot,
} from "@/application/services/ai-context-service";
import type { Clock } from "@/application/ports/system";
import { systemClock } from "@/application/ports/system";
import { decimal, toDecimalString } from "@/domain/shared/decimal";
import type { ProviderName, ProviderNewsItem } from "@/domain/market-data/types";

import type { DatabaseClient } from "../db/client";
import type { SqliteQuoteReader } from "../market-data/sqlite-quote-reader";
import type { AssetRepository } from "../repositories/asset-repository";
import type { LedgerRepository } from "../repositories/ledger-repository";
import type { PlanningRepository } from "../repositories/planning-repository";
import type { WatchlistRepository } from "../repositories/watchlist-repository";

export interface SqliteAiContextReaderDependencies {
  readonly assets: AssetRepository;
  readonly watchlist: WatchlistRepository;
  readonly ledger: LedgerRepository;
  readonly planning: PlanningRepository;
  readonly quotes: SqliteQuoteReader;
  readonly database: DatabaseClient;
  readonly clock?: Clock;
}

interface NewsCacheRow {
  readonly provider: ProviderName;
  readonly payload_json: string;
  readonly source_at_ms: number | null;
  readonly fetched_at_ms: number | null;
  readonly last_success_at_ms: number | null;
  readonly fresh_until_ms: number | null;
  readonly last_error_code: string | null;
}

function instant(value: number | null): string | null {
  return value === null ? null : new Date(value).toISOString();
}

function aiSession(
  session: ReturnType<SqliteQuoteReader["getQuote"]>["cache"]["session"],
): "PRE" | "REGULAR" | "POST" | "FOREX" | "CLOSED" | "UNKNOWN" {
  switch (session) {
    case "PRE_MARKET":
      return "PRE";
    case "REGULAR":
      return "REGULAR";
    case "POST_MARKET":
      return "POST";
    case "FOREX_WEEKDAY":
      return "FOREX";
    case "CLOSED":
      return "CLOSED";
    case "UNKNOWN":
      return "UNKNOWN";
  }
}

function aiFreshness(quote: ReturnType<SqliteQuoteReader["getQuote"]>): {
  readonly status: "FRESH" | "DELAYED" | "CACHED" | "STALE" | "UNAVAILABLE";
  readonly provider: "YAHOO" | "FIXTURE";
  readonly sourceAt: string | null;
  readonly fetchedAt: string | null;
  readonly lastSuccessAt: string | null;
  readonly errorCode: string | null;
} {
  const state = quote.cache.state;
  return {
    status:
      state === "LIVEISH" || state === "FRESH"
        ? "FRESH"
        : state === "DELAYED"
          ? "DELAYED"
          : state === "CACHED"
            ? "CACHED"
            : state === "STALE"
              ? "STALE"
              : "UNAVAILABLE",
    provider: quote.cache.provider,
    sourceAt: quote.cache.sourceTimestamp,
    fetchedAt: quote.cache.retrievedAt,
    lastSuccessAt: quote.cache.lastSuccessfulAt,
    errorCode: quote.cache.lastError?.code ?? null,
  };
}

export class SqliteAiContextReader implements AiContextReadPort {
  private readonly clock: Clock;

  public constructor(private readonly dependencies: SqliteAiContextReaderDependencies) {
    this.clock = dependencies.clock ?? systemClock;
  }

  public async readSnapshot(): Promise<AiContextSnapshot> {
    const assets = this.dependencies.assets.list();
    const calculatedAt = this.clock.now().toISOString();
    const projections = assets.map((asset) => ({
      asset,
      projection: this.dependencies.ledger.projectForAsset(asset.id),
      quote: this.dependencies.quotes.getQuote(asset),
    }));
    const positions = projections
      .filter(({ projection }) => decimal(projection.quantity).gt(0))
      .map(({ asset, projection, quote }) => ({
        assetId: asset.id,
        displaySymbol: asset.displaySymbol,
        quantity: projection.quantity,
        averageCost: projection.averageCost,
        costBasis: projection.totalCostBasis,
        currency: asset.nativeCurrency,
        realizedProfitLoss: projection.realizedProfitLoss,
        unrealizedProfitLoss:
          quote.data?.regularMarketPrice === null || quote.data === null
            ? null
            : toDecimalString(
                decimal(quote.data.regularMarketPrice)
                  .times(projection.quantity)
                  .minus(projection.totalCostBasis),
              ),
        marketValue:
          quote.data?.regularMarketPrice === null || quote.data === null
            ? null
            : toDecimalString(decimal(quote.data.regularMarketPrice).times(projection.quantity)),
        calculatedAt,
      }));
    const activeIds = new Set([
      ...this.dependencies.watchlist.list().map((entry) => entry.assetId),
      ...positions.map((position) => position.assetId),
    ]);
    const cachedQuotes = projections.flatMap(({ asset, quote }) =>
      quote.data === null
        ? []
        : [
            {
              assetId: asset.id,
              providerSymbol: asset.providerSymbol,
              price: quote.data.regularMarketPrice,
              previousClose: quote.data.regularMarketPreviousClose,
              currency: quote.data.currency,
              session: aiSession(quote.cache.session),
              freshness: aiFreshness(quote),
            },
          ],
    );
    const cachedAssetIds = new Set(cachedQuotes.map((quote) => quote.assetId));
    const missingAssetIds = [...activeIds].filter((assetId) => !cachedAssetIds.has(assetId));
    const cachedNews = this.readCachedNews(assets);

    return {
      watchlist: this.dependencies.watchlist.list().map((entry) => ({
        assetId: entry.assetId,
        displaySymbol: entry.asset.displaySymbol,
        providerSymbol: entry.asset.providerSymbol,
        name: entry.asset.name,
        assetType: entry.asset.assetType,
        nativeCurrency: entry.asset.nativeCurrency,
        sortOrder: entry.sortOrder,
      })),
      positions,
      ledgerEvents: assets.flatMap((asset) =>
        this.dependencies.ledger.listForAsset(asset.id).map((event) => ({
          id: event.id,
          assetId: event.assetId,
          eventType: event.eventType,
          effectiveAt: event.effectiveAt,
          quantity: event.quantity,
          pricePerUnit: event.unitPrice,
          currency: event.currency,
          fees: event.fees,
          notesMarkdown: event.notesMarkdown,
        })),
      ),
      theses: assets.flatMap((asset) => {
        const thesis = this.dependencies.planning.getThesis(asset.id);
        return thesis === null
          ? []
          : [
              {
                assetId: asset.id,
                entryRationale: thesis.entryRationaleMarkdown,
                fundamentalThesis: thesis.fundamentalThesisMarkdown,
                technicalSetup: thesis.technicalSetupMarkdown,
                risks: thesis.risksMarkdown,
                intendedHoldingPeriod: thesis.intendedHoldingPeriod,
                exitConditions: thesis.exitConditionsMarkdown,
                invalidationConditions: thesis.invalidationConditionsMarkdown,
                reviewAt: thesis.reviewDate === null ? null : `${thesis.reviewDate}T00:00:00.000Z`,
                updatedAt: thesis.updatedAt,
              },
            ];
      }),
      personalTargets: assets.flatMap((asset) =>
        this.dependencies.planning.listTargets(asset.id).map((target) => ({
          id: target.id,
          assetId: target.assetId,
          value: target.value,
          currency: target.currency,
          targetAt: target.targetAt,
          horizon: target.horizon,
          status: target.status,
          notesMarkdown: target.notesMarkdown,
          updatedAt: target.updatedAt,
        })),
      ),
      cachedQuotes,
      cachedNews,
      completeness: {
        marketDataComplete: missingAssetIds.length === 0,
        missingAssetIds,
        warnings: [
          ...(missingAssetIds.length === 0
            ? []
            : ["One or more active assets do not have a usable cached quote."]),
          ...(cachedNews.length === 0
            ? ["No normalized local news cache entry is currently available."]
            : []),
        ],
      },
    };
  }

  private readCachedNews(assets: ReturnType<AssetRepository["list"]>) {
    const rows = this.dependencies.database.sqlite
      .prepare(
        `SELECT provider, payload_json, source_at_ms, fetched_at_ms, last_success_at_ms,
                fresh_until_ms, last_error_code
           FROM market_cache_entries
          WHERE data_kind = 'NEWS' AND payload_json IS NOT NULL
          ORDER BY last_success_at_ms DESC, updated_at_ms DESC
          LIMIT 1000`,
      )
      .all() as NewsCacheRow[];
    const assetIdsBySymbol = new Map<string, string[]>();
    for (const asset of assets) {
      const ids = assetIdsBySymbol.get(asset.providerSymbol) ?? [];
      ids.push(asset.id);
      assetIdsBySymbol.set(asset.providerSymbol, ids);
    }
    const seen = new Set<string>();
    return rows.flatMap((row) => {
      const payload = JSON.parse(row.payload_json) as unknown;
      if (!Array.isArray(payload)) return [];
      return (payload as ProviderNewsItem[]).flatMap((item) => {
        const assetIds = [item.providerSymbol, ...item.relatedProviderSymbols]
          .flatMap((symbol) => assetIdsBySymbol.get(symbol) ?? [])
          .filter((id, index, values) => values.indexOf(id) === index)
          .slice(0, 64);
        if (assetIds.length === 0) return [];
        const id = (
          item.providerItemId ??
          createHash("sha256")
            .update(`${item.providerSymbol}\u001f${item.publishedAt}\u001f${item.headline}`)
            .digest("hex")
        ).slice(0, 128);
        if (seen.has(id)) return [];
        seen.add(id);
        const expired = row.fresh_until_ms === null || row.fresh_until_ms < this.clock.nowMs();
        return [
          {
            id,
            assetIds,
            headline: item.headline.slice(0, 512),
            publisher: item.publisher.slice(0, 256),
            publishedAt: item.publishedAt,
            summary: item.summary?.slice(0, 1024) ?? null,
            articleUrl: item.articleUrl,
            freshness: {
              status: expired ? ("STALE" as const) : ("CACHED" as const),
              provider: row.provider,
              sourceAt: instant(row.source_at_ms),
              fetchedAt: instant(row.fetched_at_ms),
              lastSuccessAt: instant(row.last_success_at_ms),
              errorCode: row.last_error_code,
            },
          },
        ];
      });
    });
  }
}
