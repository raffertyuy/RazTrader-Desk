# Research: Desktop Investor Workspace Redesign

**Feature**: `002-desktop-workspace-redesign`  
**Date**: 2026-07-14  
**Status**: Complete; no unresolved research item

## Inputs and version matching

Research used the installed lockfile and source tree rather than selecting a new stack. Current
documentation was checked for Next.js App Router, Playwright screenshot behavior, Lightweight
Charts lifecycle, and browser service-worker/cache retirement. Context7 supplied the
version-nearest Next.js 16.2.x, Playwright 1.61.x, and Lightweight Charts 5.2.x material. Primary
vendor documentation was used for links and browser-platform details.

Installed versions relevant to the redesign:

| Area               | Repository version | Research outcome                                                        |
| ------------------ | ------------------ | ----------------------------------------------------------------------- |
| Next.js            | 16.2.10            | Retain App Router; introduce routed workspace layouts                   |
| React              | 19.2.7             | Retain; no new state library                                            |
| Playwright         | 1.61.1             | Use fixed desktop projects and Chromium reference snapshots             |
| Lightweight Charts | 5.2.0              | Retain one chart instance per mounted selection and clean it up         |
| Radix Dialog/Tabs  | 1.1.19 / 1.1.17    | Retain for accessible overlays/tabs; wrap in desktop primitives         |
| SWR                | 2.4.2              | Retain existing client fetching and last-valid-data behavior            |
| Tailwind CSS       | 4.3.2              | Keep installed build integration; use tokens/CSS Modules for the new UI |

## Decision 1: Route durable workspace context through App Router

**Decision**: Use `/watchlist`, `/watchlist/[assetId]`, `/portfolio`,
`/portfolio/[assetId]`, and `/portfolio/import` under a shared route-group layout. `/` performs a
server-side replacement redirect to `/watchlist`. Links and the App Router own durable selection;
component state owns only transient editors, preview tokens, decisions, and confirmations.
Research routes accept any valid resolved asset, including a non-member opened from global
search; Watchlist membership remains a separate explicit mutation.

**Rationale**:

- The current root client component holds destination and selection in React state, so refresh,
  direct link, Back, and Forward cannot restore context.
- Next.js App Router layouts preserve common UI across navigation and dynamic segments provide a
  natural address for asset/position selection.
- Route state is observable and independently testable without creating a new data store.

**Alternatives considered**:

- Query parameters for every selection: rejected because primary resource selection is clearer
  as a path and query serialization makes accidental transient-state persistence easier.
- A client router/state machine under `/`: rejected because it repeats the current history and
  reload failure.
- Parallel/intercepted routes for all overlays: rejected for this feature because editors and
  destructive confirmation must not be durable or replayable history entries.

**References**: [Next.js `useRouter`](https://nextjs.org/docs/app/api-reference/functions/use-router),
[Next.js `usePathname`](https://nextjs.org/docs/app/api-reference/functions/use-pathname), and
[Next.js dynamic segments](https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes).

### Dirty browser-history decision

**Decision**: Do not depend on a cancellable App Router blocker API. When an editor first becomes
dirty, tag the current entry as a guard base and push one same-URL guard-top entry. The first Back
lands on the base without changing the workspace URL and opens Stay/Discard. Stay returns to the
top; Discard suppresses interception and performs one guarded second Back. Save/clean close marks
the pair retired rather than pretending History API entries can be deleted. Later Back/Forward
traversal automatically skips the tagged base/top partner in the direction of travel, so the pair
is one logical workspace entry and never causes an observable duplicate, request, prompt, or
mutation. Native `beforeunload` remains responsible for reload/tab close.

**Rationale**: `popstate` is not cancellable and the History API cannot physically delete an
entry. A tagged same-URL pair provides a real entry to consume before the prior workspace and can
be verified in Chromium, Firefox, and WebKit without patching Next internals. Monotonic app-owned
entry indices plus pair IDs identify traversal direction; retired-pair, suppression, and
reentrancy state prevent observable duplicates, cleanup prompts, or loops.

## Decision 2: Keep import and mutation authority ephemeral

**Decision**: `/portfolio/import` addresses only the import workspace and reloadable Source
stage. Exact CSV content/bytes, preview token, decision digest, decisions, reset acknowledgment,
confirmation, and Result are in-memory controller state. Reload/direct entry/history restoration
falls back to Source with an explanation. Mutation idempotency keys and destructive approval are
also never placed in URL or persistent browser storage.

**Rationale**:

- The existing API deliberately binds confirmation to exact original content, signed claims, and
  current state. Serializing these values weakens that boundary and can replay stale authority.
- Source-only restoration is predictable and still makes the import capability discoverable and
  linkable.

**Alternatives considered**:

- Store import progress in `sessionStorage`: rejected because it persists private source data and
  stale confirmation material beyond the active controller.
- Encode a stage query parameter: rejected because Preview/Confirm cannot be valid without the
  in-memory exact source and current preview contract.

## Decision 3: Build a desktop application grid with a hard viewport gate

**Decision**: Use a 216px persistent navigation rail, 52px command bar, 28px status strip, and
remaining full-height workspace. The minimum supported viewport is 1280x720. Initial server and
client output is a neutral, non-private measuring state; feature controllers mount only after
support is known. A direct load below that threshold exposes only a desktop-required notice and
cannot fetch private workspace data. Crossing below the threshold after mount
makes the workspace inert but leaves it mounted, moves focus to the notice, then restores focus
when supported again.

**Rationale**:

- A hard gate is more honest than claiming a mobile layout the product will not support.
- Keeping an already-mounted workspace prevents loss of draft/editor state during a temporary
  window resize or browser-chrome change.
- A fixed application grid gives tables and charts a calculable usable region at the minimum.

**Alternatives considered**:

- CSS-only `display:none`: rejected because it gives no controlled focus/inert behavior and can
  silently discard state if conditional rendering follows the media query.
- Horizontal page scrolling below minimum: rejected because the feature explicitly does not
  support narrow/mobile operation.

## Decision 4: Use semantic tables for dense financial comparisons

**Decision**: Watchlist, positions, ledger, dividend, target, and import comparison surfaces use
native `<table>` semantics unless a future feature implements the full ARIA-grid keyboard model.
Sortable columns use buttons in `<th>` with `aria-sort`; row identity is a real link; actions are
real buttons; reorder has explicit keyboard controls. Wide tables use labelled inner scrolling,
sticky headers, and pinned identity/action columns.

**Rationale**:

- The use case is reading/comparing records, not spreadsheet cell editing.
- Native tables provide robust screen-reader relationships without recreating an ARIA grid.
- A clickable `<tr>` would conflict with nested row actions and create ambiguous focus behavior.

**Alternatives considered**:

- Generic `role="grid"`: rejected because the current scope does not need cell-navigation and
  would require a substantially larger keyboard interaction contract.
- Card-per-row layout: rejected because it destroys cross-row comparison and caused the current
  mobile-oriented density problem.

## Decision 5: Separate reusable orchestration from replacement presentation

**Decision**: Preserve `src/lib/client/api.ts`, exact API DTO semantics, SWR behavior, theme
bootstrap, safe Markdown, formatting adapters, and chart-domain calculations. Move duplicated
client contracts and orchestration into feature modules; replace route composition, visual
components, and the monolithic stylesheet. Do not change `/api/v1`, domain arithmetic,
persistence, migrations, provider ports, backup schema, or CSV grammar.

**Rationale**:

- The user requested a UI/UX restart, not a financial-engine rewrite.
- Separating controllers from rendering lowers the risk that layout work changes ETags,
  idempotency, exact decimals, import authority, or ledger projection.
- No new runtime dependency is required.

**Alternatives considered**:

- Restyle current large components: rejected because route state, card composition, duplicated
  types, and cross-feature CSS are structural constraints rather than isolated visual defects.
- Rewrite the client and server contracts together: rejected as scope expansion with financial
  regression risk and no UX benefit.

## Decision 6: Retain the chart library with strict React lifecycle ownership

**Decision**: Keep Lightweight Charts 5.2.0. Create one chart instance per mounted selected-asset
workspace, update colors/options without reconstructing it, subscribe/unsubscribe handlers in
the same effect boundary, respond to actual container size, and call `remove()` on cleanup. Keep
the accessible latest-point and tabular alternative.

**Rationale**:

- Existing range/interval/indicator behavior is already implemented and tested.
- The library supports runtime option application and responsive sizing; the redesign only needs
  a new container hierarchy and toolbar.
- Replacing the chart engine adds risk without addressing the current navigation/density problem.

**Alternatives considered**:

- Canvas/SVG rewrite: rejected due to unnecessary loss of tested zoom, pan, crosshair, series,
  and indicator behavior.
- Recreate the chart on every theme/size change: rejected because it loses interaction state and
  risks leaked subscriptions.

**Reference**: [Lightweight Charts React integration](https://tradingview.github.io/lightweight-charts/tutorials/react/simple).

## Decision 7: Make deterministic visual evidence a separate reviewed gate

**Decision**: Use `desktop-chromium` at 1440x900 as the sole reference-snapshot project. Keep
Firefox/WebKit for functional workflows, not pixel baselines. Fixed locale/timezone/theme and a
dense deterministic fixture cover Watchlist, research, Portfolio, position ledger, import, and
high-risk overlays. `test:visual` is a pass gate; snapshot updates require an explicit reviewed
command and are never part of `verify`.

**Rationale**:

- A complete visual rewrite needs stable layout evidence in addition to semantic assertions.
- Cross-engine rasterization differences make a single reference engine more reviewable.
- Dedicated baselines keep changes intentional and repository-owned.

**Alternatives considered**:

- Screenshots in every browser: rejected as noisy and expensive without stronger acceptance
  value.
- Manual screenshots only: rejected because they do not detect later regressions.
- Automatically update baselines during verification: rejected because it can bless a defect.

**Reference**: [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots).

## Decision 8: Retire the old PWA from the new client without serving a replacement worker

**Decision**: Remove manifest, offline route/document, old worker file, PWA provider, install/
update UI, PWA icons/scripts, mobile/PWA projects, and `test:pwa`. On load, an idempotent client
cleanup enumerates registrations and unregisters only an exact same-origin root-scope
registration with at least one worker slot and with every present installing/waiting/active
script URL exact same-origin `/sw.js`. It deletes
only cache names beginning `raz-public-`. It never registers a worker or clears any other
storage. At most one loop-guarded same-URL reload is allowed if the successful cleanup leaves the
current document controlled.

The final CSP explicitly sets `worker-src 'none'` and `manifest-src 'none'`. Retirement E2E does
not attempt to register a worker whose final resource is intentionally absent: it installs
deterministic Service Worker and Cache Storage API doubles before application code and observes
cleanup calls and unrelated-state survival. Pure unit tests own exact real-API identity matching;
network assertions independently prove legacy resources return not-found.

**Rationale**:

- Removing source files alone does not remove registrations/caches already persisted by a
  browser profile.
- Exact scope/script matching and prefix-only cache deletion protect unrelated origin state.
- Serving a retirement worker would leave a worker artifact in a release whose acceptance
  contract requires no worker surface.

**Alternatives considered**:

- Unregister every same-origin registration: rejected because the origin may host unrelated
  applications/workers.
- `caches.keys()` followed by deleting every cache: rejected because it violates the scoped
  migration boundary.
- Keep `/sw.js` as a self-destructing worker: rejected because a clean profile would still expose
  a service-worker resource and creates a temptation to register it.

**References**: [MDN `ServiceWorkerRegistration.unregister()`](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/unregister)
and [MDN `CacheStorage.delete()`](https://developer.mozilla.org/en-US/docs/Web/API/CacheStorage/delete).

## Decision 9: Provider outage remains a server/local-data scenario, not browser offline mode

**Decision**: Provider-outage E2E keeps the browser and loopback application online and uses
deterministic stale/error/unavailable provider fixtures. It verifies last-success values and
provenance, missing-as-unavailable behavior, incomplete FX, and continuing ledger/import/backup
access. It does not use browser offline emulation or Cache Storage.

**Rationale**:

- The local-first product still degrades through the server-side provider/cache boundary.
- Browser offline mode would test the removed offline shell instead of the supported product.
- This distinction preserves honest cached/stale semantics after PWA removal.

## Resolved questions

| Question                                   | Resolution                                                      |
| ------------------------------------------ | --------------------------------------------------------------- |
| New dashboard?                             | No; Watchlist and Portfolio remain the two primary destinations |
| New API or database schema?                | No                                                              |
| New UI framework/design-system dependency? | No                                                              |
| Mobile/tablet fallback?                    | No; honest minimum-viewport notice                              |
| Persist import stage or editor drafts?     | No; authority and private source remain ephemeral               |
| Keep provider-offline behavior?            | Yes, server/local SQLite path only                              |
| Keep a retirement `/sw.js`?                | No; client cleanup retires existing registrations               |
| Visual regression engine?                  | Chromium 1440x900 only; other engines functional                |
