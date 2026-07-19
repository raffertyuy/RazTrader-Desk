# Data Model: Unified Market Workspaces

This feature adds no persistent entity, migration, API DTO, backup field, or browser-storage record. The models below are transient UI views over existing validated Watchlist, Portfolio, asset-research, ledger, thesis, target, and preference contracts.

## Workspace Context

Represents the one right-canvas state encoded by the canonical route.

| Field        | Type                                                               | Rules                                                                                                   |
| ------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `kind`       | `watchlistEntry \| assetResearch \| portfolioOverview \| position` | Derived only from the existing pathname parser.                                                         |
| `assetId`    | portable asset ID or absent                                        | Required only for asset research and position; existing bounded UUID validation applies.                |
| `membership` | `member \| nonMember \| unknown`                                   | Applies only to research and is derived by matching the route ID against the loaded Watchlist snapshot. |
| `href`       | canonical local path                                               | Contains only route kind and portable ID; never values, notes, drafts, provider payloads, or authority. |

### Validity rules

- `/watchlist` is an entry context, not a persistent selection. Once the Watchlist loads, the first valid manual-order member replaces it; an empty list keeps the entry canvas.
- `/portfolio` is the persistent Portfolio Overview context.
- A research asset may be valid without membership.
- A position context is valid only while the asset has a current projected position.

## Navigator Snapshot

Combines references to the two existing client resources without merging their domain data.

| Field            | Source                                   | Rules                                                                                              |
| ---------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `watchlist`      | existing `WatchlistSnapshotDto` resource | Retains membership order/version and quote provenance exactly.                                     |
| `portfolio`      | existing `PortfolioSnapshotDto` resource | Retains server-projected positions, native subtotals, base aggregate, and calculated time exactly. |
| `watchlistState` | resource state                           | Loading, ready, refreshing, recoverable error, blocking error, or empty.                           |
| `portfolioState` | resource state                           | Loading, ready, refreshing, recoverable error, blocking error, or empty.                           |
| `watchlistSort`  | transient presentation state             | Manual order by default; alternate symbol order never changes persisted membership order.          |
| `manageOrder`    | boolean                                  | When true, move/remove controls are exposed without hiding row navigation.                         |
| `busyOperation`  | transient operation identity or absent   | Prevents overlapping reorder/remove/refresh operations and drives announcements.                   |

The snapshots retain separate ETags, refresh schedules, and API keys. They are never serialized as a new combined document.

## Navigator Row

### Portfolio Overview row

| Field        | Rule                                                                           |
| ------------ | ------------------------------------------------------------------------------ |
| Identity     | Fixed label `Overview`; canonical `/portfolio` link.                           |
| Headline     | Existing base aggregate market value or `Incomplete`/`Unavailable`.            |
| Direction    | Existing base aggregate daily movement with text/icon/color semantics.         |
| Completeness | Existing aggregate `complete` plus missing currencies; no inferred conversion. |
| Current      | True only for Portfolio Overview route.                                        |

### Position row

| Field      | Rule                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------- |
| Identity   | Existing asset display symbol and confirmed/pending/unavailable name.                             |
| Headline   | Existing native market value and currency; missing remains unavailable.                           |
| Direction  | Existing unrealized result/percent; no browser recomputation.                                     |
| Data state | Concise quote source/freshness/session state linked to full detail provenance.                    |
| Current    | True only when the route is the matching position context, even if the asset is also watchlisted. |

### Watchlist row

| Field      | Rule                                                                                                |
| ---------- | --------------------------------------------------------------------------------------------------- |
| Identity   | Existing asset display symbol and confirmed/pending/unavailable name.                               |
| Headline   | Existing native regular-market price and currency; missing remains unavailable.                     |
| Direction  | Existing regular-market change and percent.                                                         |
| Data state | Concise quote source/freshness/session state linked to full research provenance.                    |
| Current    | True only when the route is matching asset research and the asset is a member.                      |
| Actions    | Move up/down and remove use existing membership ETag semantics; actions are separate from the link. |

## Detail Resource Adoption

Every route-keyed detail resource has an identity envelope:

| Field              | Rule                                                                                                                             |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `requestedAssetId` | Current route ID.                                                                                                                |
| `payloadAssetId`   | ID embedded in the returned asset/position/chart/news/ledger DTO.                                                                |
| `adoptable`        | True only when IDs match exactly.                                                                                                |
| `state`            | Loading, refreshing with matching prior data, success, partial, stale, unavailable, empty, recoverable error, or blocking error. |

Prior SWR data whose embedded ID differs from the current route is not rendered. The selected link may update immediately while the right canvas shows a bounded loading state for the new identity.

## State Transitions

| From                                | Event                                | To                                | Required effect                                                                         |
| ----------------------------------- | ------------------------------------ | --------------------------------- | --------------------------------------------------------------------------------------- |
| Watchlist entry with loaded members | Automatic entry resolution           | First manual-order asset research | Replace history entry; do not add a mutation or redundant Back step.                    |
| Any market context                  | Activate navigator link              | Target route context              | Preserve navigator mount/scroll/focus; dirty-navigation guard may pause the transition. |
| Member research                     | Remove selected membership           | Non-member research               | Remove row after confirmed ETag mutation; keep valid research and show Add action.      |
| Non-member research                 | Add membership                       | Member research                   | Revalidate Watchlist; route stays stable and matching row becomes current.              |
| Position                            | Ledger mutation keeps position open  | Same position                     | Revalidate position, Portfolio, Watchlist, ledger, and visible affected aggregates.     |
| Position                            | Ledger mutation closes position      | Portfolio Overview                | Revalidate snapshots; replace invalid position route and announce recovery.             |
| Asset research                      | Asset cannot resolve                 | Watchlist entry/fallback member   | Replace to `/watchlist`, announce bounded failure, then apply entry rule.               |
| Position                            | Position missing/closed/inaccessible | Portfolio Overview                | Replace to `/portfolio` and announce bounded recovery.                                  |
| Any selected detail                 | Rapid selection                      | New selected context              | Reject old-ID payload adoption; no mixed selected identity/detail.                      |

## Persistence and Privacy

- No workspace context is written to local storage, session storage, IndexedDB, Cache Storage, SQLite, logs, or telemetry.
- Browser history contains only the existing canonical path and existing dirty-navigation metadata.
- Existing table-width preferences remain untouched; there is no navigator-width preference.
- User notes, financial values, CSV data, confirmation authority, ETags, and provider payloads never enter route or history state.
