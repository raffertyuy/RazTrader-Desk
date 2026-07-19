# Contract: Watchlist Resolution, Enrichment, and Mutations

## Asset search and resolution

`GET /api/v1/assets/search` remains read-only and returns normalized candidates plus `existingAssetId` when a canonical identity already exists.

`POST /api/v1/assets/resolve` adds one strictly bounded `query` field carrying the original search text as lookup context. It retains the fixed provider, provider symbol, display symbol, and optional market hint. The server:

1. normalizes and validates the bounded query plus requested fixed provider identity;
2. reuses the same bounded server-side SEARCH cache identity used by the UI and selects an exact provider symbol/display symbol match;
3. if candidate currency is absent, issues one fixed-provider QUOTE request and accepts only the exact successful symbol/currency;
4. creates a new asset or enriches the existing `PENDING` canonical asset in place;
5. returns the stable asset ID and provider-confirmed metadata.

The client-supplied query and display symbol are lookup/match selectors, not metadata authority. Arbitrary URLs/providers remain rejected. If currency cannot be confirmed, the operation fails with a bounded public error and creates/changes no canonical asset.

An existing `RESOLVED` asset with complete required metadata may return without provider work. An existing pending asset must not short-circuit enrichment.

## Manual refresh enrichment

`POST /api/v1/watchlist/refresh` continues to accept at most 500 unique visible asset IDs. For each requested asset it:

- attempts trusted enrichment only when metadata is pending/incomplete;
- refreshes quote state through the existing provider/cache boundary;
- reports bounded outcomes without fabricating values;
- leaves a transiently unavailable asset usable and pending.

It never changes ledger history or financial projections.

## Stable ETag

The Watchlist ETag is a strong tag derived from the complete ordered membership revision only. GET and successful reorder responses return that exact contract. Remove validates the same current projection before deletion.

Excluded fields include every quote value, cache age/state, provider/source/retrieval timestamp, asset name/exchange metadata, and generated response metadata.

Consequences:

- A quote refresh or one-second age change does not invalidate reorder/remove.
- A concurrent add/remove/reorder invalidates an older `If-Match` and returns HTTP 412.
- Add remains idempotent and does not require `If-Match` because it ensures one membership.

## Reorder UI behavior

- Reorder is available only in manual-order view.
- Boundary controls are disabled.
- All reorder controls are disabled while one request is pending.
- Success is announced only after the server confirms and the shared snapshot is updated.
- Failure leaves the prior visible order, shows a bounded error, and announces no false success.
- A 412 offers reload/retry language; the client does not silently replay against an unseen order.
