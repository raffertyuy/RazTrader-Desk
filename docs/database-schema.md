# Database Schema and Recovery

## Storage model

The local adapter uses `better-sqlite3` through Drizzle ORM. Reviewed SQL migrations live in
`drizzle/`; the typed schema is `src/infrastructure/db/schema.ts`. The default database is:

```text
.data/raz-trader.sqlite
```

With WAL active, SQLite may also create `raz-trader.sqlite-wal` and
`raz-trader.sqlite-shm`. The configured private data directory can also contain exports and
integrity-checked restore safety copies under `recovery/`. All are ignored by Git and should be
protected by the operating-system account. The application attempts owner-only directory/file
modes on POSIX systems; Windows and some mounted filesystems rely on their native ACLs.

`DATABASE_URL` accepts a local `file:` URL only. The runtime resolves it to an absolute path
internally but does not expose that path through API errors or AI context.

## Connection guarantees

Every opened application connection verifies:

```sql
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = FULL;
PRAGMA busy_timeout = 5000;
```

The runtime keeps one process client per resolved database file. Mutating repository methods
use a bounded synchronous `BEGIN IMMEDIATE` transaction. Transaction callbacks reject promises,
which prevents network, provider, filesystem, or other asynchronous waits from holding the
single-writer lock.

## Tables

| Table                   | Authority and important constraints                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `assets`                | Canonical provider identity; unique `(provider, provider_symbol)`; bounded symbol/metadata; native currency and enrichment provenance    |
| `watchlist_memberships` | At most one membership per asset; unique contiguous `sort_order`; removal does not cascade to portfolio history                          |
| `ledger_events`         | Authoritative inventory history; stable unique `(asset_id, event_order)`; decimal TEXT; snapshot/trade constraints and import provenance |
| `position_theses`       | At most one structured user-authored thesis per asset; bounded Markdown fields                                                           |
| `personal_targets`      | Structured user target value/currency/date/horizon/status/notes; separate from provider analyst targets                                  |
| `user_preferences`      | Singleton row `id=1`; base currency, theme, IANA timezone, selected/watchlist refresh intervals                                          |
| `import_batches`        | Safe CSV provenance and counts; digest/mode/status/timezone/timestamps/native-currency summary; never raw CSV or full notes              |
| `market_cache_entries`  | Rebuildable normalized provider cache, timestamps, freshness, and safe failure/backoff metadata                                          |
| `idempotency_records`   | Hashed 24-hour mutation replay state and bounded successful response; excludes raw keys                                                  |

There is deliberately no `positions` or portfolio-total table. Current quantity, cost basis,
average cost, and realized result are deterministic projections of stable-ordered ledger events.
Market value and unrealized result join optional quote data at read time.

## IDs and timestamps

Portable entities use lowercase canonical UUID strings generated before insert. SQLite internal
row IDs are not part of application contracts. Backup restore preserves portable IDs only after
global uniqueness and relationship validation.

SQLite timestamps are non-negative UTC epoch milliseconds in `INTEGER` columns. API, backup,
and AI contracts expose canonical RFC 3339 UTC instants. Date-only input is interpreted at local
midnight in the selected IANA timezone before conversion to UTC.

## Exact decimal TEXT

Authoritative quantities, unit prices, fees, snapshot average costs, personal target values,
and persisted FX rates are canonical decimal strings. They are never SQLite `REAL`/`NUMERIC`
or JavaScript floating point during domain arithmetic.

Input grammar is unsigned plain notation:

```text
(0|[1-9][0-9]*)(.[0-9]+)?
```

Inputs have at most 38 significant digits and 18 fractional digits. No sign, exponent,
thousands separator, whitespace, `NaN`, infinity, or negative zero is accepted. Domain
calculation uses a 50-significant-digit `decimal.js` clone with round-half-even. Calculated
values may therefore contain more digits than a storage input. Display rounding never writes
back to ledger truth.

SQLite CHECK constraints duplicate safe lexical/length/enum invariants, while Zod and domain
validation enforce full precision and cross-event/cross-record rules.

## Relationships and retention

```text
assets 1 --- 0..1 watchlist_memberships
assets 1 --- 0..* ledger_events --- 0..1 import_batches
assets 1 --- 0..1 position_theses
assets 1 --- 0..* personal_targets
assets 1 --- 0..* market_cache_entries
user_preferences (singleton)
```

Normal watchlist removal deletes membership only. Assets with history are retained. Ledger
delete is explicit and allowed only when projecting the remaining sequence succeeds. Import
batches remain for audit. Market cache can be pruned independently. Whole-dataset restore is
the only current bulk replacement.

## Migration workflow

Apply committed migrations:

```powershell
npm run db:migrate
```

Check Drizzle metadata/schema consistency:

```powershell
npm run db:check
```

After intentionally editing the typed schema, generate a reviewable migration:

```powershell
npm run db:generate -- --name describe-the-change
```

Review SQL, constraints, indexes, Drizzle snapshots, empty-database behavior, and upgrade
behavior before committing. Do not use `drizzle-kit push` for normal evolution. Migrations
should be additive. A table rebuild/destructive change requires a verified safety copy,
copy/count checks, `foreign_key_check`, an application compatibility test, and documented
rollback/recovery.

`db:studio` is for local inspection only. Stop the application first and never hand-edit the
ledger or migration metadata.

## Portable backup v1

Export includes, in logical order:

1. assets;
2. watchlist memberships;
3. import batches;
4. ledger events;
5. theses;
6. personal targets; and
7. singleton preferences.

It excludes market cache, idempotency records, restore-preview memory, provider failures,
SQLite/Drizzle metadata, environment values, secrets, absolute paths, and safety-backup files.
The JSON schema is
`specs/001-investor-watchlist-ledger/contracts/backup-v1.schema.json`; runtime validation also
checks checksum, unique identities/IDs, relationships, currency, event order, contiguous
watchlist order, counts, and full ledger projections.

## Restore order and atomicity

Before replacement, restore validates at most 10 MiB of fatal UTF-8 JSON. Its preview store is
bounded to eight in-memory entries and is process-scoped; restart or eviction requires a new
preview. Confirmation creates an online SQLite safety copy in `${RAZ_DATA_DIR}/recovery` whose
timestamp/checksum-based name, `quick_check`, and foreign keys are verified before replacement.
The replacement transaction clears operational/cache records and deletes portable data in
reverse dependency order:

```text
market cache -> idempotency -> targets -> theses -> ledger -> watchlist
-> import batches -> assets -> preferences
```

Insertion order is:

```text
assets -> import batches -> watchlist -> ledger -> theses -> targets -> preferences
```

Before commit, the repository checks ledger currency/provenance, contiguous watchlist order,
projects every asset ledger, executes `PRAGMA foreign_key_check`, and compares stored counts
with the document. Any exception rolls the transaction back. A safety copy failure prevents the
restore from starting.

Restore is replacement, not merge. The preview token expires after 15 minutes and the user must
explicitly confirm replacing non-empty data.

## Recovery guidance

1. Stop all RazTrader Desk and Drizzle Studio processes before manipulating files.
2. Prefer restoring a valid application JSON backup through preview/confirmation.
3. If a replacement restore fails, the transaction leaves the original database authoritative;
   keep the generated safety copy until the result is verified.
4. To recover from a raw SQLite safety copy, first preserve the damaged/current database and
   its WAL/SHM sidecars, then copy the verified safety file only while the app is stopped.
5. Run SQLite integrity/foreign-key checks and `npm run db:migrate` on a disposable copy before
   making it authoritative.
6. Never delete a WAL/SHM file from a running database, edit migration journal state by hand,
   or mix tables from different backups.

Application JSON backups are the portability contract. Raw SQLite copies are emergency local
recovery artifacts and may require the exact application/migration version that created them.
