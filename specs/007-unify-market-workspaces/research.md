# Research: Unified Market Workspaces

## Decision 1: Mount one market frame inside the existing persistent workspace layout

**Decision**: `WorkspaceChrome` will keep its current application shell and wrap only the four primary market contexts in one client `MarketWorkspaceFrame`. The frame stays the same mounted component while its page child changes between Watchlist research, Portfolio Overview, and current position; the dedicated Import route renders outside the frame.

**Rationale**: Current Next.js documentation states that shared layouts preserve state, remain interactive, and do not rerender during navigation. The existing `(workspace)` layout already owns the correct persistent boundary, so a route-aware child frame can retain list scroll, sort, busy state, and resource subscriptions without moving public URLs. See [Next.js: Layouts and Pages](https://nextjs.org/docs/app/getting-started/layouts-and-pages).

**Alternatives considered**:

- Move Watchlist and Portfolio into a new route group layout: technically valid, but it churns route files and complicates excluding `/portfolio/import` for no additional behavior.
- Render a separate master list inside each page: visually similar but it remounts on cross-route navigation and duplicates resource/action ownership.
- Enable Cache Components solely for preserved page state: unnecessary configuration and semantic expansion; the shared layout solves the actual requirement.

## Decision 2: Keep selection in canonical routes and use ordinary navigation links

**Decision**: `/watchlist/<asset-id>`, `/portfolio`, and `/portfolio/<asset-id>` remain the canonical active contexts. Compact rows are ordinary links inside two uniquely labelled navigation landmarks; the current route link uses `aria-current="page"`. Focus styling and current-selection styling are visibly distinct. Optional arrow-key conveniences may move focus, but Tab and link activation remain sufficient.

**Rationale**: Links preserve direct open, reload, browser Back/Forward, modified-click behavior, and the existing document-level dirty-navigation interception. W3C guidance identifies `nav` as the landmark for groups of navigation links and `aria-current` as the state for the current item in a related set. See [W3C Navigation Landmark Example](https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/examples/navigation.html), [W3C ARIA26](https://www.w3.org/WAI/WCAG21/Techniques/aria/ARIA26), and [W3C Keyboard Interface guidance](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/).

**Alternatives considered**:

- A single-select listbox with `aria-selected`: rejected because these choices navigate addressable application locations rather than select a form value; it would require composite focus management and obscure ordinary link behavior.
- Local React selection with an unchanged URL: rejected because reload, direct links, history, and dirty-draft handling would become ambiguous.
- Move focus into the detail heading after every selection: rejected because it would make scanning several rows slow and lose the operator's navigator position; focus remains on the activated link while the detail region announces bounded state changes.

## Decision 3: Always show both groups with bounded independent scrolling

**Decision**: The left pane always contains a Portfolio group and a Watchlist group. Its reviewed width is automatic—`clamp(296px, 22vw, 344px)`—rather than user-resizable. Each group has a visible heading, compact controls, and its own bounded row scroller so one long list cannot push the other group out of view.

**Rationale**: This directly implements the user's clarified combined-navigation model. At 1280px, after shell insets and a 12px gap, it leaves roughly 940px for substantive detail; at wider viewports the navigator grows modestly while most new space goes to charts, facts, audit, and planning. Independent group scrolling guarantees both groups remain present even near the existing 500-item Watchlist bound.

**Alternatives considered**:

- One unbounded page scroller: a long Watchlist would hide Portfolio and recreate backtracking.
- Equal fixed-height groups: wastes space when one group is short; the implementation uses content-aware bounds with Watchlist consuming remaining height.
- A persisted draggable splitter: useful in some tools but adds a preference, handle, reset, bounds, and testing surface without being requested; reviewed automatic geometry better protects the minimum viewport.
- Collapsing the inactive group: conflicts with the explicit answer that both sections should always be shown.

## Decision 4: Use compact evidence rows, not miniature tables or sparklines

**Decision**: Portfolio Overview shows base aggregate value, directional daily state, and completeness. Position rows show symbol/name, native market value, unrealized direction/percent, currency, and concise freshness. Watchlist rows show symbol/name, native last price, regular direction/percent, and concise freshness. Full timestamps, session, source, and all other values remain in the right canvas. Watchlist management uses a deliberate manage-order mode for move/remove actions rather than permanently consuming every row with controls.

**Rationale**: The existing Watchlist DTO contains quote evidence but no history series; the Portfolio DTO contains server-projected native results and quote evidence. These subsets support fast scanning without new data or client financial calculations. Explicit text/icons preserve meaning when color is unavailable.

**Alternatives considered**:

- Reuse the current wide `DataTable` in a 300px pane: its columns, horizontal rail, and lack of selected-link semantics are incompatible with a master navigator.
- Per-row sparklines: rejected because they would require up to one chart series request per row or a new aggregate API/cache contract, expanding provider load and scope.
- Browser-computed position weights or cross-currency rankings: rejected because per-position sourced conversion values are not in the current contract and unlike currencies must not be combined implicitly.
- Always-visible move/up/down/remove buttons: too much row chrome; manage-order mode keeps actions explicit and keyboard reachable.

## Decision 5: Reuse the two existing snapshots and active detail resources

**Decision**: The frame shares the existing `/api/v1/watchlist` and `/api/v1/portfolio` SWR snapshots with the navigator and overview. Only the active research or position controllers load detail/chart/news/ledger/planning resources. Refresh and mutation completions explicitly revalidate every visible affected snapshot; prior SWR data is adopted only when its embedded asset ID matches the route ID.

**Rationale**: Existing APIs already provide every required field and concurrency token. A shared UI context prevents competing action state while SWR retains one cache entry per existing key. The ID guard prevents `keepPreviousData` from briefly labeling asset A's payload as asset B after rapid navigation. Explicit invalidation keeps a refreshed quote or ledger mutation consistent in both groups and the right canvas.

**Alternatives considered**:

- New combined market-workspace API: duplicates portfolio/watchlist projections, creates a new contract, and couples independent refresh schedules.
- Fetch detail for every row: creates provider/cache pressure and violates the active-detail-only performance goal.
- Display previous data during a route change without an identity guard: rejected as an honesty/correctness failure.
- Broadly revalidate every `/api/v1` key: safe but wasteful; invalidate only Watchlist, Portfolio, and the active asset/position keys affected by the operation.

## Decision 6: Preserve valid non-member research and deterministic invalid fallback

**Decision**: A valid `/watchlist/<asset-id>` remains researchable even when the asset is not a Watchlist member. No row falsely becomes current; the detail header states membership and offers Add to Watchlist. Removing the selected member keeps its valid research visible in that non-member state. An unresolvable asset falls through `/watchlist` and selects the first manual-order member when available; a closed/missing position falls through `/portfolio` Overview.

**Rationale**: Search already opens research without adding membership, and research navigation must stay non-mutating. Keeping valid research after removal prevents an unexpected context jump and supplies a clear reversal action. Invalid resources still need bounded, announced recovery.

**Alternatives considered**:

- Force every researched asset into the Watchlist: violates the existing separation between navigation and mutation.
- Select a different row immediately after removal: discards useful current research even though the asset remains valid.
- Leave an invalid detail pane in place: creates a dead context and risks raw-identifier/error leakage.

## Decision 7: Recompose existing detail evidence for the narrower canvas

**Decision**: Asset research uses a flexible chart-plus-facts grid with a 360px minimum embedded chart and evidence panels below. Portfolio Overview reflows aggregate metrics before allowing contained table overflow. Current position uses a dense two-column audit/intelligence region at the minimum viewport, rendering its already-loaded quote/chart/facts alongside ledger, thesis, targets, and analyst evidence; wider screens expand those substantive columns.

**Rationale**: The current research grid requires roughly 1000px before outer padding, more than the new right canvas at 1280. The chart already observes container resize, and `PositionWorkspace` already invokes the research controller even though it currently renders only analyst facts. Recomposition therefore improves density without a new provider request or calculation.

**Alternatives considered**:

- Keep the 480px chart and 680px hard minimum: recreates whole-page overflow.
- Hide major regions behind tabs: reduces simultaneous desktop evidence and conflicts with the requested terminal-like workspace.
- Add portfolio-history charts: no existing authoritative time-series contract exists; fabricating or deriving one is outside scope.

## Decision 8: Verification uses one deterministic functional matrix plus distinct visual review

**Decision**: Extend the existing component and production Playwright owners, keep the deterministic inventory within 300 cases/60 files and the production browser count at 14, run the development-runtime smoke because shared client composition changes, and use the in-app Browser only for a wider visual hierarchy/theme inspection that the fixed 1280 Playwright project does not cover. Run the production build exactly once through the Playwright wrapper instead of also invoking the aggregate verification script.

**Rationale**: This gives durable route/selection/mutation evidence and direct visual evidence for the user's wider-screen density goal without running two copies of the same mutation matrix. Domain, API, migration, import, backup, and provider contracts do not change and do not need ceremonial new tests.

**Alternatives considered**:

- Add a second wide Playwright project: duplicates the entire production suite and violates the lean browser policy.
- Rely on a production build alone: does not cover Turbopack development composition or interactive layout.
- Run live Yahoo acceptance: nondeterministic and unnecessary; fixture evidence remains visibly synthetic.
- Run `npm run verify` before `npm run test:e2e`: both own a production build, so that would duplicate an unchanged gate.
