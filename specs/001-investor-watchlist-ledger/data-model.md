# Data Model: Investor Trading Watchlist and Portfolio Ledger

**Feature**: `001-investor-watchlist-ledger`  
**Storage adapter**: SQLite through Drizzle ORM and `better-sqlite3`  
**Authority**: Ledger events and user records are authoritative; positions and portfolio totals
are deterministic read projections.

## Shared representation rules

### IDs

All exported domain records use lowercase canonical UUID strings. IDs are generated in the
application before insert and never expose SQLite row IDs. A restore preserves IDs after global
uniqueness and relationship validation.

### Timestamps

SQLite stores UTC epoch milliseconds in `INTEGER` columns. Routes, backups, and CLI contracts
serialize canonical RFC 3339 UTC instants. Date-only input is converted from the saved/browser
IANA timezone at local midnight before storage. The original timezone/provenance is retained
where interpretation matters.

### Exact decimals

Authoritative numeric inputs use validated canonical decimal `TEXT`:

- grammar: unsigned plain notation `(?:0|[1-9][0-9]*)(?:\.[0-9]+)?`;
- at most 38 significant and 18 fractional digits;
- no sign, exponent, thousands separator, whitespace, `NaN`, or infinity;
- `quantity` is positive for buy/sell and non-negative for snapshots;
- prices, average costs, fees, and FX rates are non-negative;
- arithmetic uses a project-local Decimal constructor with precision 50 and half-even rounding;
- calculations never pass through JavaScript `number` except chart-library display conversion
  after a safe finite/range check;
- display rounding does not write back to storage.

Source CSV decimal text may be retained in import evidence for lexical-precision assertions;
the arithmetic value is normalized for domain use.

### Enumerations

| Enum               | Values                                                                                               |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| `AssetType`        | `US_STOCK`, `US_ETF`, `SG_STOCK`, `SG_ETF`, `FOREX`, `UNKNOWN`                                       |
| `MetadataSource`   | `USER`, `INFERRED`, `PROVIDER`                                                                       |
| `EnrichmentStatus` | `PENDING`, `RESOLVED`, `FAILED`                                                                      |
| `LedgerEventType`  | `BUY`, `SELL`, `POSITION_SNAPSHOT`                                                                   |
| `LedgerSource`     | `MANUAL`, `CSV_IMPORT`, `BACKUP_RESTORE`                                                             |
| `ImportMode`       | `ADD_NEW_ONLY`, `RESET_MATCHING`                                                                     |
| `ImportStatus`     | `SUCCEEDED`, `FAILED`                                                                                |
| `ThemePreference`  | `LIGHT`, `DARK`, `SYSTEM`                                                                            |
| `TargetStatus`     | `ACTIVE`, `MET`, `CANCELLED`                                                                         |
| `MarketDataKind`   | `SEARCH`, `QUOTE`, `CHART`, `FUNDAMENTALS`, `DIVIDENDS`, `ANALYST_TARGETS`, `EARNINGS`, `NEWS`, `FX` |
| `IdempotencyState` | `PENDING`, `COMPLETED`                                                                               |
| `MarketProvider`   | `YAHOO`, `FIXTURE` (fixture is rejected outside explicit test mode)                                  |

## Entity relationship overview

```text
Asset 1 ── 0..1 WatchlistMembership
Asset 1 ── 0..* LedgerEvent ── 0..1 ImportBatch
Asset 1 ── 0..1 PositionThesis
Asset 1 ── 0..* PersonalTarget
Asset 1 ── 0..* MarketCacheEntry

UserPreferences (singleton)
ImportBatch 1 ── 0..* LedgerEvent
```

No `positions` table exists. A position is projected from an asset's ordered ledger events.
No portfolio aggregate is stored as authoritative state.

## Persisted entities

### `assets`

Canonical supported instrument identity.

| Column                  | SQLite type | Null | Rules                                                   |
| ----------------------- | ----------- | ---- | ------------------------------------------------------- |
| `id`                    | TEXT        | No   | UUID primary key                                        |
| `display_symbol`        | TEXT        | No   | 1–32 characters; friendly/user-selected form            |
| `provider_symbol`       | TEXT        | No   | 1–32 validated canonical characters; case-normalized    |
| `name`                  | TEXT        | Yes  | Bounded to 256; provider/user text rendered as text     |
| `asset_type`            | TEXT        | No   | `AssetType` check                                       |
| `exchange_code`         | TEXT        | Yes  | Bounded to 32                                           |
| `exchange_name`         | TEXT        | Yes  | Bounded to 128                                          |
| `exchange_timezone`     | TEXT        | Yes  | IANA name, bounded to 64                                |
| `native_currency`       | TEXT        | No   | Uppercase three-letter code                             |
| `provider`              | TEXT        | No   | `YAHOO` for normal data; fixture only in isolated tests |
| `provider_id`           | TEXT        | Yes  | Bounded to 128; never used as an arbitrary URL          |
| `metadata_source`       | TEXT        | No   | `MetadataSource`                                        |
| `enrichment_status`     | TEXT        | No   | `EnrichmentStatus`                                      |
| `enrichment_error_code` | TEXT        | Yes  | Stable safe code only; no raw response                  |
| `created_at_ms`         | INTEGER     | No   | UTC epoch milliseconds                                  |
| `updated_at_ms`         | INTEGER     | No   | UTC epoch milliseconds, `>= created_at_ms`              |

Constraints and indexes:

- unique `(provider, provider_symbol)` is the deduplication identity;
- index `display_symbol` for local lookup;
- index `(enrichment_status, updated_at_ms)` for deferred enrichment;
- forex provider symbols end in `=X`; Singapore symbols selected through the hint use `.SI`
  unless Yahoo confirms another intended result.

Lifecycle:

```text
locally inferred -> PENDING -> RESOLVED
                         \-> FAILED -> PENDING on an explicit later retry
```

Provider enrichment may fill or refine nullable identity/type fields but must never silently
change the canonical provider symbol to a different instrument. That requires a user-visible
resolution operation.

### `watchlist_memberships`

Idempotent ordered membership independent of portfolio history.

| Column          | SQLite type | Null | Rules                     |
| --------------- | ----------- | ---- | ------------------------- |
| `id`            | TEXT        | No   | UUID primary key          |
| `asset_id`      | TEXT        | No   | FK to `assets.id`; unique |
| `sort_order`    | INTEGER     | No   | Non-negative              |
| `created_at_ms` | INTEGER     | No   | UTC epoch milliseconds    |

Constraints and indexes:

- unique `asset_id` prevents duplicates across aliases/import/manual creation;
- unique `sort_order` after every reorder transaction;
- reorder rewrites a contiguous `0..n-1` sequence atomically;
- removing membership never removes the asset, events, thesis, targets, or cache.

### `ledger_events`

Single source of truth for inventory and realized results.

| Column            | SQLite type | Null | Rules                                              |
| ----------------- | ----------- | ---- | -------------------------------------------------- |
| `id`              | TEXT        | No   | UUID primary key                                   |
| `asset_id`        | TEXT        | No   | FK to `assets.id`, delete restricted               |
| `event_type`      | TEXT        | No   | `BUY`, `SELL`, or `POSITION_SNAPSHOT`              |
| `event_order`     | INTEGER     | No   | Stable positive insertion key unique per asset     |
| `effective_at_ms` | INTEGER     | No   | User/import effective UTC instant                  |
| `quantity_text`   | TEXT        | No   | Buy/sell `> 0`; snapshot `>= 0`                    |
| `unit_price_text` | TEXT        | No   | Trade unit price or snapshot average cost, `>= 0`  |
| `currency`        | TEXT        | No   | Must equal asset native transaction currency       |
| `fees_text`       | TEXT        | No   | `>= 0`; snapshot requires exactly zero             |
| `notes_markdown`  | TEXT        | Yes  | Max 8 KiB; user-authored source, raw HTML disabled |
| `source`          | TEXT        | No   | `LedgerSource`                                     |
| `import_batch_id` | TEXT        | Yes  | FK to `import_batches.id`, delete restricted       |
| `created_at_ms`   | INTEGER     | No   | Stable audit time                                  |
| `updated_at_ms`   | INTEGER     | No   | Audit time, `>= created_at_ms`                     |

Constraints and indexes:

- unique `(asset_id, event_order)`; the next value is allocated as `max + 1` inside the same
  `BEGIN IMMEDIATE` mutation transaction, so edits never change the secondary key;
- index `(asset_id, effective_at_ms, event_order)` is the projection order;
- index `import_batch_id` supports provenance summaries;
- CSV import uses only `POSITION_SNAPSHOT` plus `CSV_IMPORT`;
- `POSITION_SNAPSHOT` fees are `0`, and a zero quantity requires unit price `0` or a clearly
  documented retained average that the projector ignores; implementation uses `0` for clarity;
- `BUY`/`SELL` quantity must be positive; short inventory is never permitted;
- edits/deletes retain the stable record ID for edit and remove the record only after a trial
  projection proves the remaining sequence valid.

The application validates decimal grammar/domain rules before SQL. Migration CHECK constraints
also enforce enum membership, lengths, non-empty decimal text, timestamp ordering, and snapshot
fee invariants where SQLite can express them without duplicating Decimal arithmetic.

### `position_theses`

At most one structured user-authored plan per asset.

| Column                       | SQLite type | Null | Rules               |
| ---------------------------- | ----------- | ---- | ------------------- |
| `id`                         | TEXT        | No   | UUID primary key    |
| `asset_id`                   | TEXT        | No   | FK to asset; unique |
| `entry_rationale_md`         | TEXT        | Yes  | Max 8 KiB           |
| `fundamental_thesis_md`      | TEXT        | Yes  | Max 8 KiB           |
| `technical_setup_md`         | TEXT        | Yes  | Max 8 KiB           |
| `risks_md`                   | TEXT        | Yes  | Max 8 KiB           |
| `intended_holding_period`    | TEXT        | Yes  | Max 256             |
| `exit_conditions_md`         | TEXT        | Yes  | Max 8 KiB           |
| `invalidation_conditions_md` | TEXT        | Yes  | Max 8 KiB           |
| `review_at_ms`               | INTEGER     | Yes  | UTC instant         |
| `created_at_ms`              | INTEGER     | No   | UTC instant         |
| `updated_at_ms`              | INTEGER     | No   | UTC instant         |

Imported notes may initialize `entry_rationale_md` only when no thesis exists. Import never
overwrites an existing thesis silently. All fields remain classified `USER_ENTERED` in the UI
and AI context.

### `personal_targets`

Structured user targets, distinct from transient provider analyst targets.

| Column           | SQLite type | Null | Rules                        |
| ---------------- | ----------- | ---- | ---------------------------- |
| `id`             | TEXT        | No   | UUID primary key             |
| `asset_id`       | TEXT        | No   | FK to asset                  |
| `price_text`     | TEXT        | No   | Exact decimal `>= 0`         |
| `currency`       | TEXT        | No   | Valid uppercase code         |
| `target_at_ms`   | INTEGER     | Yes  | UTC date/time                |
| `horizon`        | TEXT        | Yes  | Max 256                      |
| `status`         | TEXT        | No   | `ACTIVE`, `MET`, `CANCELLED` |
| `notes_markdown` | TEXT        | Yes  | Max 8 KiB                    |
| `created_at_ms`  | INTEGER     | No   | UTC instant                  |
| `updated_at_ms`  | INTEGER     | No   | UTC instant                  |

Portable API, backup, and AI-context contracts expose `price_text` as the decimal-string field
`value`; repository mappers perform this explicit name conversion without numeric coercion.

Indexes: `(asset_id, status, target_at_ms)` and `(asset_id, created_at_ms)`.

Target lifecycle is explicit:

```text
ACTIVE -> MET
ACTIVE -> CANCELLED
MET/CANCELLED -> ACTIVE only by an intentional edit recorded in updated_at_ms
```

### `user_preferences`

Singleton row with primary key `1`.

| Column                      | SQLite type | Null | Default/rules                                  |
| --------------------------- | ----------- | ---- | ---------------------------------------------- |
| `id`                        | INTEGER     | No   | Primary key and CHECK `id = 1`                 |
| `base_currency`             | TEXT        | No   | `SGD`                                          |
| `theme`                     | TEXT        | No   | `SYSTEM`                                       |
| `timezone`                  | TEXT        | No   | Valid IANA timezone detected/selected at setup |
| `selected_refresh_seconds`  | INTEGER     | No   | Default/minimum 60, maximum 3,600              |
| `watchlist_refresh_seconds` | INTEGER     | No   | Default/minimum 300, maximum 21,600            |
| `updated_at_ms`             | INTEGER     | No   | UTC instant                                    |

The initial migration or repository creates the singleton idempotently. Theme may be mirrored to
browser storage solely to avoid flash; the database remains the durable preference.

### `import_batches`

Safe provenance and completion summary; uploaded CSV bytes are never stored.

| Column                              | SQLite type | Null | Rules                                              |
| ----------------------------------- | ----------- | ---- | -------------------------------------------------- |
| `id`                                | TEXT        | No   | UUID primary key                                   |
| `original_filename`                 | TEXT        | Yes  | Basename only, max 255; no local path              |
| `content_sha256`                    | TEXT        | No   | Lowercase SHA-256 hex                              |
| `mode`                              | TEXT        | No   | `ADD_NEW_ONLY` or `RESET_MATCHING`                 |
| `status`                            | TEXT        | No   | `SUCCEEDED` or `FAILED`                            |
| `timezone`                          | TEXT        | No   | IANA timezone used for date-only rows              |
| `started_at_ms`                     | INTEGER     | No   | Confirmation processing start                      |
| `completed_at_ms`                   | INTEGER     | No   | Commit/failure completion, `>= started_at_ms`      |
| `shared_blank_date_effective_at_ms` | INTEGER     | Yes  | One instant used by every blank-date accepted row  |
| `total_rows`                        | INTEGER     | No   | 0–1,000                                            |
| `accepted_rows`                     | INTEGER     | No   | 0–1,000                                            |
| `skipped_rows`                      | INTEGER     | No   | 0–1,000                                            |
| `reset_rows`                        | INTEGER     | No   | 0–1,000                                            |
| `error_rows`                        | INTEGER     | No   | 0–1,000                                            |
| `snapshot_count`                    | INTEGER     | No   | Accepted snapshots; 0–1,000                        |
| `buy_count`                         | INTEGER     | No   | Always 0 for this import contract                  |
| `sell_count`                        | INTEGER     | No   | Always 0 for this import contract                  |
| `watchlist_membership_count`        | INTEGER     | No   | Unique memberships inserted/present                |
| `warning_count`                     | INTEGER     | No   | 0–1,000                                            |
| `native_cost_basis_json`            | TEXT        | Yes  | Strict currency→decimal summary; never mixed total |
| `safe_error_summary_json`           | TEXT        | Yes  | Bounded stable row/field codes, no notes/raw CSV   |
| `created_at_ms`                     | INTEGER     | No   | UTC instant                                        |

Indexes: `(content_sha256, mode, completed_at_ms)` and `(status, completed_at_ms)`.

Successful import batch, assets, memberships, snapshots, and optional empty-thesis initialization
commit together. If confirmation fails, that transaction fully rolls back; a separate best-effort
transaction may record a `FAILED` batch containing only safe validation counts/codes. Failure to
record failure metadata never changes the rollback result.

Preview objects are deliberately not persisted. The browser resubmits the bounded CSV with its
preview token/digest; the server revalidates and recomputes decisions. Expired in-memory preview
metadata is discarded after 15 minutes.

### `market_cache_entries`

Schema-versioned normalized provider cache. It is rebuildable and excluded from portable backup.

| Column               | SQLite type | Null | Rules                                           |
| -------------------- | ----------- | ---- | ----------------------------------------------- |
| `cache_key`          | TEXT        | No   | Primary key: SHA-256 of canonical key tuple     |
| `provider`           | TEXT        | No   | `YAHOO` or fixture only in test DB              |
| `data_kind`          | TEXT        | No   | `MarketDataKind`                                |
| `provider_symbol`    | TEXT        | No   | Canonical symbol or search sentinel             |
| `request_signature`  | TEXT        | No   | Canonical bounded request hash                  |
| `schema_version`     | INTEGER     | No   | Positive normalizer schema version              |
| `asset_id`           | TEXT        | Yes  | FK to asset; null for search caches             |
| `payload_json`       | TEXT        | Yes  | Strict normalized DTO; never raw Yahoo response |
| `source_at_ms`       | INTEGER     | Yes  | Provider source time                            |
| `fetched_at_ms`      | INTEGER     | Yes  | Last completed attempt payload retrieval        |
| `last_success_at_ms` | INTEGER     | Yes  | Last successful normalized result               |
| `fresh_until_ms`     | INTEGER     | Yes  | Freshness boundary                              |
| `last_attempt_at_ms` | INTEGER     | Yes  | Last upstream attempt                           |
| `stale_since_ms`     | INTEGER     | Yes  | First stale instant                             |
| `failure_count`      | INTEGER     | No   | Default 0; non-negative                         |
| `next_retry_at_ms`   | INTEGER     | Yes  | Negative-backoff boundary                       |
| `last_error_code`    | TEXT        | Yes  | Stable provider error code                      |
| `last_error_message` | TEXT        | Yes  | Bounded safe message, max 512                   |
| `updated_at_ms`      | INTEGER     | No   | UTC instant                                     |

Constraints and indexes:

- unique `(provider, data_kind, provider_symbol, request_signature, schema_version)`;
- index `(data_kind, fresh_until_ms)` for revalidation;
- index `(asset_id, data_kind)` for asset detail;
- index `next_retry_at_ms` for backoff;
- a failed attempt updates only failure metadata and never clears the last successful payload/
  timestamps;
- every payload is parsed by the versioned runtime schema on read. Invalid/old payload becomes a
  cache miss while preserving a safe diagnostic code;
- raw cookies, crumbs, response bodies, URLs outside normalized news, user notes, and stacks are
  forbidden.

News is stored as a normalized bounded array inside a `NEWS` cache entry and deduplicated before
write. Separate news tables are unnecessary because cached news is provider-derived, expirable,
and not portable user state.

### `idempotency_records`

Bounded operational replay state for mutation routes that accept `Idempotency-Key`. It is local
infrastructure state, excluded from portable backup and AI context, and pruned after 24 hours.

| Column          | SQLite type | Null | Rules                                                         |
| --------------- | ----------- | ---- | ------------------------------------------------------------- |
| `scope`         | TEXT        | No   | Stable operation name, max 100                                |
| `key_hash`      | TEXT        | No   | SHA-256 of the opaque caller key; raw keys are not stored     |
| `request_hash`  | TEXT        | No   | SHA-256 of canonical validated input                          |
| `state`         | TEXT        | No   | `PENDING` or `COMPLETED`                                      |
| `status_code`   | INTEGER     | Yes  | Present only when completed, 200–299                          |
| `response_json` | TEXT        | Yes  | Strict response DTO, max 256 KiB, present only when completed |
| `created_at_ms` | INTEGER     | No   | UTC instant                                                   |
| `expires_at_ms` | INTEGER     | No   | UTC instant, at most 24 hours after creation                  |

Primary key is `(scope, key_hash)`; index `expires_at_ms` supports bounded pruning. Reusing the
same key and request hash replays the completed status/body without a second domain mutation.
Reusing it with a different hash returns conflict. A non-expired `PENDING` record returns a safe
in-progress conflict; failed domain transactions remove/roll back their pending record. The
completed record and domain mutation are written in the same `BEGIN IMMEDIATE` transaction so a
process restart cannot expose a committed mutation without replay state.

## Derived models

### `PositionProjection`

Calculated for one asset from all ledger events ordered by:

```text
(effective_at_ms ASC, event_order ASC)
```

Fields:

- `assetId`
- `quantity`
- `totalCostBasis`
- `averageCost` (`0` only when quantity is zero)
- `realizedProfitLoss`
- `lastEffectiveAt`
- `lastSnapshotEventId` (nullable)
- ordered per-event calculation/audit entries

Projection algorithm:

1. Start quantity, basis, and realized result at zero.
2. `POSITION_SNAPSHOT`: replace quantity and basis with `quantity × averageCost`; do not alter
   accumulated realized result and do not create proceeds/cash flow.
3. `BUY`: add quantity and `quantity × unitPrice + fees` to basis.
4. `SELL`: reject if quantity exceeds inventory; calculate average `basis / quantity`, sold basis
   `sellQuantity × average`, net proceeds `sellQuantity × unitPrice - fees`, add net proceeds
   minus sold basis to realized result, and remove sold quantity/basis. Remaining average is
   unchanged (subject only to exact division representation).
5. When remaining quantity becomes zero, normalize remaining basis to zero to avoid division
   residue; realized result remains.

Every create/update/delete/backdate builds a trial full projection before write. If any event
would oversell or violate currency/numeric rules, no mutation is committed.

### `PortfolioPositionView`

Joins a positive-quantity `PositionProjection` to `Asset`, optional cached quote, optional thesis,
targets, and freshness metadata. It derives native market value and unrealized result only when a
valid quote exists. Missing values remain null with a reason; they never become zero.

### `PortfolioSummaryView`

Groups native market value, basis, realized, unrealized, and daily change by currency. Base
totals use a direct FX cache entry when present or the disclosed inverse; each component carries
rate/source/time/freshness. If a required conversion is absent, base totals are marked incomplete
and native subtotals remain authoritative. No historical FX accounting is inferred.

### `DividendStatistics`

Derived from normalized cached dividend events: individual events, calendar-year totals, count
of years with any event, and consecutive annual payment years. Calculated labels are explicit;
no dividend-growth claim is derived.

## Transaction boundaries

All state-changing use cases use `BEGIN IMMEDIATE` to reserve the single writer early.

- **Ledger mutation**: load → trial project → insert/update/delete → re-read/project invariant
  check → ensure watchlist membership → commit.
- **Watchlist reorder**: validate exact current asset set/version → update temporary negative
  orders if needed → write contiguous final orders → commit.
- **Import confirmation**: revalidate/recompute outside; begin → verify current decisions → insert
  batch/assets/memberships/snapshots/theses → project accepted assets → commit.
- **Backup export**: one read transaction returns a consistent user-domain snapshot.
- **Restore**: validate completely outside; create online safety backup; begin → delete in reverse
  FK order → insert in FK order → project all assets → run `PRAGMA foreign_key_check` and counts →
  commit.
- **Preference/thesis/target**: one bounded mutation transaction with optimistic `updatedAt`
  conflict detection.
- **Idempotent mutation**: claim hashed `(scope, key)` → compare request hash → execute domain
  mutation → persist bounded completed response in the same transaction; replay without mutation.

No transaction awaits Yahoo, filesystem reads, network calls, UI callbacks, or long parsing.

## Delete and retention rules

- Watchlist membership is freely removable and does not cascade to user history.
- Assets with ledger events, theses, targets, or import provenance are not deleted by normal UI;
  unsupported/provider-missing assets remain usable for history.
- Ledger event delete is explicit, confirmed, and accepted only after trial projection.
- Import batches are retained with linked snapshots for audit. A future privacy purge must define
  provenance implications before adding deletion.
- Market cache may be pruned independently by age/schema/capability without changing user data.
- Full backup restore is the only current whole-dataset replacement operation and requires
  confirmation plus a safety copy.

## Backup v1 mapping and restore order

Portable backup includes:

1. assets;
2. watchlist memberships;
3. import batches;
4. ledger events;
5. theses;
6. personal targets;
7. singleton preferences.

It excludes market cache, idempotency records, preview memory, provider failures, local paths,
environment values, database metadata, and safety backups. `contracts/backup-v1.schema.json`
describes the transport shape; Zod/domain validation additionally enforces unique
IDs/canonical assets, foreign keys, decimal limits, per-asset currency, event-order uniqueness,
valid full ledger projections, one membership/thesis per asset, and count consistency.

Restore delete order is targets → theses → ledger events → watchlist → import batches → assets →
preferences. Insert order is assets → import batches → watchlist → ledger events → theses →
targets → preferences. Cache and idempotency records are cleared after successful replacement so
stale asset IDs or replay results cannot survive.

## Migration rules

- Migration SQL and Drizzle snapshots are reviewed and committed; local startup only applies
  pending committed migrations.
- `drizzle-kit push` is prohibited for normal schema evolution.
- Every migration is tested from an empty database and the previous-version fixture.
- Changes are additive when possible. A table rebuild/destructive migration requires an online
  safety backup, documented recovery, copy/validation counts, foreign-key check, and application
  compatibility test.
- SQLite `user_version`/Drizzle migration metadata is infrastructure state and never appears in
  portable backup.
- Connection initialization always verifies foreign keys, WAL, synchronous FULL, and the busy
  timeout; tests assert these pragmas.

## Required invariant evidence

- Exact snapshot/buy/sell/reset accounting regression with 110.00 realized and 100.00 final
  unrealized result.
- Same-time stable order, backdated mutation recomputation, fee handling, oversell rejection, and
  display rounding without stored-value change.
- Exact 14-row import: 14 snapshots/positions/memberships, zero buys/sells/import realized result,
  shared confirmation timestamp, exact notes/decimals, 137,413.15 USD and 543.20 SGD.
- Safe re-import adds nothing; reset re-import preserves history; invalid input/write failure
  leaves no partial user-domain effects.
- Restore rejects unknown/duplicate IDs, broken relationships, invalid decimals, impossible
  ledgers, oversized input, and future schema versions before replacement.
- Cache failure and schema drift never replace the last valid payload or user data.
