# UI Contract: Dense Desktop Layout

## Supported frame geometry

| Area              | Contract at supported viewports                                                                                                                |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Application shell | Existing 52px command area, minmax workspace row, and 28px status strip; below 1280×720 remains blocked by the existing notice.                |
| Workspace canvas  | Uses the existing inset with no whole-shell horizontal scrolling. Primary market contexts set the canvas to a min-height-zero two-column grid. |
| Unified navigator | `clamp(296px, 22vw, 344px)` reviewed width, min-height zero, surface/border separation, no draggable splitter.                                 |
| Canvas gap        | 12px reviewed separation; does not grow with viewport width.                                                                                   |
| Detail canvas     | Receives all remaining width, min-width zero, and its own labelled vertical scroll.                                                            |

At 1280×720, both navigation group headings, multiple compact rows when data exists, the selected identity/headline metrics, and at least one substantive chart, comparison, planning, or audit panel are visible simultaneously. At 1440×900 and wider, new space grows substantive columns/panels before outer margins.

## Navigator vertical allocation

- Portfolio and Watchlist headings are always visible.
- Portfolio uses content height up to a reviewed maximum portion of the navigator; its row list scrolls when it exceeds that bound.
- Watchlist consumes remaining height and its row list scrolls independently.
- An empty group contracts to its heading, controls, and one explicit empty/status row; it does not reserve a decorative blank card.
- Scroll regions have visible boundaries and accessible labels. The browser page itself does not become a second vertical or horizontal rail for primary market contexts.

## Compact row hierarchy

Rows use two dense text lines plus a concise evidence indicator when required:

1. Identity line: symbol/context label and headline native/base value.
2. Context line: confirmed/pending/unavailable name and directional result/percent.
3. Concise data state: visible text/icon for fresh, cached, stale, unavailable, incomplete, or fixture evidence; full timestamps/session/source stay in detail.

Long names and values truncate with a visible indication and an accessible full-value affordance. Numeric text uses tabular figures. Positive, negative, unchanged, incomplete, and unavailable meaning uses words/icons as well as theme-safe color.

## Asset research canvas

- Header: membership classification, symbol/name/exchange/currency, refresh, and Add/Remove membership action.
- Quote strip: price, regular movement, extended session, and complete provenance access.
- Primary grid: flexible chart/technicals region plus facts region; neither has the former 680px hard minimum.
- Embedded chart: 360px minimum at the supported minimum viewport; grows at wider/taller sizes, observes container size, and preserves keyboard/text-table alternatives.
- Evidence: fundamentals, analyst, earnings, dividends, and news fill one or two balanced columns according to available detail width; every region owns its loading/empty/stale/error state.
- No Back-to-Watchlist control appears because the navigator remains available.

## Portfolio Overview canvas

- Header and actions remain compact; Import and backup/restore stay reachable.
- Aggregate authority and five results reflow within the detail width before any contained horizontal overflow.
- Native subtotals and FX provenance remain separate, labelled, and authoritative; incomplete conversion is prominent.
- The detailed positions comparison remains available below summary panels with its own labelled horizontal scroll and pinned high-value identity/action columns.
- The overview does not invent a historical portfolio chart, allocation percentage, or cross-currency ranking absent from server contracts.

## Current position canvas

- Header: symbol/name/exchange/native currency without Back-to-Portfolio chrome.
- Metrics: quantity, average cost, basis, market value, unrealized, realized, and daily movement use existing exact DTOs and directional adapters.
- Primary audit/intelligence grid: ordered ledger/audit remains the authoritative mutation area; market chart/facts and user/provider planning evidence occupy the companion column with explicit provenance classification.
- Ledger overflow is contained to its table region; event actions stay reachable and dirty editor drawers retain focus/confirmation behavior.
- Thesis, targets, analyst facts, and market evidence remain visually distinguished as user-authored, provider-sourced, or calculated.
- At wider sizes, audit and intelligence columns grow or evidence subpanels form additional columns; outer whitespace does not grow first.

## Explicit states and honesty

- A region with no data renders a concise `Loading`, `Empty`, `Cached`, `Stale`, `Unavailable`, `Incomplete`, `Not applicable`, or bounded error state; it never renders an unexplained blank panel.
- A prior matching payload may remain during refresh with a refreshing indication.
- A prior nonmatching payload is hidden and replaced by a bounded new-selection loading state.
- Fixture content remains labelled fixture; no unavailable market or FX value becomes zero.
- Below-minimum behavior, light/dark/system theme behavior, reduced motion, legacy-PWA retirement, and financial/AI disclaimer remain unchanged.

## Overflow acceptance

At 1280×720 and the representative wider viewport:

```text
document.documentElement.scrollWidth <= document.documentElement.clientWidth
main market frame scrollWidth <= clientWidth
navigator and detail regions have min-width/min-height zero
all wide tables scroll only inside labelled table regions
primary Find/Refresh/Import/Record/Edit/Delete controls remain reachable
```
