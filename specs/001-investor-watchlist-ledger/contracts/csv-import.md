# CSV Initial-Position Import Contract v1

## Purpose

This contract defines the only bulk position-initialization CSV accepted by the Portfolio
workflow. It creates `POSITION_SNAPSHOT` ledger events, never trades or cash flows. Parsing,
preview, and confirmation remain usable without Yahoo.

## Transport and limits

- Input is either a UTF-8 file upload or pasted UTF-8 text.
- A UTF-8 BOM is accepted and removed.
- Maximum encoded input: 1,048,576 bytes.
- Maximum data records: 1,000, excluding the single header record.
- Maximum logical record: 16,384 bytes.
- Header must contain exactly these six names in this order, once each:

```csv
symbol,shares,avg_cost,date,notes,asset_type
```

- RFC 4180 quoting, doubled quote escaping, quoted commas/newlines, and CRLF/LF/CR record
  endings are accepted. Unclosed quotes, duplicate/extra/missing headers, or inconsistent
  column counts are fatal.
- Blank physical lines may be ignored. A row containing six blank values is not a valid data
  row.
- Parser and validation messages use 1-based physical/logical CSV row numbers; the header is
  row 1 and the first data row is row 2.

## Field contract

| Field        | Required | Validation and semantics                                                                                                                                                                              |
| ------------ | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `symbol`     | Yes      | Trim surrounding whitespace; 1–32 characters; conservative letters, digits, dot, dash, slash, equals, caret, and colon only; normalize by asset hint while preserving display input.                  |
| `shares`     | Yes      | Plain decimal string, greater than zero, at most 38 significant and 18 fractional digits; no exponent, sign, thousands separator, `NaN`, or infinity.                                                 |
| `avg_cost`   | Yes      | Plain decimal string, zero or greater, same precision limits; cost per unit, not total position basis.                                                                                                |
| `date`       | No       | Blank, `YYYY-MM-DD`, or RFC 3339 date-time with an explicit offset/`Z`; ambiguous local formats are rejected. Date-only values use the preview/confirmation timezone at local midnight and store UTC. |
| `notes`      | No       | Preserve source text exactly after CSV unescaping; maximum 8,192 UTF-16 code units; raw HTML is never enabled at render. Formula-like prefixes remain inert text.                                     |
| `asset_type` | Yes      | Exactly `us_stock`, `sg_stock`, or `forex` after surrounding whitespace/case normalization. It is an identity/currency hint, not final provider truth.                                                |

Unknown currency or asset metadata is not a fatal structural error when it can be inferred from
the allowed hint. It is labeled `inferred`; failed optional provider enrichment is labeled
`pending` with a warning.

## Deterministic normalization

- US symbols are uppercased; `BRK.B` maps to provider symbol `BRK-B`.
- Singapore hints append `.SI` when no exchange suffix is supplied; `ES3` maps to `ES3.SI`.
- Forex accepts `AAA/BBB`, `AAABBB`, or an already canonical `AAABBB=X`; it stores friendly
  `AAA/BBB` where possible and canonical `AAABBB=X`. Quote currency is `BBB`.
- `us_stock` initially infers USD; `sg_stock` initially infers SGD; `forex` infers the second
  currency. Inference provenance persists until provider-confirmed metadata safely replaces it.
- Canonical provider symbol is the uniqueness/deduplication key.

## Preview contract

Preview has no database writes. It returns:

```json
{
  "previewToken": "opaque bounded token",
  "contentSha256": "sha256 hex",
  "expiresAt": "RFC 3339 UTC timestamp",
  "mode": "ADD_NEW_ONLY",
  "safeFileName": "initial-positions.csv",
  "dataRowCount": 14,
  "createCount": 14,
  "skipCount": 0,
  "resetCount": 0,
  "invalidCount": 0,
  "canConfirm": true,
  "rows": [
    {
      "rowNumber": 2,
      "originalSymbol": "AAPL",
      "canonicalSymbol": "AAPL",
      "assetId": null,
      "shares": "42",
      "averageCost": "274.07",
      "effectiveAt": null,
      "effectiveAtOrigin": "CONFIRMATION_TIME",
      "currency": "USD",
      "currencyOrigin": "INFERRED",
      "assetType": "US_STOCK",
      "notesPreview": "Long-term core big tech, DCA on dips, no exit target",
      "decision": "CREATE",
      "issues": []
    }
  ],
  "issues": []
}
```

Row errors use stable structures:

```json
{
  "row": 5,
  "field": "shares",
  "code": "INVALID_DECIMAL",
  "message": "Shares must be a decimal greater than zero.",
  "severity": "ERROR"
}
```

Preview tokens expire after 15 minutes. The server retains only bounded digest, expiry, mode,
timezone, and decision metadata needed to detect drift; the original CSV and full notes are
resubmitted by the browser for confirmation and are never logged.

## Modes and decisions

- `ADD_NEW_ONLY` is the default. If the canonical asset has ledger-derived quantity greater
  than zero at confirmation, decision is `SKIP_EXISTING`. Closed history with zero current
  quantity may receive a new snapshot.
- `RESET_MATCHING` sets `RESET` for an existing nonzero position and `CREATE` otherwise. It
  requires explicit confirmation text/flag.
- Duplicate canonical symbols within one input are fatal rather than order-dependent.
- Preview decisions are advisory. Confirmation re-evaluates current state inside the write
  transaction; changed decisions are returned as a conflict and no rows are written.

## Confirmation contract

Confirmation supplies the exact `previewToken`, `contentSha256`, original bounded `csvText`,
requested mode, the same IANA timezone, optional safe filename, and reset acknowledgment when
applicable. The service:

1. revalidates expiry, digest, CSV, schemas, and all rows;
2. starts an immediate database transaction;
3. re-evaluates canonical assets/current quantities and fails on preview drift;
4. captures one UTC `sharedBlankDateEffectiveAt` timestamp;
5. uses that same timestamp for every blank-date row;
6. inserts one import batch, required assets, idempotent watchlist memberships, one snapshot per
   accepted row, and an initial thesis only when no thesis exists and notes are nonblank;
7. commits all effects together or rolls all of them back.

Provider enrichment is outside the write transaction and is never required to commit valid
rows. Failure status/provenance is recorded without fabricating names or prices.

Completion returns accepted/skipped/reset/error counts, created IDs, warnings, and native cost
basis by currency. It MUST NOT return an aggregate across unlike currencies.

## Required fixture evidence

`tests/fixtures/imports/initial-positions.csv` is the exact 14-row sample from the feature input.
A clean import must produce:

- 14 accepted rows/current positions/snapshots/unique watchlist memberships;
- 0 buys, 0 sells, and 0 artificial realized profit/loss;
- one shared timestamp for all blank dates;
- exact shares, average costs, and quoted notes;
- `BRK.B` → `BRK-B`, `ES3` → `ES3.SI`;
- 137,413.15 USD and 543.20 SGD native bases, never directly added;
- safe re-import: 14 skips and no new records;
- reset re-import: normal new snapshots with prior history preserved;
- one invalid row: complete rollback.
