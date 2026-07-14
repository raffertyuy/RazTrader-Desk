# Bulk Initial-Position Import

The Portfolio CSV workflow initializes or resets existing holdings with
`POSITION_SNAPSHOT` ledger events. It never invents buys, sells, proceeds, cash flows, or
realized profit/loss. Parsing, preview, and confirmation remain available without Yahoo.

The versioned import contract is
`specs/001-investor-watchlist-ledger/contracts/csv-import.md`; runtime validation in
`src/domain/imports/` is authoritative.

## Desktop workflow and route authority

Import is a dedicated desktop workspace at `/portfolio/import`, reached from the Portfolio
header's **Import positions** link. At the supported 1280x720-or-larger viewport it uses a fixed
184 px step rail beside the working canvas:

1. **Source** accepts a bounded UTF-8 file or pasted CSV plus the import mode.
2. **Preview** shows normalized identities, decisions, counts, warnings, and row-level issues.
3. **Confirm** freezes the reviewed identity/decision context and requires any reset
   acknowledgement.
4. **Result** reports the committed counts without implying trades, cash flow, or realized
   results.

Only Source is route/reload authority. The exact CSV bytes, signed preview token, decisions, and
later stage are memory-only. Reloading, directly opening the route, or restoring an invalid
history entry therefore returns safely to Source and explains that no import was replayed. The
user must preview again; navigation never serializes CSV contents, notes, preview authority, or
confirmation state into the URL or browser storage.

Preview is non-mutating. Sticky counts/actions keep the current review state reachable while the
semantic preview table scrolls within its labelled region. Choosing **Change source** preserves
the in-memory text during that mounted workflow, but a real document reload intentionally does
not. Confirmation still follows the unchanged server contract and one immediate SQLite
transaction described below.

## Input methods and limits

The preview endpoint accepts either pasted JSON `csvText` or one multipart file. Input must be
UTF-8; a UTF-8 BOM is accepted. Limits are enforced before mutation:

| Limit              |                       Value |
| ------------------ | --------------------------: |
| Encoded CSV        |     1,048,576 bytes (1 MiB) |
| Data rows          | 1,000, excluding the header |
| Logical CSV record |                16,384 bytes |
| Columns            |                   Exactly 6 |
| Symbol             |               32 characters |
| Notes              |            8,192 characters |
| Preview lifetime   |                  15 minutes |

The parser uses RFC-aware `csv-parse`, not string splitting. It accepts a BOM, CRLF/LF/CR
record endings, quoted commas/newlines, and doubled quote escaping. Blank physical lines may be
ignored. Unclosed quoting, inconsistent columns, duplicate/missing/extra/reordered headers,
oversized records, and too many rows are fatal.

The exact header is case-sensitive and must appear once in this order:

```csv
symbol,shares,avg_cost,date,notes,asset_type
```

The header is row 1 and the first data record is reported as row 2. Errors carry stable code,
row, field, severity, and a safe message where those values are known.

## Field semantics

### `symbol`

Required. Surrounding whitespace is trimmed. The accepted conservative alphabet contains
letters, digits, dot, dash, slash, equals, caret, and colon. Normalization uses `asset_type` as
an identity hint:

- US symbols uppercase and replace dots in the provider identity: `BRK.B` -> `BRK-B`.
- Singapore symbols append `.SI` when absent: `ES3` -> `ES3.SI`.
- Forex accepts `AAA/BBB`, `AAABBB`, or `AAABBB=X` and stores canonical `AAABBB=X` plus
  friendly `AAA/BBB` where possible.

Canonical provider symbol is the deduplication identity. The preview shows both original and
canonical forms.

### `shares`

Required canonical decimal greater than zero. No sign, exponent, separator, whitespace,
`NaN`, or infinity. At most 38 significant and 18 fractional digits. The value is not rounded
before storage or arithmetic.

### `avg_cost`

Required canonical non-negative decimal with the same precision rules. It is cost per unit,
not total position basis. Snapshot basis is `shares * avg_cost` using decimal arithmetic.

### `date`

Optional. Accepted forms are:

- blank;
- `YYYY-MM-DD`; or
- RFC 3339 date-time with `Z` or an explicit offset.

Ambiguous locale dates are rejected. A date-only value becomes local midnight in the selected
IANA timezone, then UTC. Every accepted blank date in one confirmation receives the same
single timestamp captured at confirmation start.

### `notes`

Optional. Text is preserved after CSV unescaping, including quoted commas/newlines. It may
initialize entry rationale only when no thesis already exists; import never overwrites an
existing thesis silently. Rendering uses the safe Markdown policy with raw HTML disabled.

Formula-like prefixes such as `=`, `+`, `-`, or `@` remain inert strings. The application does
not evaluate formulas and does not pass them through a spreadsheet engine.

### `asset_type`

Required after trim/case normalization and limited to:

```text
us_stock
sg_stock
forex
```

The hint initially infers USD, SGD, or the forex quote currency. Inference is visibly marked;
it is not provider confirmation. Structurally valid rows can import while Yahoo is unavailable,
with enrichment left `PENDING` rather than fabricated.

## Preview

Preview makes no database write. It performs:

1. request/content byte checks and fatal UTF-8 decode;
2. CSV structural/header/record/row checks;
3. field, decimal, date, symbol, type, and timezone validation;
4. canonical identity and currency inference;
5. duplicate canonical-symbol rejection within the file;
6. current ledger-derived position lookup;
7. create/skip/reset decision planning; and
8. bounded issue and note-preview generation.

Each row displays original/canonical symbol, shares, average cost, effective time/origin,
currency/origin, type, note preview, existing asset ID where relevant, decision, and issues.
Confirmation is disabled while any row is invalid.

The server returns the CSV SHA-256 and a signed opaque preview token. Its claims bind the
content digest, canonical decision digest, mode, timezone, issue time, and expiry. The
composition root creates a fresh random 32-byte HMAC secret for the process, so outstanding
tokens intentionally stop working after a server restart. Full CSV and notes are not embedded
in logs or retained as preview storage; the browser resubmits the exact bounded CSV for
confirmation.

## Modes

### `ADD_NEW_ONLY`

This is the safe default. A canonical asset whose projected current quantity is greater than
zero becomes `SKIP_EXISTING`. No snapshot or duplicate membership is added. An asset with
closed history and zero current quantity may receive a new snapshot without deleting history.

### `RESET_MATCHING`

An existing open position becomes `RESET`; a new/closed position becomes `CREATE`. Reset is a
normal snapshot, preserves all prior history and cumulative realized result, and requires an
explicit `resetConfirmed` acknowledgement.

Duplicate canonical assets in the same input are `INVALID`, not order-dependent.

## Confirmation and atomicity

Confirmation supplies the preview token, content digest, original CSV, mode, same timezone,
safe filename, and reset acknowledgement. The service:

1. verifies token signature and expiry;
2. recomputes CSV SHA-256 and rejects any content/mode/timezone mismatch;
3. reparses and revalidates every row;
4. recomputes decisions against current ledger state and rejects preview drift;
5. captures one confirmation timestamp for all blank-date rows; and
6. commits the batch, new assets, idempotent watchlist memberships, snapshots, and eligible
   initial rationale in one immediate SQLite transaction.

The repository independently recomputes the decision digest inside the write transaction.
Provider enrichment does not occur while the transaction holds the writer and is not required
for a valid commit.

A validation, drift, or write failure leaves no partial asset, membership, snapshot, thesis, or
successful batch effect. After rollback, the repository may make a separate best-effort record
of safe failure metadata (digest, counts, code, safe filename); it never stores raw CSV, notes,
or local paths. Failure to record that metadata does not alter rollback.

Mutation routes use the repository's idempotency boundary where configured: the raw
`Idempotency-Key` is hashed, request content is bound to it, matching completed retries replay
without a second import, and a different request under the same key conflicts.

## Provenance

A successful `import_batches` record includes a portable UUID, sanitized basename (optional),
content SHA-256, mode, status, IANA timezone, start/completion/shared-blank timestamps, accepted/
skipped/reset/error and snapshot/membership counts, warning count, and native cost basis by
currency. Imported ledger events link to that batch and use source `CSV_IMPORT`.

The batch does not retain the upload bytes, original path, complete notes, provider raw data,
or an invalid mixed-currency total.

## Checked-in sample

The exact sample is `tests/fixtures/imports/initial-positions.csv`. Do not edit it to make a
test pass; it is the preserved acceptance input from `docs/initial_prompt.md`.

On a clean store, the required result is:

- 14 accepted rows;
- 14 current positions;
- 14 `POSITION_SNAPSHOT` events;
- 14 unique watchlist memberships;
- 0 `BUY` and 0 `SELL` events;
- 0 artificial import realized result;
- one shared confirmation timestamp for all blank dates;
- exact notes, shares, and average-cost decimals;
- `BRK.B` -> `BRK-B` and `ES3` -> `ES3.SI`;
- native basis `137,413.15 USD`; and
- native basis `543.20 SGD`.

USD and SGD totals are reported separately unless a sourced FX conversion is present. A second
safe import must skip all 14 and create no new domain records. Reset mode must add snapshots
while retaining history. The deliberately invalid fixture must roll back the entire attempt.

These unchanged fixture outcomes remain the historical feature-001 acceptance contract. Current
desktop workflow and regression evidence is recorded in the
[desktop redesign verification](../specs/002-desktop-workspace-redesign/verification.md), with the
original accounting/import evidence retained in
[feature 001 verification](../specs/001-investor-watchlist-ledger/verification.md).

## Security checklist

- Keep the 1 MiB/1,000-row/16 KiB-record and per-field limits.
- Parse as UTF-8 and RFC CSV; never use comma splitting.
- Keep strict six-column order and reject duplicate canonical assets.
- Do not coerce decimals through JavaScript numbers.
- Treat notes/formula-looking text as inert untrusted content.
- Sanitize filenames to a basename; never retain client paths.
- Do not call Yahoo or the filesystem inside the write transaction.
- Verify digest/token/mode/timezone and recompute decisions at confirmation.
- Keep import effects atomic and preserve safe replay behavior.
