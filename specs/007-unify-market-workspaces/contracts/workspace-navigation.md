# UI Contract: Unified Workspace Navigation

## Route-to-context mapping

| Location                     | Current navigator item                             | Right canvas                                                               | Entry/fallback behavior                                           |
| ---------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `/watchlist` with members    | None during bounded load, then first manual member | Entry state, then selected asset research                                  | Replace with `/watchlist/<first-id>`; no redundant history entry. |
| `/watchlist` empty           | None                                               | Compact empty/search state with truthful provider/local status             | Stay on `/watchlist`.                                             |
| `/watchlist/<id>` member     | Matching Watchlist link                            | Asset research plus membership/remove state                                | Direct link and reload restore both groups and detail.            |
| `/watchlist/<id>` non-member | No row falsely current                             | Asset research plus Add to Watchlist state                                 | Valid for search/direct link/removal; no automatic mutation.      |
| `/portfolio`                 | Portfolio Overview link                            | Aggregate/native/FX/holdings overview                                      | Default Portfolio context.                                        |
| `/portfolio/<id>` current    | Matching position link                             | Position metrics, market evidence, ledger, thesis, targets, provider facts | Direct link and reload restore both groups and detail.            |
| `/portfolio/import`          | Unified navigator absent                           | Existing dedicated import workflow                                         | Import draft/confirmation contract remains unchanged.             |

Root and syntactically invalid paths retain the existing canonical Watchlist fallback. Unresolvable assets replace to `/watchlist`; closed/missing positions replace to `/portfolio`. Recovery is announced without a raw ID, stack, local path, note, request detail, or provider payload.

## Navigator structure

- One complementary market navigator contains two uniquely labelled `nav` landmarks: `Portfolio navigation` and `Watchlist navigation`.
- Each group has a visible heading and an independently labelled scrolling list region.
- Portfolio order is Overview followed by current positions in the existing portfolio projection order.
- Watchlist defaults to manual membership order; an explicit symbol sort is presentation-only.
- Row destinations are real same-origin links. The matching route link uses `aria-current="page"`; non-current links omit it.
- Focus and current selection have different visible treatments. Navigation does not force focus into the refreshed detail.
- The right canvas is a labelled region whose busy/loading announcement names the requested symbol when known.

## Actions and concurrency

- Find Asset and Refresh are in the Watchlist group header.
- Sort and Manage order are explicit modes; move controls exist only in manual order.
- Move, remove, refresh, and add keep their current bounded requests, content types, ETags, conflict handling, and announcements.
- While one reorder is pending, all order controls are disabled. A conflict reloads latest membership and preserves the active route when still valid.
- Removing the currently researched member keeps the route/detail and changes membership to non-member after confirmed success.
- Adding the current non-member revalidates the Watchlist and marks its newly present row current without pushing a new route.
- Portfolio rows expose no browser-computed financial action. Position mutation controls stay in the detail canvas.

## History and dirty drafts

- Pointer activation, Enter activation, browser Back/Forward, reload, and direct open all use canonical routes.
- Modified click and normal link affordances remain available where the framework/browser supports them.
- Because navigator items are anchors, the existing dirty-navigation provider intercepts context changes while a protected editor is dirty.
- Ledger, thesis, and target editors participate in the same route-level guard; closing-only protection is insufficient once navigation stays visible beside them.
- Programmatic research navigation from global search must use the guarded workspace-navigation path or be unavailable while another protected draft owns navigation; direct `router.push` must not bypass a dirty draft.
- Stay restores focus to the editor target and leaves route/current row unchanged.
- Discard retires the protected history pair and performs exactly the requested link or Back transition.
- Automatic first-member selection uses replace; explicit operator selection uses push.

## Resource coordination

- Mount exactly one Watchlist snapshot subscription and one Portfolio snapshot subscription in the shared frame.
- Do not start chart/news/detail requests for navigator rows.
- A research refresh revalidates matching research resources plus visible Watchlist and Portfolio snapshots when their quote projections may change.
- A Watchlist refresh revalidates Watchlist plus the active matching research/position and Portfolio snapshot.
- A ledger mutation retains its existing position, Portfolio, and Watchlist invalidation and also refreshes the visible ledger/planning owner as applicable.
- Matching prior data may remain visible during refresh; data with a different embedded asset ID may not.

## Keyboard acceptance

1. Tab reaches Portfolio Overview, position links, Watchlist controls, Watchlist links, and row actions in logical order.
2. Enter on a link changes only the right context while both navigation groups remain mounted.
3. Visible focus never depends on color and remains distinct from current selection.
4. Manage-order buttons expose bounded labels such as `Move MSFT up`, `Move MSFT down`, and `Remove MSFT from Watchlist`.
5. Loading/refresh/success/conflict/removal/fallback changes are announced through existing polite or alert regions without moving focus unnecessarily.
