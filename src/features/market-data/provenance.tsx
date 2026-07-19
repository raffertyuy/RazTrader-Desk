import { StatusBadge } from "@/components/ui/status-badge";
import type { CacheMetadataDto } from "@/lib/client/contracts/market-data";

import { useMarketDataPresentation } from "./presentation-context";
import styles from "./provenance.module.css";

export interface ProvenanceView {
  readonly sourceLabel: string;
  readonly sourceObservedAt?: string | null;
  readonly retrievedAt?: string | null;
  readonly lastSuccessAt?: string | null;
  readonly session?: string | null;
  readonly freshness: string;
  readonly sourceClass: string;
  readonly fallbackReason?: string | null;
}

const sourceClassLabels: Readonly<Record<string, string>> = {
  fixture: "Fixture",
  liveProvider: "Live provider",
  persistedLocalCache: "Persisted local cache",
  providerCache: "Provider cache",
  offlineSnapshot: "Offline snapshot",
};

function sentenceCase(value: string): string {
  const expanded = value.replace(/([a-z0-9])([A-Z])/gu, "$1 $2").replace(/[_-]+/gu, " ");
  return expanded.charAt(0).toUpperCase() + expanded.slice(1).toLowerCase();
}

function fallbackReason(reasonCode: string): string {
  switch (reasonCode) {
    case "IBKR_LOGIN_REQUIRED":
      return "IBKR login required";
    case "IBKR_ENTITLEMENT_REQUIRED":
      return "IBKR entitlement unavailable";
    case "IBKR_CONTRACT_AMBIGUOUS":
      return "IBKR contract was ambiguous";
    case "IBKR_PRIVACY_REVIEW_REQUIRED":
      return "IBKR market data disabled pending privacy review";
    case "IBKR_DATA_UNAVAILABLE":
      return "IBKR data unavailable";
    case "IBKR_RATE_LIMITED":
      return "IBKR rate limited";
    case "IBKR_MAINTENANCE":
      return "IBKR gateway unavailable or resetting";
    case "IBKR_GATEWAY_UNREACHABLE":
      return "IBKR gateway unreachable";
    case "IBKR_REQUEST_CANCELLED":
      return "IBKR request cancelled";
    default:
      return "IBKR request failed";
  }
}

function sourceClass(cache: CacheMetadataDto): ProvenanceView["sourceClass"] {
  if (cache.provider === "FIXTURE") return "fixture";
  if (cache.state === "CACHED" || cache.state === "STALE") return "persistedLocalCache";
  return "liveProvider";
}

export function provenanceFromCache(
  cache: CacheMetadataDto,
  sourceObservedAt: string | null = cache.sourceTimestamp,
): ProvenanceView {
  return {
    sourceLabel: cache.sourceLabel,
    sourceObservedAt,
    retrievedAt: cache.retrievedAt,
    lastSuccessAt: cache.lastSuccessfulAt,
    session: cache.session,
    freshness: cache.state,
    sourceClass: sourceClass(cache),
    fallbackReason:
      cache.fallback === null || cache.fallback === undefined
        ? null
        : fallbackReason(cache.fallback.reasonCode),
  };
}

function formattedTimestamp(value: string, timezone: string, compact = false): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: compact ? undefined : "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: compact ? false : undefined,
      second: compact ? undefined : "2-digit",
      timeZoneName: compact ? undefined : "short",
    }).format(parsed);
  } catch {
    return value;
  }
}

export function MarketDataTimestamp({
  label,
  value,
  compact = false,
  showTimezone = true,
}: Readonly<{
  label: string;
  value: string | null | undefined;
  compact?: boolean;
  showTimezone?: boolean;
}>) {
  const { timezone } = useMarketDataPresentation();
  if (value === null || value === undefined) {
    return <span aria-label="Unavailable">Unavailable</span>;
  }

  const localizedValue = formattedTimestamp(value, timezone, compact);

  return (
    <>
      <span className={styles.absoluteTimestamp}>{value}</span>
      <time
        dateTime={value}
        aria-label={`${label}: ${value}`}
        title={`${localizedValue} ${timezone} (${value})`}
      >
        {localizedValue}
      </time>
      {showTimezone ? <span className={styles.timezone}>{timezone}</span> : null}
    </>
  );
}

function ProvenanceTime({
  label,
  value,
  displayLabel = label,
  compactTimestamp = false,
  showTimezone = true,
}: Readonly<{
  label: string;
  value: string | null | undefined;
  displayLabel?: string;
  compactTimestamp?: boolean;
  showTimezone?: boolean;
}>) {
  return (
    <span className={styles.item}>
      <span>{displayLabel}</span>
      <MarketDataTimestamp
        label={label}
        value={value}
        compact={compactTimestamp}
        showTimezone={showTimezone}
      />
    </span>
  );
}

function freshnessTone(state: CacheMetadataDto["state"]) {
  if (state === "FRESH" || state === "LIVEISH") return "positive" as const;
  if (state === "UNAVAILABLE") return "negative" as const;
  if (state === "NOT_APPLICABLE") return "neutral" as const;
  return "warning" as const;
}

function lastSuccessInDetails(state: string): boolean {
  const normalized = state.toUpperCase();
  return normalized === "FRESH" || normalized === "LIVEISH";
}

export function CompactMarketDataProvenance({
  cache,
  sourceObservedAt = cache.sourceTimestamp,
  showSession = true,
  className,
}: Readonly<{
  cache: CacheMetadataDto;
  sourceObservedAt?: string | null;
  showSession?: boolean;
  className?: string;
}>) {
  const details = lastSuccessInDetails(cache.state);
  return (
    <div
      className={[styles.compact, className].filter(Boolean).join(" ")}
      aria-label="Market data provenance"
    >
      <span className={styles.compactPrimary}>
        <span className={styles.absoluteTimestamp}>{cache.state}</span>
        <StatusBadge tone={freshnessTone(cache.state)} size="compact">
          {sentenceCase(cache.state)}
        </StatusBadge>
        {cache.lastError === null ? null : (
          <span
            className={styles.issue}
            aria-label={`Provider issue: ${cache.lastError.message}`}
            title={cache.lastError.message}
          >
            Provider issue
          </span>
        )}
        <span>{`Source ${cache.sourceLabel}`}</span>
        {cache.fallback === null || cache.fallback === undefined ? null : (
          <span>{`Yahoo fallback: ${fallbackReason(cache.fallback.reasonCode)}`}</span>
        )}
        {showSession ? <span>{`Session ${cache.session}`}</span> : null}
      </span>
      <ProvenanceTime
        label="Source observation"
        displayLabel={details ? "Observed" : "Obs."}
        value={sourceObservedAt}
        compactTimestamp
      />
      {details ? (
        <details className={styles.compactDetails}>
          <summary>Provenance details</summary>
          <div>
            <ProvenanceTime label="Retrieved" value={cache.retrievedAt} compactTimestamp />
            <ProvenanceTime label="Last success" value={cache.lastSuccessfulAt} compactTimestamp />
          </div>
        </details>
      ) : (
        <ProvenanceTime
          label="Last success"
          displayLabel="Last"
          value={cache.lastSuccessfulAt}
          compactTimestamp
          showTimezone={false}
        />
      )}
    </div>
  );
}

export function MarketDataProvenance({ provenance }: Readonly<{ provenance: ProvenanceView }>) {
  const renderedSourceClass =
    sourceClassLabels[provenance.sourceClass] ?? sentenceCase(provenance.sourceClass);
  const freshness = sentenceCase(provenance.freshness);
  const details = lastSuccessInDetails(provenance.freshness);

  return (
    <aside className={styles.provenance} aria-label="Market data provenance">
      <span className={styles.item}>
        <span>Source</span>
        <strong>{provenance.sourceLabel}</strong>
      </span>
      <span className={styles.item}>
        <span>Source class</span>
        <strong>{renderedSourceClass}</strong>
      </span>
      <span className={styles.item}>
        <span>Freshness</span>
        <strong>{freshness}</strong>
      </span>
      {provenance.fallbackReason === null || provenance.fallbackReason === undefined ? null : (
        <span className={styles.item}>
          <span>Yahoo fallback</span>
          <strong>{provenance.fallbackReason}</strong>
        </span>
      )}
      {provenance.session === null || provenance.session === undefined ? null : (
        <span className={styles.item}>
          <span>Session</span>
          <strong>{provenance.session}</strong>
        </span>
      )}
      <ProvenanceTime label="Source observation" value={provenance.sourceObservedAt} />
      {details ? (
        <details className={styles.details}>
          <summary>Provenance details</summary>
          <div>
            <ProvenanceTime label="Retrieved" value={provenance.retrievedAt} />
            <ProvenanceTime label="Last success" value={provenance.lastSuccessAt} />
          </div>
        </details>
      ) : (
        <>
          <ProvenanceTime label="Retrieved" value={provenance.retrievedAt} />
          <ProvenanceTime label="Last success" value={provenance.lastSuccessAt} />
        </>
      )}
    </aside>
  );
}
