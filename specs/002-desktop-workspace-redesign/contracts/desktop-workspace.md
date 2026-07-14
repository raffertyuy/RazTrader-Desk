# Desktop Workspace Interaction Contract

**Feature**: `002-desktop-workspace-redesign`  
**Version**: 1.0.0  
**Date**: 2026-07-14  
**Contract type**: Presentation, navigation, accessibility, and browser-state behavior

## 1. Purpose and boundaries

This contract defines observable behavior for the replacement desktop UI. It does not change an
HTTP endpoint, database schema, financial rule, provider boundary, CSV grammar, backup format,
preference format, or AI-context contract.

All existing financial and safety invariants remain binding:

- Ledger events are the source of truth and are fully reprojected in stable order.
- Authoritative decimals remain validated strings/domain values.
- Snapshot, oversell, downstream-invalidity, FX, import, restore, and provenance semantics are
  unchanged.
- Yahoo access remains server-only behind `MarketDataProvider`.
- The product remains local-first, informational-only, single-user, and non-trading.

## 2. Supported viewport state machine

### 2.1 Boundaries

| State              | Width    | Height  | Observable UI                   |
| ------------------ | -------- | ------- | ------------------------------- |
| Supported minimum  | `>=1280` | `>=720` | Complete desktop workspace      |
| Unsupported width  | `<1280`  | Any     | Desktop-required notice         |
| Unsupported height | Any      | `<720`  | Desktop-required notice         |
| Optimized          | `>=1440` | `>=900` | Target density and chart height |

All values are CSS pixels at the browser's current zoom.

### 2.2 Initial load below minimum

- Server output and the first client render expose a neutral **Preparing desktop workspace**
  measuring state with no private value; feature controllers and their request effects are not
  mounted until the viewport is measured.
- Render one `main` containing the heading **Desktop workspace required** and the exact minimum.
- Do not render private portfolio/watchlist values behind or adjacent to the notice.
- Do not create mobile navigation or offer a claim that narrow operation is supported.
- The ordinary route remains intact so resizing to a supported viewport can continue there.

### 2.3 Crossing below minimum after mount

- Keep the workspace mounted and retain drafts/controllers.
- Apply `inert` and `aria-hidden` to the workspace content while the guard is active.
- Move focus to the guard heading or dialog container.
- Do not issue a fetch, mutation, save, reset, import confirmation, or restore confirmation.
- On restoration, dismiss the guard, remove `inert`, and restore focus to the previously focused
  element when it still exists; otherwise focus the workspace heading.

## 3. Shell and layout tokens

### 3.1 Persistent shell regions

```text
┌──────────────────┬──────────────────────────────────────────────────────────┐
│ Navigation rail  │ Command bar                                              │
│                  ├──────────────────────────────────────────────────────────┤
│ Watchlist        │ Workspace canvas                                         │
│ Portfolio        │                                                          │
│ Utilities        │                                                          │
│                  ├──────────────────────────────────────────────────────────┤
│                  │ Local/provider/disclaimer status strip                   │
└──────────────────┴──────────────────────────────────────────────────────────┘
```

| Token                                        | Contract value                                                   |
| -------------------------------------------- | ---------------------------------------------------------------- |
| Navigation rail                              | 216px fixed                                                      |
| Command bar                                  | 52px                                                             |
| Status strip                                 | 28px                                                             |
| Workspace inset                              | 16px                                                             |
| Section gap / compact gap                    | 16px / 8px                                                       |
| Toolbar / table header                       | 48px / 36px                                                      |
| Compact / two-line table row                 | 44px / maximum 52px                                              |
| Compact / standard control                   | 32px / 36px                                                      |
| Research split at minimum                    | chart `>=680px`, facts 304px, gap 16px                           |
| Position split at minimum                    | ledger `>=640px`, planning 336px, gap 16px                       |
| Import step rail                             | 184px                                                            |
| Chart plot                                   | `>=640px` wide and `>=360px` high; target 480px high at 1440x900 |
| Editor drawer                                | preferred 440px; range 400–480px                                 |
| Confirmation dialog                          | 480px                                                            |
| Data-safety dialog                           | 640–720px                                                        |
| Overlay max height                           | viewport height minus 64px, internally scrollable body           |
| Identity / numeric / status / action columns | 200–240 / `>=104` / `>=176` / 96px                               |
| Table/body / metadata / action type          | 13/20 / 12/16 / 14/20px                                          |
| Section / page title                         | 18/24 / 24/30px                                                  |
| Radii                                        | controls 4px, panels 6px, overlays 8px                           |

The rail and status strip remain visible on every product route. There is no dashboard, mobile
menu, bottom navigation, touch-first alternative, or card-stack fallback.

### 3.2 Visual language

- Graphite/navy shell; warm off-white light canvas; charcoal dark canvas.
- Copper/amber interactive accent; green/red reserved for semantic financial meaning and always
  paired with a sign, arrow, icon, or text.
- One-pixel dividers; shadows only for overlays; no gradients, glass, giant pills, or decorative
  finance imagery.
- Tabular numerals for quantities, prices, rates, bases, results, and timestamps.
- Reduced-motion preference removes non-essential transitions and chart animation.

## 4. Route and history contract

| URL                    | Selection source | Reload/direct link                                           | Invalid/deleted result                                                    | History                                  |
| ---------------------- | ---------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------- | ---------------------------------------- |
| `/`                    | None             | Replace to `/watchlist`                                      | N/A                                                                       | No loop entry                            |
| `/watchlist`           | None             | Watchlist grid                                               | N/A                                                                       | Primary destination entry                |
| `/watchlist/[assetId]` | Path             | Restore any valid resolved asset without changing membership | Replace to `/watchlist` only when missing/inaccessible + announced notice | Selection pushes; invalid replaces       |
| `/portfolio`           | None             | Portfolio grid                                               | N/A                                                                       | Primary destination entry                |
| `/portfolio/[assetId]` | Path             | Restore current position                                     | Replace to `/portfolio` + announced notice                                | Selection pushes; invalid replaces       |
| `/portfolio/import`    | None             | Source stage only                                            | Ephemeral stage resets to Source + explanation                            | Route only; stage does not enter history |

### 4.1 Public fallback messages

Fallback text is bounded and generic, for example:

- “That Watchlist asset is no longer available. The Watchlist has been restored.”
- “That current position is no longer available. The Portfolio has been restored.”
- “The previous import preview could not be restored safely. Choose the source again.”

Do not expose a raw identifier, raw path, provider body, stack, request header, note, token, or
local path.

### 4.2 Dirty navigation

In-app links and Back intercept a dirty ledger, thesis, target, settings, or import-source draft.
The prompt has:

- **Stay**: default/least destructive; retains route, draft, overlay, and editor focus.
- **Discard and leave**: clears the draft, performs no save, then completes the intended
  navigation.

Reload/tab close uses the native `beforeunload` mechanism. Browser Forward after Stay must not
skip or duplicate entries. After successful save, the intended navigation may proceed normally.

Browser Back uses a tagged same-URL history pair created when a draft first becomes dirty:

1. the current entry is tagged as the guard base and a guard top with the same pair ID is pushed;
2. the first Back lands only on the base, so the route and editor remain mounted;
3. **Stay** performs one guarded Forward to the top and returns editor focus;
4. **Discard and leave** clears the draft and performs one guarded second Back;
5. save or clean close retires the pair; it does not claim to physically delete a History entry;
6. monotonic app entry indices identify direction, and later Back/Forward automatically skips the
   matching retired base/top partner so the pair is one logical route entry;
7. suppression/reentrancy state prevents an observable duplicate route, extra request, prompt,
   Forward loop, or mutation replay after save, clean close, discard, or in-app navigation.

The implementation does not depend on a framework-private or unsupported navigation blocker.

### 4.3 Prohibited durable state

Never put any of these into a URL, history state, browser persistence, telemetry, or public log:

- CSV text/bytes or private notes;
- preview/restore token, checksum/digest, signed decisions, current-state claim;
- destructive approval, reset acknowledgment, or completed result authority;
- idempotency key or mutation request body;
- unsaved ledger/thesis/target/settings content.

## 5. Workspace composition

### 5.1 Watchlist

- Full-width toolbar and comparison table.
- Columns: identity, market/exchange, native currency, last available price, regular movement,
  applicable extended movement, session, source observation, freshness, and actions.
- At 1440x900 the toolbar and header consume at most 96px so ten 44px deterministic rows are
  visible together.
- Reorder offers pointer affordance plus labelled Move up/Move down actions.
- Row identity is a link to research; actions remain separate buttons.

### 5.2 Global asset search

- Results show symbol/name, exchange, asset type, and currency before action.
- **Open research** is navigation-only and does not create membership or a position.
- A valid resolved provider candidate may open research as a non-member.
- **Add to Watchlist** is a separate explicit mutation.
- No search action creates a ledger event, snapshot, trade, or position.
- Provider candidates and existing assets are visibly distinguished without implying live data.

### 5.3 Asset research

- Quote/provenance strip is first.
- Dominant chart and controls occupy the center; 304px facts rail remains visible at minimum.
- Lower regions retain dividend history, analyst targets, earnings, and news.
- Chart exposes range, interval, indicators, volume, crosshair, tooltip, axes, zoom, pan,
  insufficient-history explanation, keyboard latest point, and tabular alternative.
- Section failures are independent; one failed capability does not erase other valid data.

### 5.4 Portfolio

- Compact aggregate strip with base aggregate status.
- Authoritative native-currency subtotals remain visible and are not visually subordinated to an
  incomplete converted total.
- FX disclosure includes pair, direction, rate, source time, freshness, and incomplete state.
- Position table includes quantity, average cost, price, basis, market value, realized and
  unrealized result, currency, freshness, and actions.
- At 1440x900, summary + toolbar + header consume at most 300px so eight 44px deterministic rows
  remain visible.

### 5.5 Position workspace

- Position header/metrics remains visible above the ledger/planning split.
- Ledger is primary and shows stable order plus projected-after-event audit values.
- Planning shows thesis and personal targets, visually distinct from provider analyst facts.
- Provider analyst facts are loaded through the existing asset-detail boundary and remain
  visually/source-distinct; the position projection is not extended or treated as their source.
- Create/edit uses a right drawer; delete/reset uses blocking confirmation.
- No table/form computes authoritative balance, cost basis, or result.

### 5.6 Import

- Dedicated route with 184px step rail and remaining full-width source/preview canvas.
- Source → Preview → Confirm → Result are visible workflow concepts, but only Source is reloadable.
- Preview contains normalized values, row/field issues, decision controls, note preview, counts,
  warnings, frozen identity, and sticky actions.
- Exact original source and server preview authority stay in memory.
- Confirmation revalidates exact content and current state through the unchanged API and applies
  one immediate transaction.
- Invalid/changed preview, drift, oversell, downstream invalidity, or server error leaves state
  unchanged and offers a safe path back to Source/Preview.

### 5.7 Settings and data safety

- Settings is a compact desktop drawer retaining theme, base currency, timezone, and refresh
  preferences with ETag conflict behavior.
- Backup/restore uses a focused data-safety dialog with version/checksum/count preview, explicit
  whole-dataset replacement acknowledgment, safety-copy explanation, safe errors, and focus
  return.
- The compact status strip exposes local/provider state and informational-only disclaimer; full
  details are reachable through a labelled notice/disclosure.

## 6. Table contract

1. Use `<table>`, `<caption>` (visible or screen-reader), `<thead>`, `<tbody>`, and scoped headers.
2. Use `aria-sort` on the active sortable header and a real button to change sort.
3. Never make the entire `<tr>` an interactive element containing nested controls.
4. Identity navigation is a link; menu/reorder/refresh/delete actions are buttons.
5. Label every inner scroll region; page-level horizontal overflow is forbidden.
6. Pin identity and action columns where the table is wider than its viewport.
7. A visually truncated name/value exposes the full value on focus or via accessible description.
8. Empty/loading/error rows span the table columns and preserve the caption/header context.
9. Numeric columns are right aligned with tabular figures; missing is an em dash plus accessible
   “Unavailable”, never numeric zero.
10. Reordering provides explicit keyboard actions and announces the resulting position.

## 7. Overlay and action contract

### 7.1 Editor drawer

- Uses a labelled dialog/drawer with title and visible retained resource context.
- Initial focus enters the first invalid field, otherwise first meaningful editable field.
- Escape/outside click closes only when clean; dirty close invokes Stay/Discard.
- Submit enters one busy state, prevents duplicate submit, and leaves unrelated navigation inert
  only when required by the mutation.
- Field errors remain inline; bounded server/concurrency error appears near the form summary.
- Success is announced; drawer closes; focus returns to the invoking control or stable fallback.

### 7.2 Blocking confirmation

- Used for ledger delete, reset, and whole-dataset restore.
- Initial focus is the least destructive action.
- Outside click never approves or ambiguously closes it.
- Exact impact is described without exposing private notes or raw request data.
- One confirmation produces at most one mutation; busy state prevents double-submit.
- Cancel returns focus to the invoker and changes no state.

### 7.3 Concurrency conflict

- Preserve the complete user draft.
- Explain that the underlying record changed.
- **Reload latest** requires explicit draft discard, refetches, then resets source version.
- **Keep editing** keeps the draft and does not retry automatically.
- Never auto-overwrite, merge financial fields heuristically, or silently discard.

## 8. Async, degraded, and provenance matrix

| Region state      | Existing data visible? | Actions                             | Required communication                      |
| ----------------- | ---------------------- | ----------------------------------- | ------------------------------------------- |
| Initial loading   | No                     | Non-conflicting navigation remains  | Named loading state                         |
| Refreshing        | Yes                    | Disable duplicate refresh only      | “Refreshing” + prior provenance             |
| Empty             | N/A                    | Add/import action when applicable   | Intentional empty explanation               |
| Success           | Yes                    | Normal                              | Source/freshness where applicable           |
| Partial/stale     | Last valid/partial     | Local work remains; retry available | Issue + source + observation + last success |
| Recoverable error | Prior data if valid    | Retry; unrelated actions remain     | Bounded safe error                          |
| Blocking error    | No valid region data   | Retry/return                        | Named bounded error and recovery            |
| Unavailable       | No value               | Context-dependent                   | Explicit “Unavailable”, never zero          |
| Not applicable    | No value               | Context-dependent                   | Explicit reason                             |

Provenance visibility:

- Inline row/header: source label, source observation, freshness.
- Where applicable: market session.
- Stale/offline: last-success inline.
- Fresh: last-success in a labelled details disclosure.
- Timestamp presentation follows the saved timezone and exposes a full absolute value to
  assistive technology.

Provider outage keeps the browser/local server online. Portfolio/ledger/import/backup remain
usable; missing quotes and FX stay unavailable/incomplete. Browser offline and server-unreachable
operation have no application offline shell.

## 9. Keyboard and assistive-technology map

| Surface          | Required behavior                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------------------- |
| Shell            | Skip link; landmark names; active route announced; logical rail → command → main → status order            |
| Table            | Tab to links/buttons; sort announced; row context included in action name; inner scroll keyboard reachable |
| Reorder          | Move up/down buttons; disabled at boundaries; new position announced                                       |
| Search           | Labelled input/results; Escape closes when safe; action names distinguish open/add                         |
| Chart            | Toolbar keyboard access; latest-point and tabular text alternative; no pointer-only fact                   |
| Drawer/dialog    | Focus containment, initial focus, Escape policy, busy state, focus return                                  |
| Dirty navigation | Stay/Discard names and destination context; Stay restores editor focus                                     |
| Viewport guard   | Focus moves to notice; workspace inert; focus returns on support restoration                               |
| Status           | Meaning not color-only; polite live announcements do not repeatedly interrupt                              |

Visible text and essential controls meet WCAG 2.2 AA contrast. Light/dark/system themes preserve
the same semantic hierarchy. Forced/reduced motion does not hide information.

## 10. Legacy PWA retirement contract

### 10.1 Removal surface

The final release has no:

- manifest route/link;
- `/sw.js` resource or new registration call;
- offline route/document;
- install/update prompt;
- background sync or queued write;
- browser-cache market fallback;
- mobile/PWA project or `test:pwa` command.

### 10.2 Exact cleanup predicate

For each registration, require:

- `registration.scope === new URL("/", location.origin).href`;
- present installing/waiting/active script identities are same-origin;
- at least one worker slot is present and every present slot is exactly
  `new URL("/sw.js", location.origin).href`;
- a registration with any different present worker identity is preserved.

For Cache Storage, delete only names where `name.startsWith("raz-public-")`.

### 10.3 Allow/deny list

| May inspect/delete                   | Must preserve and not enumerate for deletion             |
| ------------------------------------ | -------------------------------------------------------- |
| Service-worker registration metadata | SQLite/application database                              |
| Exact eligible registration          | Unrelated registrations/workers                          |
| Cache Storage key names              | Non-`raz-public-` Cache Storage                          |
| Exact `raz-public-*` caches          | Cache entries from unrelated caches                      |
| One narrow session reload guard      | Other session/local storage                              |
|                                      | IndexedDB, cookies, preferences, exports, backups, files |

### 10.4 Failure/reload

- Missing worker/cache APIs is a safe no-op.
- Individual cleanup failures are contained and leave a retryable bounded notice.
- Cleanup never broadens matching after failure.
- If exact `/sw.js` still controls the document after successful cleanup, at most one guarded
  `location.replace(location.href)` occurs before editors become interactive.
- A second controlled load does not loop; it displays manual-reload guidance.
- Operating-system shortcuts are outside browser cleanup and receive manual-removal guidance.

Final-build E2E injects deterministic Service Worker/Cache Storage API doubles before application
code so it can observe the root cleanup call while `/sw.js` remains absent. Pure unit tests own
exact matching against browser-shaped registrations; separate network assertions require
`/sw.js`, `/offline`, `/offline.html`, and the manifest route to return not-found. The production
CSP sets `worker-src 'none'` and `manifest-src 'none'`.

## 11. Performance and deterministic fixture

Reference acceptance fixture:

- 12–20 Watchlist assets across US, SG, and FX-related display contexts;
- at least eight mixed-currency positions;
- long asset name, extended-hours value, stale cached value, unavailable value, and incomplete FX;
- fixed source/retrieval times, locale, timezone, theme, and provider responses;
- unchanged checked-in import sample and exact expected accounting/import outputs.

At 1440x900 and 100% zoom:

- at least ten Watchlist rows plus toolbar are simultaneously comparable;
- at least eight position rows plus summary/toolbar are simultaneously comparable;
- cached navigation start to enabled primary control + first visible data row is `<=1s`;
- fixed Chromium scroll/select/chart interaction p95 input-to-next-paint is `<=100ms`;
- no scripting task in that sequence exceeds `200ms`.

The release-closing reference run uses Windows 11 Home x64 build 10.0.26200 on an Intel Core
i7-14650HX (16 cores/24 logical processors), 31.6 GiB RAM, WD PC SN5000S NVMe SSD, AC power and
the Windows Performance plan. It uses Node 24.18.0, Playwright 1.61.1 Chromium revision 1228, a
production loopback build, one test worker, 1440x900/DPR 1, `en-US`, `Asia/Singapore`, no
CPU/network throttling or recording, an isolated fixture database, and one unmeasured cache-
priming traversal.

Five cached navigation samples per primary workspace must each reach both the first visible data
row and enabled primary control within 1000ms. The fixed Watchlist scroll → row selection → chart
range/zoom sequence repeats 20 times; Chromium Event Timing durations use nearest-rank p95 and
must be <=100ms. A buffered Long Tasks observer spans the sample and rejects any scripting task
over 200ms. The run attaches raw samples plus detected OS, CPU, logical cores, memory, Node,
Playwright, Chromium, and power-plan metadata. Another machine is diagnostic only and cannot close
SC-012 without a newly approved reference profile.

## 12. Acceptance evidence matrix

| Contract area            | Component/unit evidence                      | Browser/visual evidence                                                           |
| ------------------------ | -------------------------------------------- | --------------------------------------------------------------------------------- |
| Viewport and focus       | Guard state machine/focus tests              | 1279x720, 1280x719, 1280x720, 1440x900, 1920x1080, 2560x1440                      |
| Routes/history           | Parser/canonicalization/controller tests     | Deep link, reload, Back/Forward, invalid/deleted replacement                      |
| Dirty/conflict           | Navigation and draft-preservation tests      | Stay/Discard, native reload, ETag conflict flows                                  |
| Watchlist/search         | Semantic columns/reorder/action tests        | Dense table, open vs add, light/dark snapshots                                    |
| Research/chart           | Chart lifecycle/table alternative tests      | Chart controls, degraded sections, research snapshot                              |
| Portfolio/ledger         | Exact DTO/overlay behavior tests             | Accounting/FX/oversell/editor/confirmation flows                                  |
| Import/restore           | Ephemeral-stage and unchanged contract tests | Exact sample, drift, rollback, restore focus, snapshots                           |
| Async/provenance         | State mapping/presentation tests             | Provider outage and unavailable/incomplete scenarios                              |
| Accessibility            | Names/focus/non-color component tests        | Keyboard, contrast, cross-browser workflows                                       |
| PWA retirement           | Exact matching/idempotency/failure tests     | Seeded legacy cleanup, unrelated state, absent resources                          |
| Performance              | Existing bounded source benchmarks           | Deterministic cached usability and interaction measures                           |
| Client security boundary | Restricted-import/source scan                | CSP `worker-src 'none'`/`manifest-src 'none'`, safe errors, no unexpected network |
