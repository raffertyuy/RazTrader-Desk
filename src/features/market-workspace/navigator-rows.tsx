import Link from "next/link";
import type { ReactNode } from "react";

import { ChangeValue } from "@/features/market-data/change-value";
import { MoneyValue } from "@/features/market-data/money-value";
import { provenanceFromCache } from "@/features/market-data/provenance";
import type {
  BaseCurrencyAggregateDto,
  CurrentPositionDto,
} from "@/lib/client/contracts/portfolio";
import type { CacheMetadataDto, WatchlistItemDto } from "@/lib/client/contracts/market-data";

import styles from "./market-workspace.module.css";

function assetMetadataLabel(
  asset: CurrentPositionDto["asset"] | WatchlistItemDto["asset"],
): string {
  if (asset.name !== null) return asset.name;
  return asset.enrichmentStatus === "PENDING" ? "Metadata pending" : "Metadata unavailable";
}

function sentenceCase(value: string): string {
  const normalized = value.replaceAll("_", " ").toLowerCase();
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

function QuoteEvidence({ cache }: Readonly<{ cache: CacheMetadataDto }>) {
  const source = cache.provider === "FIXTURE" ? "Fixture" : "Provider";
  const freshness = sentenceCase(cache.state);
  const session = sentenceCase(cache.session);
  const activity = cache.revalidating ? "Refreshing" : null;
  const issue = cache.lastError === null ? null : "Provider issue";
  const fallbackReason = provenanceFromCache(cache).fallbackReason;
  const fallback =
    fallbackReason === null || fallbackReason === undefined
      ? null
      : `Yahoo fallback · ${fallbackReason}`;
  const label = [source, freshness, session, activity, issue, fallback].filter(Boolean).join(" · ");

  return (
    <span
      className={styles.navigatorRowEvidence}
      data-market-state={cache.state.toLowerCase()}
      title={`${label} · Source ${cache.sourceLabel}`}
    >
      {label}
    </span>
  );
}

function MissingHeadline({ label = "Unavailable" }: Readonly<{ label?: string }>) {
  return (
    <span className={styles.navigatorRowMissing} aria-label={label}>
      {label}
    </span>
  );
}

function RowView({
  identity,
  headline,
  metadata,
  change,
  evidence,
}: Readonly<{
  identity: string;
  headline: ReactNode;
  metadata: string;
  change: ReactNode;
  evidence: ReactNode;
}>) {
  return (
    <span className={styles.navigatorRowView}>
      <span className={styles.navigatorRowPrimary}>
        <strong className={styles.navigatorRowIdentity} title={identity}>
          {identity}
        </strong>
        <span className={styles.navigatorRowHeadline}>{headline}</span>
      </span>
      <span className={styles.navigatorRowSecondary}>
        <span className={styles.navigatorRowMetadata} title={metadata}>
          {metadata}
        </span>
        <span className={styles.navigatorRowChange}>{change}</span>
      </span>
      {evidence}
    </span>
  );
}

function aggregateHeadline(aggregate: BaseCurrencyAggregateDto | null | undefined) {
  if (aggregate === undefined) return <MissingHeadline label="Loading" />;
  if (aggregate === null) return <MissingHeadline />;
  if (aggregate.marketValue === null) {
    return <MissingHeadline label={aggregate.complete ? "Unavailable" : "Incomplete"} />;
  }
  return <MoneyValue value={aggregate.marketValue} currency={aggregate.baseCurrency} />;
}

function aggregateChange(aggregate: BaseCurrencyAggregateDto | null | undefined) {
  if (aggregate === undefined) return "Loading";
  if (aggregate === null) return "Unavailable";
  if (aggregate.dailyMovement === null) {
    return aggregate.complete ? "Unavailable" : "Incomplete";
  }
  return <ChangeValue value={aggregate.dailyMovement} currency={aggregate.baseCurrency} />;
}

function AggregateEvidence({
  aggregate,
}: Readonly<{ aggregate: BaseCurrencyAggregateDto | null | undefined }>) {
  if (aggregate === undefined) {
    return <span className={styles.navigatorRowEvidence}>Loading calculated aggregate</span>;
  }
  if (aggregate === null) {
    return (
      <span className={styles.navigatorRowEvidence} data-market-state="unavailable">
        Calculated aggregate unavailable
      </span>
    );
  }

  const missing = aggregate.missingCurrencies.join(", ");
  const label = aggregate.complete
    ? "Calculated · Complete"
    : `Calculated · Incomplete${missing === "" ? "" : ` · Missing ${missing}`}`;
  return (
    <span
      className={styles.navigatorRowEvidence}
      data-market-state={aggregate.complete ? "complete" : "incomplete"}
      title={label}
    >
      {label}
    </span>
  );
}

export function PortfolioOverviewNavigatorRow({
  aggregate,
  isCurrent,
}: Readonly<{
  aggregate?: BaseCurrencyAggregateDto | null;
  isCurrent: boolean;
}>) {
  return (
    <div className={styles.navigatorRowShell} data-navigator-row="portfolio-overview">
      <Link
        className={styles.navigatorRowLink}
        href="/portfolio"
        aria-current={isCurrent ? "page" : undefined}
      >
        <RowView
          identity="Overview"
          headline={aggregateHeadline(aggregate)}
          metadata="Portfolio aggregate"
          change={aggregateChange(aggregate)}
          evidence={<AggregateEvidence aggregate={aggregate} />}
        />
      </Link>
    </div>
  );
}

export function PositionNavigatorRow({
  position,
  isCurrent,
}: Readonly<{
  position: CurrentPositionDto;
  isCurrent: boolean;
}>) {
  const metadata = assetMetadataLabel(position.asset);
  return (
    <div className={styles.navigatorRowShell} data-navigator-row="position">
      <Link
        className={styles.navigatorRowLink}
        href={`/portfolio/${position.asset.id}`}
        aria-current={isCurrent ? "page" : undefined}
      >
        <RowView
          identity={position.asset.displaySymbol}
          headline={
            position.marketValue === null ? (
              <MissingHeadline />
            ) : (
              <MoneyValue value={position.marketValue} currency={position.currency} />
            )
          }
          metadata={metadata}
          change={
            position.unrealizedResult === null ? (
              "Unavailable"
            ) : (
              <ChangeValue
                value={position.unrealizedResult}
                percent={position.unrealizedResultPercent}
                currency={position.currency}
              />
            )
          }
          evidence={<QuoteEvidence cache={position.quote.cache} />}
        />
      </Link>
    </div>
  );
}

export function WatchlistNavigatorRow({
  item,
  isCurrent,
}: Readonly<{
  item: WatchlistItemDto;
  isCurrent: boolean;
}>) {
  const quote = item.quote.data;
  const metadata = assetMetadataLabel(item.asset);
  return (
    <div className={styles.navigatorRowShell} data-navigator-row="watchlist">
      <Link
        className={styles.navigatorRowLink}
        href={`/watchlist/${item.asset.id}`}
        aria-current={isCurrent ? "page" : undefined}
      >
        <RowView
          identity={item.asset.displaySymbol}
          headline={
            quote?.regularMarketPrice === null || quote?.regularMarketPrice === undefined ? (
              <MissingHeadline />
            ) : (
              <MoneyValue
                value={quote.regularMarketPrice}
                currency={item.asset.nativeCurrency}
                kind="price"
                assetType={item.asset.assetType}
              />
            )
          }
          metadata={metadata}
          change={
            quote?.regularMarketChange === null || quote?.regularMarketChange === undefined ? (
              "Unavailable"
            ) : (
              <ChangeValue
                value={quote.regularMarketChange}
                percent={quote.regularMarketChangePercent}
                currency={item.asset.nativeCurrency}
                kind="price"
                assetType={item.asset.assetType}
              />
            )
          }
          evidence={<QuoteEvidence cache={item.quote.cache} />}
        />
      </Link>
    </div>
  );
}
