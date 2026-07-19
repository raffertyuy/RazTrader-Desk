# Market-Data Caching

RazTrader Desk has one application market-data cache: the normalized SQLite cache used by the local
server. It has no service-worker/public-shell cache and does not use Cache Storage for market
fallback, navigation, API/RSC data, portfolio state, backup, AI context, or mutations.

Yahoo and IBKR each execute through their own `MarketDataService` instance. Hybrid capability
routing happens above those services, while the shared SQLite table keeps provider in every key.
This prevents a Yahoo fallback from overwriting or being replayed as IBKR data.

Ordinary browser HTTP caching of versioned framework assets is not an application data source.
All API and private JSON responses are `no-store`, and the UI always obtains provider-neutral
market DTOs through the local server.

## SQLite cache key

Each logical request uses the tuple:

```text
(provider, capability, canonical symbol, request signature, normalizer schema version)
```

- `canonical symbol` is uppercased and bounded to 32 characters; search uses the sentinel
  `SEARCH` and multi-quote uses `BATCH`.
- `request signature` is SHA-256 of recursively key-sorted JSON. Chart range/interval/events,
  search hint/limit, quote symbol set, and news limit therefore affect identity while object
  property order does not.
- The full tuple is joined with a non-user separator and SHA-256 hashed into `cache_key`.
- `normalizer schema version` prevents an older payload shape from masquerading as current.

The database has both a primary key on the digest and a unique index on the tuple fields.
Cache payloads contain normalized JSON only—never Yahoo cookies, crumbs, raw bodies, stacks,
portfolio notes, or arbitrary fetch URLs.

## Stored metadata

`market_cache_entries` retains:

- provider, capability, canonical symbol, request signature, and schema version;
- optional asset ID;
- the last successful normalized payload;
- provider source time, retrieval time, last-success time, and freshness boundary;
- last attempt, first stale time, failure count, next retry time, and safe error code/message;
- the row update time.

A successful write atomically replaces the normalized payload and clears failure/backoff state.
A failed write changes failure metadata only; it does not clear a prior success or its source
timestamps.

## Default fresh intervals

The application cache service currently applies these defaults unless a use case supplies an
explicit validated `ttlMs`:

| Capability      | Default fresh interval |
| --------------- | ---------------------: |
| Search          |               24 hours |
| Selected quote  |             60 seconds |
| FX              |              5 minutes |
| Chart           |             15 minutes |
| News            |             15 minutes |
| Fundamentals    |                6 hours |
| Dividends       |                6 hours |
| Analyst targets |                6 hours |
| Earnings        |                6 hours |

The Watchlist browser refresh interval is at least five minutes; selected/manual detail reads
can use the shorter quote cache. A caller may use a longer context-specific TTL, but it cannot
use a negative or unsafe integer. Freshness policy affects request timing, not whether Yahoo
data is genuinely real-time.

## Read algorithm

1. Build the canonical key and read the SQLite row.
2. Deserialize and validate the capability-specific normalized shape and confirm that its embedded
   provider matches the provider executing this cache path. An unreadable or cross-provider payload
   is deleted and treated as a miss, including on stale replay.
3. If a payload is within `freshUntil` and the caller did not force revalidation, return it as
   `CACHED`.
4. If negative backoff is active, return the prior payload as `STALE` (when allowed) or return
   `UNAVAILABLE` without calling the provider.
5. Join any process-wide in-flight promise for the same `cache_key`.
6. Otherwise call the selected provider. Persist and return a success as `FRESH`.
7. On final failure, persist safe failure/backoff metadata and return the last success as
   `STALE`, or `UNAVAILABLE` when none exists/allow-stale is false.

Manual refresh bypasses `freshUntil`, but it still joins the same singleflight promise and is
subject to provider queueing and active negative backoff policy.

In hybrid mode, `RoutedMarketDataService` invokes an eligible IBKR service first and may then invoke
the independent Yahoo service. Fallback metadata records the attempted provider and safe reason,
but the returned payload and cache row retain Yahoo as their actual provider.

## Singleflight, retry, and backoff

The process keeps one `Map<cacheKey, Promise>` for active refreshes. Concurrent equivalent
requests share that promise. The entry is removed in `finally`, including rejection, so a failed
promise cannot poison later requests.

For each logical refresh:

- there are at most two total provider attempts;
- only timeout, network, rate-limit, and upstream-unavailable failures retry;
- an upstream `Retry-After` value is honored, with bounded jitter used otherwise;
- invalid request, unsupported/not-found/no-data, cancellation, and validation drift do not
  retry; and
- each attempt receives a fresh abort signal with an eight-second timeout.

After the logical refresh fails, the cache's negative retry delay advances with the existing
failure count:

```text
1 minute -> 2 minutes -> 5 minutes -> 15 minutes (capped)
```

This backoff protects each provider and prevents a broken upstream from causing a request storm
while still retaining the last valid local observation. The shared IBKR request governor adds a
10-starts-per-second FIFO limit, while historical reads are capped at five active calls and
bootstrap is singleflight.

## Browser polling and visibility

The Watchlist uses SWR with a minimum 300-second interval. It returns `0` while the document is
hidden, does not replay missed intervals, and performs one local revalidation when visibility
returns. Manual refresh supplies only the visible asset IDs.

Client polling is not the upstream authority. Every browser request still goes through the
server cache, singleflight, provider queue, and backoff rules.

## Provider-degraded behavior

`RAZ_MARKET_DATA_MODE=offline` uses an adapter that makes no upstream calls. A successful
SQLite payload can be returned as stale according to the same service path. A miss is
unavailable. User-entered assets, ledger, notes, targets, and preferences remain independent of
the market cache.

Hybrid mode also remains available when IBKR is unreachable, logged out, unsupported, or not
entitled. Eligible requests use the separate Yahoo cache path with explicit fallback metadata.
Strict `ibkr` mode does not silently cross into Yahoo.

When Yahoo/the internet is down but the local Next server is reachable, SQLite-backed user data
and eligible persisted market fallback remain available. Every visible retained value must keep
its provider/source, source observation, retrieval or last-success time, applicable session, and
stale/provider-error freshness. A cache miss stays **Unavailable**, and missing FX leaves the
aggregate **Incomplete**; neither becomes numeric zero.

This is the supported provider-degradation path. If the browser cannot reach the local server,
the browser shows an ordinary connection failure. There is no application offline shell, cached
private replica, background sync, or queued write.

## Pruning and schema changes

`MarketCacheRepository.prune(beforeMs)` deletes cache rows whose `updated_at_ms` predates an
explicit cutoff. Pruning is an explicit maintenance operation; it is not a user-data retention
policy and does not delete assets, watchlist membership, ledger events, theses, targets, or
preferences. The current runtime does not promise a background pruning schedule.

Increment the normalizer schema version when a persisted capability shape changes
incompatibly. Old-key entries then become misses and can be pruned later. Never rewrite an old
payload into a new version without validating it through the new schema.

Portable backup excludes the market cache. Restore clears cache and idempotency state so stale
asset IDs and operational replays cannot survive whole-dataset replacement.

## Browser cache prohibition and legacy retirement

The final app exposes no worker, manifest, offline document, install/update flow, background
sync, cached navigation, or browser market-data fallback. CSP sets `worker-src 'none'` and
`manifest-src 'none'`.

For one migration release, startup may enumerate service-worker registration metadata and Cache
Storage key names solely to retire the prior PWA. It unregisters a registration only when the
scope is the exact same-origin root, at least one worker slot is present, and every present
installing/waiting/active worker script is the exact same-origin `/sw.js`. It deletes only cache
names beginning `raz-public-`. Mixed, non-root, query-bearing, cross-origin, or unrelated workers
and all non-prefixed caches are preserved. Cleanup never inspects cache entries, SQLite,
IndexedDB, cookies, local storage, preferences, portfolio data, exports, backups, or files.

See [desktop workspace](desktop-workspace.md) for availability behavior and [security](security.md)
for the exact cleanup allow/deny and guarded-reload contract.
