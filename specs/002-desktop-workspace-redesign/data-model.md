# Presentation Data Model: Desktop Investor Workspace Redesign

**Feature**: `002-desktop-workspace-redesign`  
**Date**: 2026-07-14  
**Persistence impact**: None; no SQLite schema or migration change

## Scope

This artifact models only new non-authoritative workspace, interaction, and cleanup state. The
existing domain records, DTOs, API envelopes, ETags, decimal strings, import tokens, backup
contracts, and provider provenance remain authoritative and unchanged.

No type below may become a source of financial truth. Derived position quantity, basis, realized
result, unrealized result, FX conversion, and ledger ordering continue to come from the existing
application/domain projections.

## State ownership

| State                        | Owner                                           | Durable across reload? | Allowed contents                                           |
| ---------------------------- | ----------------------------------------------- | ---------------------- | ---------------------------------------------------------- |
| Primary route/selection      | URL/App Router                                  | Yes                    | Workspace kind and validated asset/position identifier     |
| Sort/filter                  | Bounded URL search params or feature controller | Optional               | Non-sensitive presentation choices only                    |
| Theme preference             | Existing preferences contract/bootstrap         | Yes                    | `light`, `dark`, `system`                                  |
| Editor draft                 | Mounted feature controller                      | No                     | User-entered form fields and source ETag                   |
| Import workflow after Source | Mounted import controller                       | No                     | Exact source, preview claim, decisions, confirmation state |
| Destructive approval         | Dialog controller                               | No                     | Current prompt state only                                  |
| Idempotency key              | Mutation controller                             | No                     | One pending mutation key                                   |
| Legacy cleanup reload guard  | `sessionStorage`, one narrow key                | Current tab only       | Boolean/attempt marker; no user or financial data          |

## Entity: WorkspaceRoute

Discriminated union parsed from the pathname. IDs are structured values accepted by existing API
contracts; raw path text is never shown in public error messages.

```text
WorkspaceRoute =
  | { kind: "entry" }
  | { kind: "watchlist" }
  | { kind: "assetResearch"; assetId: AssetId }
  | { kind: "portfolio" }
  | { kind: "position"; assetId: AssetId }
  | { kind: "portfolioImport" }
  | { kind: "invalid" }
```

### Validation and fallback

| Parsed route      | Data condition                                             | Result                                                   |
| ----------------- | ---------------------------------------------------------- | -------------------------------------------------------- |
| `entry`           | Any                                                        | Replace to `/watchlist`                                  |
| `assetResearch`   | Asset is valid/resolved, whether or not a Watchlist member | Render research workspace without changing membership    |
| `assetResearch`   | Missing, deleted, or inaccessible                          | Replace to `/watchlist`, announce bounded notice         |
| `position`        | Asset has a current projected position                     | Render position workspace                                |
| `position`        | Missing or no current position                             | Replace to `/portfolio`, announce bounded notice         |
| `portfolioImport` | Any new/reloaded session                                   | Render Source stage only                                 |
| `invalid`         | Any                                                        | Replace to `/watchlist`, announce generic bounded notice |

Replacement, not push, prevents a Back loop. Public notices do not include raw IDs, paths,
provider bodies, stacks, or local filesystem details.

## Entity: WorkspaceSession

```text
WorkspaceSession {
  route: WorkspaceRoute
  previousFocus: FocusTarget | null
  pendingNotice: WorkspaceNotice | null
  dirtyDraft: DirtyDraft | null
  overlay: OverlayState | null
  viewport: ViewportState
}
```

### Invariants

- Route-derived selection is the sole durable asset/position selection.
- Changing routes never performs a mutation.
- A confirmation/result is not reconstructed from history.
- Only one blocking overlay is active at a time.
- `previousFocus` is an element reference or stable selector, never private data.
- A route fallback clears only invalid selection; it does not clear unrelated feature data.

## Entity: ViewportState

```text
ViewportState =
  | { kind: "measuring" }
  | { kind: "unsupportedInitial"; width: number; height: number }
  | { kind: "supported"; width: number; height: number }
  | {
      kind: "unsupportedTransition";
      width: number;
      height: number;
      focusReturn: FocusTarget | null;
    }
```

### State transitions

```text
server/initial client -> measuring -> neutral non-private status, no feature controller
measuring below minimum -> unsupportedInitial -> notice only
measuring supported     -> supported -> mount workspace/controllers
supported -> below    -> unsupportedTransition -> workspace remains mounted + inert
unsupportedTransition -> supported -> remove inert + restore focus
unsupportedInitial -> supported -> mount workspace normally
```

Minimum is width `>=1280` and height `>=720` CSS pixels. Viewport transitions do not issue an
API request or mutation and do not clear a draft, import source, dialog, or controller cache.
The `measuring` state contains no private values and prevents feature fetch effects from mounting.

## Entity: DirtyDraft

```text
DirtyDraft {
  kind: "ledger" | "thesis" | "target" | "settings" | "importSource"
  sourceVersion: ETag | null
  status: "clean" | "dirty" | "submitting" | "conflict"
  intendedNavigation: SafeLocalHref | HistoryBack | null
  historyGuard: {
    pairId: string
    appIndex: number
    state: "active" | "staying" | "discarding" | "retired"
  } | null
}
```

### Navigation transitions

```text
dirty + link/Back -> prompt
prompt + Stay     -> remain on current URL, keep draft, restore editor focus
prompt + Discard  -> clear draft, perform intended navigation, perform no save
dirty + reload    -> native beforeunload prompt
successful save   -> clean, then navigation may proceed
```

When Back is involved, the current entry is tagged as a guard base and a same-URL guard top is
pushed only after the draft becomes dirty. Both share `pairId`; all app-owned entries have a
monotonic `appIndex` so traversal direction is known. The first Back lands on the base without a
route change. Stay returns to the top; Discard performs one suppressed second Back. The History
API cannot delete entries, so save/clean close retires the pair. Later traversal automatically
skips its matching partner in the direction of travel, making the pair one logical workspace
entry. Reentrancy guards prevent observable duplicate routes, requests, prompt loops, or mutation
replay, including after in-app navigation and Back/Forward.

### Version conflict

On `412`/source-version conflict, preserve all draft fields and source version, set `conflict`,
and expose:

- **Reload latest**: discard only after explicit approval, refetch, reinitialize editor.
- **Keep editing**: keep draft visible; no automatic retry or overwrite.
- **Cancel/close**: follows the ordinary dirty-close rule.

## Entity: OverlayState

```text
OverlayState =
  | { kind: "drawer"; editor: EditorKind; dirty: boolean; busy: boolean }
  | { kind: "confirmation"; action: DestructiveAction; busy: boolean }
  | { kind: "search"; query: string; busy: boolean }
  | { kind: "settings"; dirty: boolean; busy: boolean }
  | { kind: "dataSafety"; stage: BackupRestoreStage; busy: boolean }
```

### Invariants

- Initial focus targets the title/first meaningful field or least-destructive confirmation action.
- Busy state prevents double submission and disables only conflicting controls.
- Blocking confirmation does not close by outside click; Escape follows its explicit policy.
- Dirty drawers/settings invoke Stay/Discard before closing.
- Inline field errors remain attached to fields; bounded server errors appear in the overlay.
- Success is announced in a polite live region before focus returns to the invoker.
- Closing an overlay does not mutate the URL.

## Entity: ImportWorkflowState

```text
ImportWorkflowState =
  | { stage: "source"; source: CsvSourceDraft | null; dirty: boolean }
  | { stage: "preview"; exactSource: ExactCsv; claim: PreviewClaim; decisions: Decisions }
  | { stage: "confirm"; exactSource: ExactCsv; claim: PreviewClaim; decisions: Decisions }
  | { stage: "submitting"; requestKey: IdempotencyKey }
  | { stage: "result"; result: ImportResult }
```

### Persistence prohibition

Only the route `/portfolio/import` persists. The following never enter URL state, history state,
`localStorage`, `sessionStorage`, Cache Storage, IndexedDB, cookies, or logs:

- CSV text or bytes;
- file name/path beyond ordinary in-memory display metadata;
- preview token, checksum/digest, signed decisions, or current-state claim;
- reset acknowledgment or confirmation state;
- result payload containing imported position details.

Reload/direct entry/invalid history state creates `{ stage: "source" }` and explains that the
previous preview cannot be restored safely. Confirmation always reuses the exact in-memory source
and existing server revalidation contract.

## Entity: AsyncRegionState<T>

```text
AsyncRegionState<T> =
  | { kind: "initialLoading" }
  | { kind: "refreshing"; data: T; provenance: ProvenanceView }
  | { kind: "empty" }
  | { kind: "success"; data: T; provenance?: ProvenanceView }
  | { kind: "partial"; data: Partial<T>; provenance?: ProvenanceView; issue: SafeIssue }
  | { kind: "stale"; data: T; provenance: ProvenanceView; issue?: SafeIssue }
  | { kind: "recoverableError"; data?: T; issue: SafeIssue }
  | { kind: "blockingError"; issue: SafeIssue }
  | { kind: "unavailable"; reason: SafeIssue }
  | { kind: "notApplicable"; reason: SafeIssue }
```

Not every region uses every variant, but it must never collapse stale/unavailable/error to an
empty success state. Refresh keeps the last valid value and provenance. Conflicting mutation or
refresh buttons may be disabled; unrelated local workflows remain usable.

## Entity: ProvenanceView

Presentation projection of existing provider/cache metadata:

```text
ProvenanceView {
  sourceLabel: string
  sourceObservedAt: AbsoluteTimestamp | null
  retrievedAt: AbsoluteTimestamp | null
  lastSuccessAt: AbsoluteTimestamp | null
  session: MarketSession | null
  freshness: "fresh" | "delayed" | "stale" | "offline" | "unavailable"
  sourceClass: "provider" | "persistedLocalCache" | "fixture" | "user"
}
```

### Visibility rules

- Source label, source observation, and freshness are always visible in the relevant row/header.
- Session is visible where applicable.
- Last success is inline when stale/offline; otherwise it is available in a labelled disclosure.
- Saved timezone controls visible formatting; an accessible full absolute timestamp remains.
- Fixture provenance is explicit and never styled or worded as live.
- `null`/unavailable remains unavailable and never formats as numeric zero.

## Entity: DesktopTableView<Row>

```text
DesktopTableView<Row> {
  caption: string
  columns: TableColumn<Row>[]
  rows: Row[]
  sort: SortState | null
  innerScroll: boolean
  pinnedIdentity: boolean
  pinnedActions: boolean
}
```

### Invariants

- Native table semantics are the default.
- Headers own column names and `aria-sort`; sort action is a real button.
- Identity navigation is a real link; actions are separate buttons, not a clickable row.
- Truncated visual text exposes its complete value on focus or in an accessible description.
- Inner scrolling has a label and preserves reachable identity/actions.
- Reorder provides explicit Up/Down keyboard actions in addition to pointer behavior.
- Numeric display uses tabular figures and right alignment, but no display value is reused for
  authoritative arithmetic or mutation payload construction.

## Entity: LegacyPwaCleanupState

```text
LegacyPwaCleanupState =
  | { kind: "notSupported" }
  | { kind: "checking" }
  | { kind: "nothingToDo" }
  | { kind: "cleaned"; registrations: number; caches: number }
  | { kind: "reloadRequired" }
  | { kind: "failed"; retryable: true; message: SafeIssue }
```

### Eligible registration predicate

All conditions must hold:

1. registration scope equals `new URL("/", location.origin).href`;
2. at least one installing/waiting/active worker exists;
3. every worker selected for identity comparison uses a script URL equal to
   `new URL("/sw.js", location.origin).href`;
4. no unrelated registration is unregistered as a side effect.

At least one worker slot must be present, and every present worker slot must exactly match
`/sw.js`. A root registration with any different installing, waiting, or active script identity
is preserved. This conservative rule protects unrelated root workers and mixed update states.

### Eligible cache predicate

`cacheName.startsWith("raz-public-")`. No other cache key is eligible. Cleanup does not access
cache entries, `localStorage`, unrelated `sessionStorage`, IndexedDB, cookies, or application data.

### Reload guard

After successful unregister/delete, if `navigator.serviceWorker.controller` still exactly names
`/sw.js`, the client may set one narrow session guard and perform `location.replace(location.href)`.
If the guard is already set, it reports bounded manual-reload guidance instead of looping. The
guard is cleared after a load that is not controlled by the legacy worker.

## Existing authoritative models preserved

The following remain defined by feature `001` and current source/contracts:

- `Asset`, `WatchlistMembership`, `MarketSnapshot`, cache/freshness metadata;
- `LedgerEvent` and stable `(effectiveAt, eventOrder)` projection;
- `PositionProjection`, native currency summaries, sourced FX conversion;
- thesis, personal target, provider analyst fact;
- CSV preview claim/decision/result and reset semantics;
- backup manifest/preview/restore contract;
- preferences and read-only AI context.

No field, relation, validation rule, or lifecycle transition in those models is changed by this
feature.
