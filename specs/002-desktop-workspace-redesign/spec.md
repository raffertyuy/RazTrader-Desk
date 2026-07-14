# Feature Specification: Desktop Investor Workspace Redesign

**Feature Branch**: `002-desktop-workspace-redesign`

**Created**: 2026-07-14

**Status**: Implemented and release-verified on 2026-07-14

**Input**: User description: "Completely redo the UI/UX. Remove mobile-friendly and PWA
behavior, make the product full desktop mode, and start the UI/UX again rather than repairing
the existing presentation."

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Work in a Persistent Desktop Workspace (Priority: P1)

As the local investor, I can move between Watchlist and Portfolio in a persistent desktop
workspace whose navigation, current selection, system status, and primary actions remain visible
so I can orient myself without repeatedly returning through stacked cards or losing context.

**Why this priority**: The shell and information architecture determine every other workflow.
The redesign is not successful if it remains a wide version of the current mobile-oriented page.

**Independent Test**: At each supported desktop size, open Watchlist and Portfolio, select an
asset and a position, use browser history and reload, invoke global asset search and settings,
and verify the intended workspace and safe selection are restored without page-level overflow.

**Acceptance Scenarios**:

1. **Given** a viewport of at least 1280 by 720 CSS pixels, **When** the application opens,
   **Then** persistent primary navigation, the current workspace, provider/local status, and the
   main work area are simultaneously available without mobile navigation or page-level
   horizontal scrolling.
2. **Given** a selected asset or position, **When** the user reloads, follows a direct local
   link, or uses Back and Forward, **Then** the application restores the addressable workspace
   and valid selection without replaying any mutation or destructive action.
3. **Given** a viewport below 1280 by 720, **When** the application opens, **Then** it presents
   a clear desktop-required notice rather than a hamburger menu, bottom navigation, mobile card
   reflow, or a claim of supported mobile use.
4. **Given** a wide or high-resolution desktop, **When** the viewport grows, **Then** the table,
   chart, and detail work areas use the additional space rather than remaining inside a narrow
   marketing-page-style content cap.

---

### User Story 2 - Scan and Research the Watchlist Efficiently (Priority: P1)

As an investor, I can compare watchlist instruments in a dense data grid and open a selected
asset in a stable research workspace with its chart, facts, dividends, earnings, analyst data,
news, and provenance arranged for desktop scanning.

**Why this priority**: Watchlist comparison and selected-asset research are daily workflows that
benefit most from simultaneous context and desktop information density.

**Independent Test**: With a deterministic watchlist containing varied names, markets,
currencies, fresh/stale/missing data, and at least ten rows, compare values, sort and reorder,
refresh, add/remove an asset, then inspect every research section and degraded state by keyboard.

**Acceptance Scenarios**:

1. **Given** at least ten watchlist items at 1440 by 900, **When** the Watchlist opens, **Then**
   at least ten compact rows can be compared without browser zoom or repeated card expansion,
   with identity, price, day movement, extended movement when applicable, session, source time,
   freshness, and row actions observable.
2. **Given** manual watchlist order and alternate sorts, **When** the user reorders, sorts,
   refreshes, adds, or removes an item, **Then** those actions remain keyboard operable,
   canonical identity rules remain intact, and removing an item does not remove portfolio
   history.
3. **Given** a selected asset, **When** its research workspace opens, **Then** the quote and
   provenance strip, dominant chart, compact facts region, dividend history, analyst and earnings
   information, and news remain available in a coherent desktop hierarchy without losing the
   route back to the watchlist context.
4. **Given** partial, stale, unavailable, not-applicable, or insufficient-history market data,
   **When** research sections render, **Then** each affected section communicates its own state
   without fabricating zero values or hiding source, session, and timing information.

---

### User Story 3 - Manage Portfolio and Ledger in Context (Priority: P1)

As an investor, I can compare authoritative portfolio values in a dense positions grid and work
on a selected position while its metrics, ordered ledger audit, thesis, targets, and market facts
remain in context.

**Why this priority**: The ledger is the financial source of truth. Its desktop experience must
improve without moving arithmetic or mutation rules into the presentation layer.

**Independent Test**: With at least eight mixed-currency positions, inspect native and converted
summaries, open one position, complete snapshot/buy/sell/edit/delete/backdate/reset and oversell
flows, and edit thesis/targets while verifying exact projections, focus return, provenance, and
explicit confirmations.

**Acceptance Scenarios**:

1. **Given** at least eight positions at 1440 by 900, **When** Portfolio opens, **Then** at least
   eight compact position rows and the summary hierarchy are comparable without browser zoom,
   while native-currency authority and any incomplete base conversion remain unmistakable.
2. **Given** a selected position, **When** the position workspace opens, **Then** position
   metrics, the ordered ledger with per-event audit values, thesis, personal targets, and
   provider analyst facts remain simultaneously reachable in a desktop master-detail layout.
3. **Given** a record or edit action, **When** the contextual editor opens, **Then** the current
   position remains visible, the workflow accepts the existing bounded decimal/date/note inputs,
   and focus returns to the initiating control after completion or cancellation.
4. **Given** deletion, reset, restore, oversell, downstream invalidity, or concurrent-version
   conflict, **When** the action is attempted, **Then** the existing explicit confirmation,
   rejection, unchanged-state, and recovery semantics remain visible and correct.

---

### User Story 4 - Complete Import and Data-Safety Work on Desktop (Priority: P1)

As the owner of the local data, I can use a dedicated desktop import workspace and focused
backup/restore controls that expose large previews, issues, decisions, counts, and destructive
consequences without squeezing them into a mobile-style modal.

**Why this priority**: Import and restore can change many records at once. Desktop space should
make their preview and confirmation evidence easier to review, not change their safety model.

**Independent Test**: Upload and paste the exact sample CSV, inspect safe/reset previews,
confirm and re-import it, exercise invalid rollback, export and restore a backup into non-empty
data, and verify the complete preview and confirmation evidence by keyboard.

**Acceptance Scenarios**:

1. **Given** a valid or invalid CSV, **When** the user enters the Portfolio import workspace,
   **Then** Source, Preview, Confirm, and Result stages are explicit, the preview receives the
   main work area, row identity and decisions stay visible during bounded inner scrolling, and
   preview remains non-mutating.
2. **Given** reset mode, preview drift, an invalid row, or a write failure, **When** confirmation
   is attempted, **Then** exact-original-content and current-state revalidation, explicit reset
   acknowledgment, atomic rollback, and truthful result messages remain unchanged.
3. **Given** backup export or restore, **When** the data-safety workspace is used, **Then**
   version, counts, replacement impact, safety-copy explanation, explicit confirmation, and
   atomic outcome remain visible without exposing local paths or private content.

---

### User Story 5 - Use an Accessible Desktop Product Without PWA Behavior (Priority: P1)

As the local investor, I can use the full desktop product by keyboard in light, dark, or system
theme, understand provider outages and data provenance, and trust that the product no longer
installs, registers an offline worker, or presents itself as a mobile application.

**Why this priority**: Desktop-only changes supported form factors, not accessibility, honesty,
privacy, or local-first provider resilience. Existing PWA installations also require a bounded
retirement path.

**Independent Test**: Exercise every primary workspace at the minimum and optimized desktop
sizes in all themes and current desktop browser engines, inspect focus/contrast/non-color states,
simulate provider outage with the local server reachable, and seed then retire a legacy app
worker/cache without affecting unrelated origin storage.

**Acceptance Scenarios**:

1. **Given** any primary control, grid, chart control, editor, drawer, or dialog, **When** it is
   reached and operated by keyboard, **Then** it has a semantic name, logical order, visible
   focus, adequate contrast, and predictable focus recovery.
2. **Given** positive/negative values or fresh/stale/unavailable states, **When** they are shown
   in any theme, **Then** text, icons, arrows, or labels communicate meaning without color alone.
3. **Given** internet or provider unavailability while the local server and database remain
   reachable, **When** the app is used, **Then** local portfolio workflows remain available and
   persisted market information retains honest cached, stale, offline, source, and timing labels.
4. **Given** a clean browser profile, **When** the product loads, **Then** it exposes no install
   affordance, web-app manifest, offline shell, service-worker registration, background sync,
   cached navigation response, or queued write.
5. **Given** only this application's legacy worker and namespaced public caches, **When** the
   redesigned product first loads, **Then** it unregisters that worker and deletes those caches
   without clearing user data, market cache, unrelated service workers, unrelated Cache Storage,
   or other origin storage.

### Edge Cases

- The URL names a deleted, closed, inaccessible, or unknown asset or position.
- A saved selection no longer belongs to the current watchlist or no longer has a current
  position after an event mutation.
- The desktop viewport crosses the supported minimum while a drawer, dialog, editor, or import
  preview is open.
- Long names, large exact decimals, long currency values, long timestamps, missing fields, many
  freshness badges, and translated browser date formats compete for table space.
- Hundreds of watchlist rows, thousands of ledger events, or a 1,000-row import require bounded
  inner scrolling without making identity or actions unreachable.
- A partial capability fails while other asset-detail sections remain available.
- Provider connectivity changes during a refresh, import preview, ledger edit, or backup flow.
- A user has unsaved form input and navigates with browser history or follows another workspace
  link.
- Legacy PWA state contains expected `raz-public-*` caches plus unrelated caches or workers.
- The legacy worker controls the current page, is waiting, is redundant, or cannot be
  unregistered on the first attempt.
- An operating-system PWA shortcut remains after browser registration cleanup; the application
  can explain manual shortcut removal but cannot remove OS-managed shortcuts itself.
- A current browser has service workers or Cache Storage disabled.

## Requirements _(mandatory)_

### Functional Requirements

#### Desktop workspace and navigation

- **FR-001**: The existing presentation layer MUST be replaced with a coherent desktop-first
  workspace rather than incrementally preserving the current card-stack composition.
- **FR-002**: The supported product viewport MUST be at least 1280 by 720 CSS pixels and MUST be
  optimized for 1440 by 900 and larger desktop displays.
- **FR-003**: Below the supported viewport, the product MUST present a clear desktop-required
  notice and MUST NOT introduce mobile navigation, touch-first sizing, responsive card reflow,
  or a mobile-support claim. A direct load below the minimum MUST render only that notice. If an
  already-open workspace crosses below the minimum, the notice MUST take focus and make the
  mounted workspace inert without discarding drafts; restoring the viewport MUST dismiss the
  notice and restore focus without issuing a request or mutation.
- **FR-004**: The desktop shell MUST provide persistent Watchlist and Portfolio destinations,
  current-workspace context, global asset search, provider/local status, refresh access where
  relevant, settings access, and a compact informational disclaimer.
- **FR-005**: Watchlist and Portfolio MUST remain the only first-class primary destinations;
  import, position initialization, trades, and resets MUST remain Portfolio workflows.
- **FR-006**: Workspace and valid asset/position selections MUST be addressable so reload, direct
  local links, Back, and Forward restore context without replaying mutations. The import route
  MAY restore only its Source stage; CSV bytes/text, preview tokens, digests, decisions, Confirm,
  and Result MUST remain in-memory, MUST NOT enter a URL or browser persistence, and MUST fall
  back to Source with an explanation after reload, direct entry, or invalid history state.
- **FR-007**: Dirty ledger, thesis, target, settings, and import-source editors MUST intercept
  in-app navigation and Back with explicit Stay and Discard choices; Stay MUST preserve the URL,
  draft, and focus, while Discard MUST perform no save. Reload or tab close MUST use the native
  unsaved-change warning. Confirmations and completion authority MUST never enter history state,
  and a version conflict MUST preserve the draft while offering Reload latest or Keep editing.
- **FR-008**: At supported widths, the main canvas MUST use available space without the existing
  narrow content cap and MUST avoid page-level horizontal overflow; bounded labeled tables and
  grids MAY scroll internally. Comparison data MUST use semantic tables with sortable headers,
  real links/buttons in cells, reachable pinned identity/actions, and accessible full values for
  truncated content unless a complete ARIA-grid keyboard contract is implemented and tested.

#### Watchlist and asset research

- **FR-009**: Watchlist MUST use an information-dense grid that exposes asset identity, market,
  native currency, last available price, regular movement, applicable extended movement,
  session, source observation, freshness, and row actions.
- **FR-010**: Watchlist MUST retain add, unambiguous search/selection, remove, manual reorder,
  alternate sort, selection, and manual refresh behavior with keyboard-accessible alternatives.
  Global search MUST show exchange, type, and currency before action; opening research MUST be
  navigation-only for a valid resolved asset even when it is not a Watchlist member, and adding
  Watchlist membership MUST be a separate explicit action that never creates a ledger event.
- **FR-011**: At least ten typical watchlist rows MUST be simultaneously comparable at 1440 by
  900 without browser zoom, while long or missing data remains understandable.
- **FR-012**: Selected-asset research MUST provide a quote/provenance header, dominant chart and
  controls, a compact facts region, and lower dividend/news evidence in a desktop hierarchy.
- **FR-013**: Asset research MUST retain all existing chart ranges, intervals, indicators,
  volume, crosshair, tooltip, axes, zoom, pan, insufficient-history explanation, and accessible
  latest-point/tabular alternatives.
- **FR-014**: Every asynchronous Watchlist, research, Portfolio, ledger, import, backup, and
  settings region MUST distinguish initial loading, refreshing with prior data, empty, success,
  partial/stale, recoverable error, and blocking error as applicable. Research metrics, analyst
  targets, earnings, dividends, and news MUST additionally retain unavailable, not-applicable,
  provenance, and safe-link states. Refresh MUST retain the last valid data/provenance and disable
  only conflicting actions.

#### Portfolio, ledger, and planning

- **FR-015**: Portfolio MUST show a compact aggregate strip, authoritative native-currency
  subtotals, sourced conversion evidence or an incomplete warning, and a dense positions grid.
- **FR-016**: At least eight typical position rows MUST be simultaneously comparable at 1440 by
  900 without browser zoom, including quantity, average cost, price, basis, market value,
  realized/unrealized results, currency, and freshness.
- **FR-017**: Selected-position detail MUST keep metrics, ordered ledger/audit history, thesis,
  personal targets, and visually distinct provider analyst facts reachable in one desktop
  master-detail workspace.
- **FR-018**: Ledger creation and editing MUST use a contextual desktop editor that retains
  visible position context; deletion and reset MUST retain explicit blocking confirmation and
  focus recovery. Editor drawers MUST have labelled initial focus, Escape/outside-click and
  dirty-close behavior, inline field/server errors, single-submit busy protection, live-region
  completion, and focus return; blocking confirmations MUST never close through an ambiguous
  outside click.
- **FR-019**: The UI MUST NOT calculate, persist, or permit editing of authoritative position
  balances, cost basis, realized result, unrealized result, or currency conversion; it MUST
  display the existing domain/application projections from validated decimal strings.
- **FR-020**: All existing snapshot, buy, sell, fee, ordering, edit, delete, backdate, reset,
  oversell, downstream-invalidity, idempotency, concurrency, and watchlist-membership semantics
  MUST remain unchanged and visibly communicated.
- **FR-021**: Thesis and personal-target authoring MUST retain safe rich text, structured fields,
  user-entered provenance, analyst distinction, lifecycle actions, and conflict handling. On a
  concurrent-version response, the UI MUST retain the user's draft, explain that source data
  changed, and offer Reload latest or Keep editing/cancel without overwriting automatically.

#### Import, backup, preferences, and local context

- **FR-022**: Bulk position import MUST be a dedicated Portfolio sub-workspace with explicit
  Source, Preview, Confirm, and Result stages rather than a mobile-style modal.
- **FR-023**: Import preview MUST use the desktop work area for row/field issues, normalized
  values, decisions, notes preview, counts, and warnings, with identity and actions reachable
  during bounded inner scrolling.
- **FR-024**: Import MUST preserve the exact six-column grammar, limits, non-mutating preview,
  signed/digested exact-original-content revalidation, current-state drift check, atomic apply,
  safe/reset modes, provenance, and unchanged checked-in sample fixture.
- **FR-025**: Backup export and restore MUST retain bounded validation, version/checksum/count
  preview, explicit replacement acknowledgment, safety-copy explanation, atomic replacement,
  safe errors, and focus recovery in a focused desktop data-safety workflow.
- **FR-026**: Settings MUST retain persistent light/dark/system theme, base currency, timezone,
  and refresh preferences in a compact desktop editor.
- **FR-027**: The read-only local AI context API and command MUST remain unchanged in scope,
  provenance, privacy, and absence of mutation/trading operations.

#### Accessibility, provenance, resilience, and PWA retirement

- **FR-028**: All primary workspaces, grids, links, chart controls, editors, drawers, dialogs,
  and confirmations MUST be keyboard operable with semantic names, logical order, visible focus,
  and predictable focus restoration.
- **FR-029**: Light, dark, and system themes MUST remain persistent and MUST provide adequate
  contrast, reduced-motion behavior, tabular numeric alignment, and non-color-only financial and
  freshness states.
- **FR-030**: Market values MUST retain provider/source, source time, retrieval or last-success
  time, session, and freshness; unavailable or not-applicable values MUST never be changed to
  zero or presented as live. Freshness, source label, and source observation MUST be visible in
  the relevant row/header; session MUST be visible when applicable; last-success time MUST be
  inline when stale/offline and available in a labelled disclosure otherwise. Saved-timezone
  display MUST expose the full absolute timestamp to assistive technology.
- **FR-031**: Provider/internet outage with the local server reachable MUST retain local user
  workflows and eligible persisted market fallback with honest degraded labels.
- **FR-032**: The product MUST NOT expose or register a web-app manifest, install UI, application
  service worker, offline shell, background sync, browser-cache-based market fallback, or queued
  mutation.
- **FR-033**: A bounded legacy cleanup MUST unregister only this application's prior worker and
  delete only known `raz-public-*` caches without clearing SQLite data, browser preferences,
  unrelated workers/caches, or other storage. An eligible registration MUST have exact
  same-origin root scope, at least one installing/waiting/active worker, and every present worker
  slot's script URL exactly equal to same-origin `/sw.js`; cache eligibility is the
  `raz-public-` prefix. If the current document
  remains controlled after successful cleanup, at most one guarded same-URL, non-mutating reload
  MAY occur before editors become interactive. Failure MUST produce bounded retry/manual-reload
  guidance and MUST never broaden the cleanup target.
- **FR-034**: Documentation and normal verification MUST remove mobile/PWA claims and the
  separate PWA test command while preserving desktop browser, provider-outage, security, and
  deterministic offline test coverage.
- **FR-035**: All existing single-user, local-first, server-only-provider, bounded-input,
  same-origin, sanitization, safe-error, loopback/LAN-warning, backup, and informational-only
  boundaries MUST remain unchanged.

### Quality, Security & Resilience Requirements _(mandatory)_

- **QR-001**: Verification MUST exercise 1280x720, 1440x900, 1920x1080, and 2560x1440 desktop
  viewports, with 1280x720 as the hard supported minimum and no page-level overflow at any
  supported size.
- **QR-002**: Chromium, Firefox, and WebKit-class desktop engines MUST complete representative
  Watchlist and Portfolio flows; deterministic visual comparisons MUST cover the primary
  Chromium workspaces and high-risk import/ledger overlays in light and dark themes.
- **QR-003**: At the supported scale, workspace navigation and cached initial content MUST become
  usable within one second on the documented reference machine, excluding an optional live
  provider wait. In the deterministic dense fixture, the fixed Chromium scroll/select/chart
  sequence MUST have p95 input-to-next-paint no greater than 100 ms and no scripting task longer
  than 200 ms. The reference profile and sampling protocol MUST identify hardware, OS, power
  mode, runtime/browser/build mode, viewport, fixture/cache preparation, repetitions, percentile
  calculation, and performance observers so the gate is reproducible.
- **QR-004**: Desktop keyboard coverage MUST include navigation, grids, row actions, chart
  controls and text alternative, contextual editors, confirmations, import, restore, settings,
  thesis, and targets; visible text and essential controls MUST meet WCAG 2.2 AA contrast.
- **QR-005**: Gain/loss, freshness, source class, unavailable/not-applicable, destructive mode,
  and incomplete FX states MUST be understandable without color alone.
- **QR-006**: The client MUST remain free of direct provider access, authoritative decimal
  arithmetic, raw SQL, arbitrary URL fetching, unsafe provider/user markup, private error data,
  and cross-origin mutation paths.
- **QR-007**: Legacy-worker retirement MUST be idempotent, same-origin scoped, restricted to the
  known prior worker and cache prefix, safe when browser worker/cache APIs are unavailable, and
  incapable of deleting unrelated or private application storage.
- **QR-008**: Normal automated tests MUST remain deterministic and provider-fixture-backed; live
  Yahoo observation remains optional and separate.
- **QR-009**: Formatting, linting, strict type analysis, unit, component, integration, contract,
  coverage, production build, desktop end-to-end, visual, security, dependency, and documented
  aggregate gates MUST pass before completion.
- **QR-010**: README, operator/developer documents, active Spec Kit artifacts, commands, test
  descriptions, and security guidance MUST describe the final desktop-only, non-PWA behavior
  without erasing the historical `001` release evidence.

### Out of Scope _(mandatory)_

- Mobile, tablet, touch-first, responsive narrow-screen, native desktop, or installable PWA
  application support.
- A new brokerage, order-entry, automated-trading, financial-advice, cloud, authentication,
  multi-user, market-data, accounting, database, backup-schema, import-schema, or AI mutation
  capability.
- Removing operating-system or browser shortcuts created by a prior PWA installation; manual
  removal guidance is sufficient after the browser registration is retired.
- Replacing the existing provider, domain arithmetic, persistence model, or stable API contracts
  merely to accomplish the presentation redesign.

### Requirement Traceability _(mandatory)_

| Requirement group | User stories / scenarios | Success criteria              | Planned evidence                                                        |
| ----------------- | ------------------------ | ----------------------------- | ----------------------------------------------------------------------- |
| FR-001–FR-008     | US1                      | SC-001–SC-003                 | Desktop shell, routing, viewport, and history E2E/visual evidence       |
| FR-009–FR-014     | US2                      | SC-004–SC-006                 | Watchlist/research component and desktop E2E evidence                   |
| FR-015–FR-021     | US3                      | SC-005–SC-008                 | Portfolio/ledger/planning unit and desktop E2E evidence                 |
| FR-022–FR-027     | US4                      | SC-008–SC-010                 | Import/backup/settings regression and desktop E2E evidence              |
| FR-028–FR-035     | US5, all                 | SC-001, SC-006, SC-009–SC-013 | Accessibility, outage, retirement, security, and cross-browser evidence |
| QR-001–QR-010     | All                      | SC-001–SC-013                 | Complete quality gate and documentation reconciliation                  |

### Key Entities _(include if feature involves data)_

- **Workspace State**: Non-authoritative navigation context comprising the current primary
  destination and selected asset or position. The import route is addressable, but only Source is
  reloadable; later import stages are ephemeral. Workspace state never contains CSV content,
  preview/decision authority, confirmation authority, or financial truth.
- **Desktop Grid View**: A presentation of existing watchlist, position, ledger, import, dividend,
  or chart-summary records with column identity, bounded internal scrolling, selection, actions,
  and accessible text semantics.
- **Legacy Browser App State**: The prior same-origin service-worker registration and
  `raz-public-*` public caches eligible for one-release cleanup. It excludes SQLite, local user
  data, browser preferences, unrelated registrations/caches, and operating-system shortcuts.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: At 1280x720, 1440x900, 1920x1080, and 2560x1440, every primary workspace has zero
  page-level horizontal overflow; only explicitly labeled large grids may scroll internally.
- **SC-002**: At 1440x900 and 100% browser zoom, at least ten typical watchlist rows or eight
  typical position rows are visible and comparable together with their workspace toolbar. The
  deterministic density fixture MUST include at least ten varied Watchlist rows and eight
  mixed-currency positions spanning a long name, stale value, unavailable value, extended-hours
  value, and incomplete FX case.
- **SC-003**: In 100% of tested reload, direct-link, Back, and Forward cases, a valid primary
  workspace and selection restore correctly and zero mutation or destructive confirmation is
  replayed. A malformed workspace route replaces to `/watchlist`; a missing/inaccessible asset
  or missing/currently-closed position replaces to its parent grid with an announced bounded
  notice and no raw identifier or loop in browser history. A valid resolved non-member asset
  remains researchable without changing Watchlist membership.
- **SC-004**: Every required watchlist column, quote/provenance field, chart control, market fact,
  dividend summary, earnings/analyst field, and news state remains available or is explicitly
  unavailable/not applicable in deterministic desktop acceptance data.
- **SC-005**: The exact accounting regression still produces 110.00 realized result, 1,360.00
  remaining basis before reset, 12.00 final average cost, and 100.00 final unrealized result;
  all oversell and downstream-invalidity cases leave state unchanged.
- **SC-006**: All primary actions can be completed by keyboard in light and dark themes with
  visible focus, logical order, focus recovery, AA contrast, and non-color-only status in every
  supported desktop browser engine.
- **SC-007**: Native-currency subtotals remain authoritative in every tested mixed-currency
  portfolio, and every missing conversion leaves the base aggregate explicitly incomplete.
- **SC-008**: The unchanged sample CSV still yields 14 snapshots/positions/memberships, zero
  imported buys/sells/artificial realized result, 137,413.15 USD and 543.20 SGD native bases;
  safe re-import, reset, preview drift, and invalid rollback retain their prior outcomes.
- **SC-009**: A valid backup round trip, invalid restore rejection, settings persistence,
  rationale/target persistence, and read-only AI context complete with the same record fidelity,
  provenance, privacy, and transactional guarantees as before the redesign.
- **SC-010**: In a clean profile, zero manifest/install/offline-shell/worker/background-sync
  surface exists; with seeded legacy state, 100% of the known Raz Trader worker registrations
  and `raz-public-*` caches are removed while 100% of unrelated seeded storage remains.
- **SC-011**: During every simulated provider outage with the local server reachable, local
  workflows remain usable, eligible cached values remain labeled with their provenance, and no
  fixture or missing value is presented as live or zero.
- **SC-012**: Cached initial desktop content becomes usable within one second on the documented
  reference machine, and supported-scale grids/charts remain responsive to keyboard and pointer
  input without long-task warnings in the acceptance run.
- **SC-013**: All required deterministic source, browser, visual, security, build, dependency,
  and documentation gates pass with no unresolved critical or high issue and no mobile/PWA
  command remaining in the normal release sequence.

## Assumptions

- The user works primarily at 1440x900 or larger with a keyboard and precision pointer; 1280x720
  is the minimum supported desktop viewport.
- Desktop-only means no acceptance promise below the minimum viewport, not reduced keyboard,
  screen-reader, theme, contrast, or provenance requirements.
- The visual direction is a calm, utilitarian research-ledger workstation: information-dense
  tables and panels, restrained surfaces and accent color, tabular numbers, minimal decoration,
  and no card-heavy consumer-fintech treatment.
- Watchlist and Portfolio remain the two primary destinations. A new dashboard is unnecessary
  because it would add product scope rather than improve the requested workflows.
- Existing API, domain, persistence, fixture, import, backup, and AI-context contracts are
  behaviorally sufficient for the redesign; presentation DTOs and client orchestration may be
  reorganized without changing those contracts.
- Bounded inner scrolling is acceptable for wide financial, ledger, and import tables when row
  identity, headings, and actions remain reachable and the page itself does not overflow.
- Provider-offline operation assumes the local server remains reachable. With the local server
  unreachable, the browser may show an ordinary connection failure; no offline shell is promised.
- Legacy worker/cache cleanup is retained only as long as required to migrate users from the
  prior PWA release, then may be removed in a separately specified maintenance change.
