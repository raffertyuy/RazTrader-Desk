# Contract: Persistent Resizable Data Tables

## Column declaration

Each customizable `DataTable` declares:

- a stable `tableId`;
- a stable column `id`;
- integer `defaultWidth`, `minWidth`, and `maxWidth` in CSS pixels;
- whether the column is resizable and pinned.

Defaults must satisfy `minWidth <= defaultWidth <= maxWidth`. Action width remains fixed unless explicitly declared in a later version.

## Browser persistence

The key is namespaced and versioned per table. The value follows `StoredTableLayoutV1` in `data-model.md`. Reads and writes are exception-safe. Invalid data cannot prevent rendering or expand a column beyond its declared bound.

Persistence occurs only after a committed pointer/keyboard resize, not on every pointer-move paint. “Reset column widths” removes all overrides for that table. Double-click or Home on one handle restores only that column.

## Interaction

Every resizable boundary exposes a focusable separator with:

- an accessible name containing the column label;
- `aria-orientation="vertical"`;
- current, minimum, and maximum values;
- visible hover/focus target large enough for desktop pointer use.

Keyboard mapping:

| Key                | Effect                      |
| ------------------ | --------------------------- |
| Left Arrow         | decrease 8px                |
| Right Arrow        | increase 8px                |
| Shift + Left/Right | decrease/increase 32px      |
| Home               | restore this column default |

Pointer drag uses the same bounds. A completed change is announced as “{Column} width {N} pixels.”

## Geometry and overflow

- Validated widths determine the actual table column geometry; long descendants cannot override them.
- The table width is at least the labelled scroll-region width and otherwise equals its declared column/action total.
- Overflow is confined to the table region; the page and application shell do not scroll horizontally.
- Identity and Actions may remain sticky. Watchlist Data status/Freshness scrolls with ordinary columns so pinned regions cannot consume most of 1280px.
- Visually clipped text retains its complete DOM text and pointer title; screen-reader output is not truncated. Users can resize the column rather than traverse a tab stop for every value.

## Initial reviewed information design

- Watchlist consolidates Session, Source observation, and Freshness into one `Data status` column using the existing provenance component.
- Portfolio keeps Freshness as one resizable ordinary column.
- Ledger receives the full workspace width before it relies on its bounded table scroller.
