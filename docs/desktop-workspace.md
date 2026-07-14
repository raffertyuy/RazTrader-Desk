# Desktop Workspace

RazTrader Desk is a private, local-first desktop web workspace. The supported product is
designed for a keyboard and precision pointer at **1280x720 CSS pixels or larger**. It is not a
mobile, tablet, touch-first, installable, or offline web application.

## Start locally

Use the pinned Node version and the normal loopback-only startup:

```powershell
$env:Path = "$env:NVM_HOME\v24.18.0;$env:Path"
node --version
# Must print v24.18.0

npm ci

if (-not (Test-Path -LiteralPath .env.local)) {
  Copy-Item -LiteralPath .env.example -Destination .env.local
}

npm run db:migrate
npm run dev
```

Open <http://127.0.0.1:3000>. You may instead use <http://localhost:3000> when `localhost`
resolves to the bound IPv4 loopback listener. The root URL redirects to `/watchlist`.
`dev:lan` and `start:lan` remain explicit, unauthenticated trusted-network diagnostics; they
default to port 3000 and do not add mobile or PWA support. Open an actual IP-literal URL only after
starting one of those warning-bearing commands, never port-forward it, and stop it after testing.
During development, current interface IPs are captured at server startup; restart after an address
change.

For an intentional custom port, append the override; no separate application-origin setting is
required:

```powershell
npm run dev -- --port 3200
```

Keep the browser page and its API requests on the same scheme, host, and port.

The development server's CSP includes `unsafe-eval` only for React's development tooling. Run
`npm run test:runtime` for the deterministic isolated development security smoke; production
remains strict and excludes that token.

## Supported layout

| Browser viewport         | Behavior                                             |
| ------------------------ | ---------------------------------------------------- |
| `>=1280` by `>=720`      | Complete supported desktop workspace                 |
| `<1280` or height `<720` | Desktop-required notice; no mobile layout is offered |
| `>=1440` by `>=900`      | Target information density and chart height          |

Dimensions are CSS pixels at the browser's current zoom. The persistent shell uses a 216px
navigation rail, 52px command bar, workspace canvas, and 28px local/provider/disclaimer strip.
On primary market routes, the canvas becomes a two-column frame: a responsive 296–344px market
navigator on the left and a `min-width: 0` detail region on the right. The navigator always
contains labelled Portfolio and Watchlist groups. Each group has a contained row scroller and the
detail has its own vertical scroller; wide financial tables remain contained in labelled regions.
The page must not develop horizontal or double-page scrolling at a supported viewport.

At 1280x720, both groups, the selected identity and headline metrics, and at least one useful
research, comparison, audit, or planning panel share the viewport. At wider sizes, chart, facts,
holdings, audit, and planning content grows or adds columns before margins grow. Loading, empty,
unavailable, incomplete, stale/cached, and error regions collapse to concise truthful states
instead of reserving unexplained blank cards.

On an initial load below the minimum, the app measures the viewport before mounting feature
controllers and does not reveal private values behind the notice. If a window crosses below the
minimum while editing, the mounted workspace and draft remain in memory but become inert; no
fetch, save, import confirmation, restore, or other mutation is triggered. Returning to a
supported size restores the workspace and focus.

## Routes and reload behavior

| Route                   | Selected context              | Reload/direct-link behavior                                                               |
| ----------------------- | ----------------------------- | ----------------------------------------------------------------------------------------- |
| `/watchlist`            | Watchlist entry               | If non-empty, replaces once to the first valid manual-order member; otherwise stays empty |
| `/watchlist/<asset-id>` | Member or non-member research | Restores any valid resolved asset without changing membership                             |
| `/portfolio`            | Portfolio Overview            | Restores aggregate/native/FX evidence and the detailed holdings comparison                |
| `/portfolio/<asset-id>` | Current position              | Restores market context, projected ledger, thesis, targets, and provider facts            |
| `/portfolio/import`     | Position import               | Excludes the market split frame; Source restores, later stages remain ephemeral           |

The first four locations share the same persistent two-group market navigator. Its links update
only the right detail context, so Watchlist and Portfolio rows and their scroll positions remain
available without a Back-to-list action. The active route supplies the single current row;
direct links, reload, Back, and Forward restore that route-derived selection. A valid researched
asset that is not a Watchlist member leaves both groups unselected and exposes an explicit
**Add to Watchlist** action.

A confirmed missing or no-longer-accessible asset/position route replaces to its parent context
with a bounded notice and focuses the restored detail heading. A selected position that closes is
restored to Portfolio Overview only after a successful, settled Portfolio revalidation confirms
that it is gone. A transient local read failure does not masquerade as deletion: it preserves the
selected route and shows a bounded Retry state. These transitions do not expose a raw ID or create
a Back/Forward loop.

Only non-sensitive route and presentation context may survive navigation. CSV bytes, private
notes, unsaved editor fields, preview/restore tokens, checksums, signed decisions, destructive
approval, idempotency keys, and mutation bodies must not enter URLs, History state, browser
storage, telemetry, or public logs.

## Workspace map

- **Unified market navigator** keeps Portfolio Overview, current positions, and Watchlist members
  visible together. Compact rows use existing native values, directional movement, and concise
  source/freshness/session evidence. Current, keyboard focus, unchanged, stale/cached,
  unavailable, and incomplete states use text or symbols as well as color. Find, refresh, sort,
  manual-order, and remove controls stay within the Watchlist group.
- **Watchlist entry and asset research** select the first manual-order member automatically when
  possible, then keep quote provenance, a bounded chart and text alternative, facts, analyst,
  earnings, dividend, and news regions in the adjacent canvas. Valid non-member research remains
  visible and is never silently added.
- **Portfolio Overview** keeps native-currency subtotals authoritative, discloses every sourced FX
  conversion, and retains the detailed holdings comparison; missing FX leaves the aggregate
  explicitly incomplete.
- **Current position** combines native position metrics and market context with the stable ledger
  audit, personal thesis, targets, and provider analyst facts. Personal and calculated evidence
  remain labelled separately from provider-sourced evidence.
- **Import** uses Source -> Preview -> Confirm -> Result on a dedicated route. Exact source and
  confirmation authority are held only in memory and are revalidated by the unchanged API.
- **Settings and data safety** use focused desktop drawers/dialogs with dirty-state, ETag,
  acknowledgment, atomic restore, and focus-return behavior.

All authoritative quantity, basis, price, FX, fee, and result calculations remain in the domain
and application layers. The desktop UI formats provider-neutral decimal strings; only the chart
display adapter converts validated values to JavaScript numbers.

## Availability and provenance

Provider outage and local-server outage are different conditions:

- If Yahoo/the internet is unavailable while the browser can still reach the local Next server,
  SQLite-backed Watchlist, portfolio, ledger, import, backup, settings, and AI-context workflows
  remain local and usable. Eligible last-success market data is shown as cached/stale with its
  source, observation time, last-success time, session, and freshness. Missing quotes or FX remain
  **Unavailable** or **Incomplete**, never zero.
- If the local server is stopped or unreachable, the browser shows its ordinary connection
  failure. There is no RazTrader Desk offline shell, cached navigation, private browser replica, or
  queued write.

Provider fixtures are deterministic test data and remain labelled `FIXTURE`; they are never used
as a live-looking outage fallback.

## Accessibility

Desktop-only support does not reduce accessibility requirements. Portfolio and Watchlist are
separate labelled navigation landmarks, their row regions are labelled and keyboard-scrollable,
and exactly one matching market row uses `aria-current="page"`. Keyboard focus remains visibly
distinct from the current route. Route/history restoration scrolls the current row into view
without moving focus; invalid-selection recovery announces the change and targets the restored
detail heading.

Primary routes, row actions, tables, search, chart controls and text alternative, drawers,
dialogs, confirmations, import, restore, settings, ledger, thesis, and targets remain keyboard
operable. Navigator links, browser Back, and programmatic asset-search navigation all use the
same dirty-navigation contract. Stay returns focus to the editor; Discard completes before the
route changes. Light, dark, and system themes retain visible focus, WCAG 2.2 AA contrast,
reduced-motion behavior, tabular numerals, and non-color-only gain/loss, freshness, unavailable,
destructive, and incomplete-FX states.

## No PWA or mobile surface

The application exposes no web-app manifest, install/update prompt, service-worker registration,
`/sw.js`, offline route/document, background sync, Cache Storage market fallback, cached
navigation, mobile menu, bottom navigation, or mobile Playwright project. The retained automated
browser surface is production Chromium through `npm run test:e2e` plus the distinct development
runtime flow through `npm run test:runtime`; layout, engine, and exhaustive accessibility breadth
remain manual residual risks documented in [testing](testing.md).

## Upgrading from the prior PWA release

For one migration release, the desktop shell performs conservative browser cleanup before
interactive editors mount:

- a registration is eligible only when its scope is the exact same-origin root, at least one of
  `installing`/`waiting`/`active` is present, and **every** present worker has the exact same-origin
  `/sw.js` script URL;
- a registration containing any other present worker is preserved;
- only Cache Storage names beginning `raz-public-` are eligible for deletion;
- SQLite, IndexedDB, cookies, local storage, preferences, exports, backups, files, unrelated
  workers, unrelated caches, and unrelated cache entries are preserved; and
- if the exact old worker still controls the page after successful cleanup, one guarded
  same-URL replacement reload may occur. Cleanup failure never broadens the match and produces
  only bounded retry/manual-reload guidance.

The browser cannot remove an operating-system or browser shortcut created by an earlier installed
PWA. Remove it manually:

1. Close every old standalone Raz Trader window.
2. Open the installing browser's app-management page (for example, Chrome's installed-apps page
   or `edge://apps`) and remove/uninstall only the **Raz Trader Watchlist** app entry. If it was
   created as a plain shortcut, delete only that Start-menu, taskbar, dock, Applications-folder,
   or desktop shortcut through the operating system.
3. Do not use broad **clear browsing data**, delete the browser profile, or remove unrelated site
   storage. Those actions are unnecessary and can erase other origin state.
4. Open the ordinary <http://127.0.0.1:3000> URL in a current desktop browser. The bounded startup
   migration will retire an eligible old registration/cache; reload once manually only if the
   in-app bounded notice requests it.

Removing the shortcut or old browser app entry does not remove or alter the SQLite ledger.

See [architecture](architecture.md), [testing](testing.md), and [security](security.md) for the
implementation, release matrix, and exact browser-state boundary.
