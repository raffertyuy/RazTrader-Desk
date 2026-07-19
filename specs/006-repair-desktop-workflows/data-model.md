# Data Model: Reliable Desktop Workflows and Table UX

No SQLite schema or portable backup contract changes are required.

## Watchlist Membership Revision

An ephemeral server projection used only for optimistic HTTP preconditions.

| Field        | Type                 | Rules                                            |
| ------------ | -------------------- | ------------------------------------------------ |
| membershipId | portable UUID/string | Stable identity of the membership record         |
| assetId      | portable asset ID    | Must reference the current membership asset      |
| order        | integer              | Contiguous, unique, zero-based manual order      |
| addedAt      | UTC instant          | Distinguishes a removed-and-recreated membership |

The strong ETag is derived from the complete ordered list. Quote values, quote age, cache state, source/retrieval times, asset name/exchange, and asset metadata version are excluded.

State transitions:

```text
loaded revision ── reorder/remove If-Match ──► accepted when projection matches
       │
       └────────────────────────────────────► 412 conflict when membership projection changed
```

## Asset Metadata State

Existing SQLite fields remain authoritative.

| Field                      | Type                            | Enrichment rule                                                                            |
| -------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------ |
| id                         | portable ID                     | Never changes during enrichment                                                            |
| provider + providerSymbol  | canonical identity              | Must exactly match the trusted candidate                                                   |
| displaySymbol              | bounded string                  | Updated from normalized provider candidate                                                 |
| name                       | bounded string or null          | Provider candidate name; null remains honest when unavailable                              |
| assetType                  | supported enum                  | Updated only from normalized fixed provider                                                |
| exchangeCode/name/timezone | bounded nullable metadata       | Updated when provider supplies validated values                                            |
| nativeCurrency             | currency code                   | Candidate currency or quote-confirmed currency; repository rejects unsafe history conflict |
| metadataSource             | enum                            | Becomes `PROVIDER` after successful confirmation                                           |
| enrichmentStatus           | `PENDING`, `RESOLVED`, `FAILED` | Successful exact confirmation becomes `RESOLVED`; transient failure remains usable/pending |
| enrichmentErrorCode        | bounded nullable code           | Safe reason only; never raw provider content                                               |

Allowed transition for this feature:

```text
PENDING ── exact trusted search + confirmed currency ──► RESOLVED
   │
   └── provider unavailable/no exact match ───────────► PENDING (truthful retry remains possible)
```

Existing `RESOLVED` assets may return without provider I/O. Enrichment never mutates ledger events, quantities, cost bases, realized results, or snapshots.

## Table Layout Preference

A presentation-only browser record, one namespaced key per table.

```ts
interface StoredTableLayoutV1 {
  readonly version: 1;
  readonly widths: Readonly<Record<string, number>>;
}
```

Validation:

- The outer value must be a plain object with exact version `1` and a plain `widths` object.
- Only column IDs declared by the current table are retained.
- Widths must be finite integers and are clamped to the column's reviewed `[minWidth, maxWidth]`.
- Missing columns use `defaultWidth`; unknown columns are ignored.
- Parse/storage exceptions produce reviewed defaults without blocking the table.
- Reset removes the key; no financial data, notes, provider payload, URLs, or mutation tokens are stored.

Initial customizable table IDs:

- `watchlist`
- `portfolio-positions`
- `position-ledger`

## Directional Result Presentation

An existing display-only state derived from a validated decimal string.

| Input                | State       | Required presentation                      |
| -------------------- | ----------- | ------------------------------------------ |
| `null` / unavailable | unavailable | Explicit unavailable marker; never zero    |
| negative decimal     | loss        | Down icon + “Loss” + negative color        |
| canonical zero       | unchanged   | Neutral icon + “Unchanged” + neutral color |
| positive decimal     | gain        | Up icon + “Gain” + positive color          |

Applies to unrealized, realized, and daily movement. Quantity, average cost, last price, cost basis, and market value are neutral values.

## Preference Consumer State

The existing Preferences DTO remains unchanged. Successful server responses update the shared resource; mounted consumers read:

- `watchlistRefreshSeconds` → Watchlist scheduler
- `selectedRefreshSeconds` → position projection and selected-asset research schedulers
- `baseCurrency` → server Portfolio projection plus immediate Portfolio cache invalidation after a successful change
- `timezone` → default import timezone; import reset clears any draft override and re-adopts the current saved value

Draft and failed/conflicting values never become scheduler or currency authority.
