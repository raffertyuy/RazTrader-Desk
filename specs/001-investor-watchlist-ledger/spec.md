# Feature Specification: Investor Trading Watchlist and Portfolio Ledger

**Feature Branch**: `001-investor-watchlist-ledger`

**Created**: 2026-07-13

**Status**: Complete — verified 2026-07-13

**Input**: User description: "Build the complete local-first Investor Trading Watchlist and
Portfolio Ledger application described in `docs/initial_prompt.md`."

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Maintain an Informative Watchlist (Priority: P1)

As a swing trader, I can find supported US, Singapore, and forex instruments, add an
unambiguous result to my watchlist, and see useful prices with honest freshness and market
session labels so I can decide what deserves attention without mistaking stale data for live
data.

**Why this priority**: The watchlist is the quickest path to daily value and establishes the
asset, provider, cache, and degraded-state behavior used throughout the product.

**Independent Test**: Starting with no saved assets, add one US equity, one Singapore ETF,
and one forex pair from search results, reorder them, refresh them, restart offline, and
verify the saved rows and cached freshness states remain understandable.

**Acceptance Scenarios**:

1. **Given** an empty watchlist and available market data, **When** the user searches for
   `MSFT`, selects the intended exchange result, and adds it, **Then** one row appears with
   display and provider symbols, identity, native currency, price, daily movement, session,
   source, freshness, and update time.
2. **Given** the user enters `ES3`, `BRK.B`, or `USD/SGD`, **When** a supported result is
   selected, **Then** the application preserves a friendly display symbol while using
   `ES3.SI`, `BRK-B`, or `USDSGD=X` for provider identity and deduplication.
3. **Given** multiple possible exchanges match a query, **When** search results are shown,
   **Then** the application identifies exchange, type, and currency and does not silently
   choose a result.
4. **Given** a prior successful quote and a later provider outage, **When** the watchlist is
   opened or refreshed, **Then** the last successful value remains visible as cached or stale
   with its source, original update time, and a non-disruptive error explanation.
5. **Given** an asset also has portfolio history, **When** it is removed from the watchlist,
   **Then** only watchlist membership is removed and all ledger history remains intact.

---

### User Story 2 - Analyze a Selected Asset (Priority: P1)

As an investor, I can inspect an interactive price-and-volume chart, technical indicators,
applicable market and fundamental metrics, dividends, analyst targets, earnings, and recent
news so that technical and fundamental context is available in one place.

**Why this priority**: Asset analysis is a central product promise and turns a price list into
a useful swing-trading and research workspace.

**Independent Test**: Select an instrument backed by deterministic recorded data and verify
chart interaction, range and indicator controls, metrics, dividend calculations, targets,
earnings, news, unavailable values, and safe external links without live provider access.

**Acceptance Scenarios**:

1. **Given** sufficient daily history, **When** the user selects each required range and
   toggles SMA 20/50/200, EMA 20, RSI 14, MACD, and volume, **Then** price overlays and
   oscillator panes render with crosshair, tooltip, axes, zoom, pan, and responsive sizing.
2. **Given** insufficient observations for an indicator, **When** it is enabled, **Then** no
   misleading value is calculated and the insufficiency is explained.
3. **Given** an ETF, forex pair, or instrument lacking a metric, **When** detail data renders,
   **Then** meaningless values say `Not applicable` and missing provider values say
   `Not available` rather than zero.
4. **Given** dividend events, **When** the dividend section opens, **Then** individual events,
   currency, annual totals, recorded-year count, and consecutive payment years are presented
   as sourced or calculated values without unsupported growth claims.
5. **Given** duplicate or unsafe provider news, **When** the feed renders, **Then** duplicates
   are removed, third-party markup is not executed, and allowed article links open safely with
   publisher and publication time.

---

### User Story 3 - Maintain a Correct Portfolio Ledger (Priority: P1)

As an investor, I can initialize or reset a position, record buys and sells, and inspect a
chronological audit trail whose quantities, weighted-average cost, realized result, and
unrealized result remain correct after edits, deletions, and backdated events.

**Why this priority**: Accounting correctness is the highest-risk product capability and the
foundation for every portfolio summary.

**Independent Test**: Execute the required snapshot/buy/sell/reset/buy regression sequence,
including a backdated edit, and verify every intermediate quantity, basis, average, realized
result, and final unrealized result without market-provider access.

**Acceptance Scenarios**:

1. **Given** a snapshot of 100 shares at 10.00, **When** 50 shares are bought at 14.00 and 30
   are sold at 15.00 with no fees, **Then** quantity is 120, remaining basis is 1,360.00,
   average cost remains 11.333333..., and realized profit is 110.00.
2. **Given** that ledger, **When** an 80-share snapshot at 12.50 resets current inventory and
   20 shares are then bought at 10.00, **Then** quantity is 100, average cost is 12.00,
   recorded realized profit remains 110.00, and a current price of 13.00 produces unrealized
   profit of 100.00.
3. **Given** an attempted sale greater than available quantity, **When** it is submitted,
   **Then** the event is rejected without a partial write or a short position.
4. **Given** events with identical or backdated timestamps, **When** one is created, edited,
   or deleted, **Then** the affected position is deterministically recomputed using stable
   secondary ordering and the audit history remains understandable.
5. **Given** an existing position, **When** a reset snapshot is requested, **Then** the user
   receives a clear confirmation that history remains while the new snapshot supersedes prior
   inventory, and no artificial trade, cash flow, or realized result is created.

---

### User Story 4 - Bulk Initialize Positions Safely (Priority: P1)

As a user migrating an existing portfolio, I can upload or paste a standards-compliant CSV,
review normalized rows and warnings, and atomically create or reset multiple snapshot
positions even when market data is unavailable.

**Why this priority**: The supplied 14-position portfolio is the primary onboarding path and
must not fabricate trades or corrupt accounting.

**Independent Test**: Preview and confirm the exact sample CSV in a clean local data store,
repeat it in safe mode, repeat it in reset mode, and try an invalid row; verify counts,
symbols, currencies, notes, timestamps, cost bases, provenance, idempotency, and rollback.

**Acceptance Scenarios**:

1. **Given** the exact 14-row sample from the request, **When** it is confirmed in safe mode,
   **Then** 14 positions, 14 snapshots, and 14 unique watchlist memberships exist with no buys,
   sells, or realized result; USD basis is exactly 137,413.15 and SGD basis is exactly 543.20.
2. **Given** blank dates in that file, **When** the import is confirmed, **Then** all blank-date
   rows receive one shared effective timestamp captured once for the batch.
3. **Given** quoted commas, `BRK.B`, `ES3`, fractional decimals, and unavailable enrichment,
   **When** the file is previewed and imported, **Then** notes and precision are preserved,
   symbols normalize to `BRK-B` and `ES3.SI`, currencies are explicitly inferred, unresolved
   identity is marked pending, and no market value is invented.
4. **Given** the sample was already imported, **When** it is confirmed again using the safe
   default, **Then** all 14 rows are skipped with a completion summary and no new snapshot or
   watchlist membership.
5. **Given** one fatal invalid row, **When** confirmation is attempted, **Then** the whole
   batch rolls back and errors identify the CSV row and field.

---

### User Story 5 - Understand Multi-Currency Portfolio Performance (Priority: P2)

As an investor with USD and SGD assets, I can see current positions and results in native
currencies and in a persistent chosen base currency, including the conversion rate, timestamp,
and freshness, so unlike currencies are never silently added together.

**Why this priority**: A combined portfolio total is useful only when its currency treatment
is explicit and correct.

**Independent Test**: Populate USD and SGD positions with recorded quotes and FX rates, switch
the base currency, then remove or stale one rate and verify native subtotals, converted totals,
daily movement, timestamps, and incomplete-aggregate warnings.

**Acceptance Scenarios**:

1. **Given** USD and SGD positions and a valid conversion quote, **When** the Portfolio tab
   opens, **Then** it shows native subtotals and converted market value, basis, realized and
   unrealized results in the selected base currency with rate, source, time, and freshness.
2. **Given** the default preferences, **When** the app first starts, **Then** base currency is
   SGD and a valid user change persists across restarts.
3. **Given** a required conversion is unavailable, **When** totals are calculated, **Then**
   native subtotals remain visible and the combined aggregate is identified as incomplete
   rather than adding unlike values or substituting zero.

---

### User Story 6 - Record Rationale and Exit Plans (Priority: P2)

As a disciplined trader, I can maintain safe rich-text rationale, structured personal targets,
risks, holding horizon, exit and invalidation conditions, and review dates so my plan is
separate from provider facts and analyst targets.

**Why this priority**: Trading discipline and review context are core to the target user's
workflow even though they do not affect accounting.

**Independent Test**: Create and edit a thesis and multiple targets containing formatting and
hostile markup, restart the app, and verify safe persistence, labeling, target distinction,
and usable position detail.

**Acceptance Scenarios**:

1. **Given** user-entered Markdown and attempted script markup, **When** a rationale is saved
   and rendered, **Then** supported formatting is retained, executable markup is neutralized,
   and the content is labeled user-entered.
2. **Given** personal and analyst targets, **When** position detail renders, **Then** source,
   target value, horizon or date, and as-of information make the two categories visually and
   semantically distinct.

---

### User Story 7 - Back Up and Share Read-Only Local Context (Priority: P2)

As the owner of the data, I can export and transactionally restore a versioned backup, and I
can generate a read-only machine-readable context for a local AI assistant without exposing
secrets or enabling ledger mutation.

**Why this priority**: Local ownership needs recovery and portability, while local AI context
adds analysis value without adding a cloud dependency or trading capability.

**Independent Test**: Export populated data, restore it into a clean store, reject malformed
and incompatible backups atomically, and inspect the local context for provenance, freshness,
content classification, completeness, and absence of secrets or write operations.

**Acceptance Scenarios**:

1. **Given** a populated app, **When** a backup is exported and restored into a clean store,
   **Then** assets, watchlist order, ledger, notes, targets, preferences, and required metadata
   are preserved by a documented compatible schema version.
2. **Given** an oversized, malformed, or unsupported backup, **When** restore is attempted,
   **Then** validation fails before mutation and no partial state remains.
3. **Given** cached quotes and news plus user-entered notes, **When** local AI context is
   generated, **Then** it is read-only, machine-readable, time- and source-labeled, classifies
   user/provider/calculated/AI content, omits secrets and irrelevant paths, and exposes no
   trade or ledger mutation operation.

---

### User Story 8 - Use the App Accessibly on Desktop and Mobile (Priority: P2)

As a local user, I can navigate Watchlist and Portfolio in light, dark, or system theme on
desktop, tablet, and mobile, install the app where supported, and reopen a safe application
shell offline without horizontal overflow or hidden status information.

**Why this priority**: The product is intended for daily desktop and mobile reference, and
accessibility, degraded states, and installability are part of dependable use.

**Independent Test**: Complete representative watchlist, detail, ledger, import, backup, and
theme flows by keyboard at desktop and approximately 390x844; install or inspect the manifest;
then simulate (a) an internet/provider outage while the local server and SQLite remain available,
verifying local portfolio access and honestly labeled persisted market-data fallback, and (b)
browser-offline operation in which the local server is unreachable, verifying that only the
public shell and static assets load and no private, API, provider, or mutation response is cached
or replayed.

**Acceptance Scenarios**:

1. **Given** any primary control, **When** navigating by keyboard, **Then** the control has an
   accessible name, visible focus, logical order, and sufficient contrast in every theme.
2. **Given** a 390x844 viewport, **When** all primary pages and dialogs are used, **Then**
   content remains readable, touch targets usable, charts responsive, and no primary workflow
   requires horizontal page scrolling.
3. **Given** an installed app with local portfolio data and a prior successful market-data
   result, **When** internet or provider connectivity is unavailable but the local server and
   SQLite remain reachable, **Then** local portfolio workflows remain available and persisted
   market values are labeled cached, stale, or offline with their original provenance; **and
   when** browser-offline operation also makes the local server unreachable, **Then** only the
   public shell and static assets load, private portfolio, API, and provider responses remain
   unavailable, writes fail visibly without being queued or replayed, and the service worker
   serves none of those private responses from its cache.

### Edge Cases

- A search query is blank, malformed, too long, ambiguous, or returns an unsupported asset.
- The same provider asset is added under different aliases, case, punctuation, or forex form.
- Yahoo times out, throttles, returns partial fields, changes a response, or reports a market
  timestamp older than the cached response.
- The page becomes hidden while polling or connectivity changes during revalidation.
- Extended-hours values are absent, not applicable to Singapore instruments, or confused with
  regular-session daily change; forex spans weekday sessions differently from equities.
- Chart data has gaps, duplicate timestamps, no volume, split adjustments, or insufficient
  history for one or more indicators.
- An event has an invalid date, non-finite number, excessive precision, zero quantity, negative
  amount, unsupported currency, duplicate identifier, or a same-time ordering conflict.
- A backdated edit makes a later sale an oversell; the whole requested mutation is rejected
  without corrupting prior state.
- A snapshot is zero quantity, precedes older trades, or differs from calculated inventory;
  confirmation and audit labeling distinguish inventory adjustment from a trade.
- A CSV includes a byte-order mark, CRLF/LF line endings, embedded commas or newlines, extra or
  missing columns, duplicate headers, formula-like values, thousands separators, excessive
  rows, oversized fields, repeated symbols, invalid dates, or a provider outage.
- Safe import sees an asset with history but no current quantity, or reset-mode rows share the
  same asset and timestamp.
- A conversion pair must be inverted, is stale, unavailable, or creates only a partially
  convertible portfolio.
- Notes or news contain HTML, scripts, unsafe schemes, malformed URLs, or unusually long text.
- Backup restore targets non-empty data, includes unknown schema versions or duplicate IDs, or
  is interrupted; confirmation and a transaction prevent ambiguous merging or partial state.
- The local database is missing, locked, read-only, corrupt, or from an older migration.
- A service-worker update arrives while the user has unsaved input.

## Requirements _(mandatory)_

### Functional Requirements

#### Product boundaries and navigation

- **FR-001**: The product MUST operate as a single-user informational application and MUST NOT
  connect to a brokerage, submit or execute orders, or present AI-generated content as
  financial advice.
- **FR-002**: The product MUST run locally without a paid service, cloud account, cloud
  authentication, or external database and MUST retain core user-entered functionality when
  market-data access is unavailable.
- **FR-003**: The primary navigation MUST provide first-class Watchlist and Portfolio tabs;
  initialization, resetting, trades, and bulk import MUST remain within Portfolio workflows.
- **FR-004**: The product MUST display a clear financial-data and AI-content disclaimer.
- **FR-005**: The product MUST provide persistent light, dark, and system theme preferences.
- **FR-006**: Primary views MUST provide explicit loading, empty, error, offline, cached,
  stale, unavailable, and destructive-confirmation states where applicable.

#### Assets, symbols, watchlist, and market data

- **FR-007**: Users MUST be able to search and select supported US stocks, US ETFs,
  Singapore-listed stocks and ETFs, and forex pairs without relying on hard-coded examples.
- **FR-008**: Search results MUST expose enough identity, exchange, type, and currency context
  to resolve ambiguity before saving an asset.
- **FR-009**: Each asset MUST retain a friendly display symbol and a canonical provider symbol,
  plus name, type, exchange, exchange timezone, native currency, provider identifier, and
  enrichment status when known.
- **FR-010**: Known aliases MUST include `BRK.B` to `BRK-B`, `ES3` with Singapore context to
  `ES3.SI`, and slash-form forex pairs such as `USD/SGD` to `USDSGD=X`.
- **FR-011**: Canonical provider identity MUST make watchlist insertion and automatic
  portfolio-to-watchlist insertion idempotent across aliases.
- **FR-012**: Users MUST be able to add, remove, reorder, sort, select, and manually refresh
  watchlist assets; removal MUST NOT delete portfolio history.
- **FR-013**: Each watchlist item MUST show symbol, name, type or exchange, last available
  price, native currency, regular-session daily amount and percentage movement, session,
  source, update time, and stale/error status.
- **FR-014**: Regular daily change MUST use regular-session previous close where supplied;
  extended-hours change MUST be separate and identify its comparison baseline.
- **FR-015**: Singapore instruments without extended-hours data MUST say not applicable or not
  available, and forex MUST be represented as a near-24-hour weekday market rather than a US
  equity session.
- **FR-016**: Yahoo Finance MUST be the primary zero-recurring-cost source for search, quotes,
  charts, fundamentals, dividends, earnings, analyst targets, and news.
- **FR-017**: Provider access MUST support timeouts, bounded retry with backoff, request
  deduplication, batching where available, conservative configurable refresh, and structured
  failure outcomes.
- **FR-018**: The selected visible asset SHOULD refresh about once per minute and the broader
  visible watchlist about every five minutes; polling MUST reduce or pause when the page is
  hidden and manual refresh MUST remain available.
- **FR-019**: Successful provider results MUST be cached with stale-while-revalidate behavior
  and persist enough safe data for a useful startup during an outage.
- **FR-020**: Market information MUST identify source, source timestamp where supplied, last
  successful update, session, and whether it is live-ish, delayed, cached, stale, unavailable,
  or not applicable; no missing value may be fabricated or replaced with zero.

#### Asset detail and analysis

- **FR-021**: Asset detail MUST provide responsive OHLCV candlesticks, volume, crosshair,
  tooltips, time and price axes, zoom, pan, interval/range controls, and at least 1 month,
  3 months, 6 months, year-to-date, 1 year, 5 years, and maximum available ranges.
- **FR-022**: Users MUST be able to toggle SMA 20, SMA 50, SMA 200, EMA 20, RSI 14, MACD, and
  volume; price indicators MUST overlay price and oscillators MUST use appropriate separate
  panes.
- **FR-023**: Indicators MUST NOT produce a value until sufficient valid history exists.
- **FR-024**: Detail MUST show applicable open, previous close, day range, 52-week range,
  volume, average volume, market capitalization, trailing/forward P/E, dividend rate/yield,
  ex-dividend date, EPS, next earnings date, analyst target range/central value/count/source/
  as-of date, and supplied horizon.
- **FR-025**: An analyst target without a supplied horizon MUST explicitly say that the source
  did not supply one.
- **FR-026**: Dividend history MUST show available ex/payment date, amount, currency, annual
  totals, number of recorded calendar years, and calculable consecutive annual payment years,
  with calculated values labeled.
- **FR-027**: Selected-asset news MUST show headline, publisher, time, safe summary and
  thumbnail when available, source, and safe original link, with deduplication and degraded
  states.

#### Portfolio ledger and accounting

- **FR-028**: Portfolio MUST show summary cards, current positions, native-currency subtotals,
  market value, cost basis, unrealized and realized results, available daily movement,
  position detail, ledger history, and incomplete-data states.
- **FR-029**: The ledger MUST support `BUY`, `SELL`, and `POSITION_SNAPSHOT` events with portable
  IDs and stable chronological ordering.
- **FR-030**: Buys and sells MUST record asset, positive quantity, non-negative unit price,
  effective date/time, native currency, optional non-negative fees, optional safe notes, and
  created/updated timestamps.
- **FR-031**: Snapshot creation and reset MUST use one workflow and event type containing
  effective date/time, non-negative total quantity, non-negative average unit cost, currency,
  optional note, and optional import provenance.
- **FR-032**: The latest snapshot at or before a calculation point MUST establish quantity and
  average cost; subsequent trades MUST apply in deterministic chronological and secondary-key
  order while earlier history remains auditable.
- **FR-033**: A snapshot MUST NOT create a buy, sale, cash flow, or realized result; prior
  realized results from actual sells MUST remain recorded.
- **FR-034**: Buys MUST apply weighted-average cost, including buy fees in acquisition cost;
  zero fees MUST preserve the exact standard weighted-average formula.
- **FR-035**: Sells MUST retain average unit cost for remaining quantity, subtract sell fees
  from proceeds, and record realized result as net proceeds minus average basis sold.
- **FR-036**: Selling more than available quantity and all zero, negative, non-finite, or
  unsupported monetary/quantity inputs MUST be rejected atomically; short positions are out
  of scope.
- **FR-037**: Creating, editing, deleting, or backdating an event MUST deterministically
  recompute the affected position and reject any resulting invalid sequence.
- **FR-038**: Unrealized result MUST equal current market value minus remaining total cost basis;
  equivalently, it is remaining quantity multiplied by the difference between current price and
  average unit cost. The amount and a meaningful percentage MUST be shown without losing
  internal precision.
- **FR-039**: Resetting an existing position, including a zero-quantity reset, MUST require a
  clear confirmation that prior records remain and the snapshot becomes the new baseline.
- **FR-040**: Creating any current position manually or by import MUST add its asset to the
  watchlist if absent without creating duplicates.

#### Bulk initial-position import

- **FR-041**: Portfolio MUST allow UTF-8 CSV file upload and CSV text paste for the exact
  columns `symbol`, `shares`, `avg_cost`, `date`, `notes`, and `asset_type`.
- **FR-042**: CSV parsing MUST support optional byte-order marks, quoted fields, embedded
  commas/newlines, common line endings, and blank optional fields according to RFC 4180 rather
  than splitting text on commas.
- **FR-043**: Symbols MUST be trimmed, conservatively validated, normalized with the asset-type
  hint, and preserved in display form where useful.
- **FR-044**: Shares MUST be finite decimals greater than zero; average cost MUST be a finite
  decimal at least zero; supplied fractional precision MUST not be silently rounded away.
- **FR-045**: Dates MAY be blank, `YYYY-MM-DD`, or an RFC 3339 date-time; ambiguous locale
  formats MUST be rejected. Date-only values MUST use the configured or browser-local timezone
  before UTC storage, and blank dates MUST share one confirmation-time timestamp per batch.
- **FR-046**: Import MUST accept at least `us_stock`, `sg_stock`, and `forex` hints and visibly
  distinguish inferred currency/identity from provider-confirmed enrichment.
- **FR-047**: Preview MUST show original and canonical symbol, shares, average cost, effective
  date, currency status, type, notes preview, create/skip/reset decision, warnings, and row- and
  field-specific validation errors before any write.
- **FR-048**: Structurally valid import MUST remain possible when enrichment is unavailable by
  using validated local metadata and marking assets pending rather than inventing identity or
  market values.
- **FR-049**: Confirmation MUST validate all rows and write every successful domain effect in
  one transaction; a fatal validation or write failure MUST roll back all assets, positions,
  snapshots, watchlist memberships, theses, and successful provenance created by that attempt.
- **FR-050**: Successful import provenance MUST record a portable batch ID, safe original
  filename when available, timestamp, row counts, mode, status, and validation/completion
  summary. After the rollback required by FR-049, a separate best-effort `FAILED` batch MAY be
  recorded containing only safe administrative metadata, counts, and stable error codes;
  failure to record it MUST NOT alter the rollback outcome. Provenance MUST NOT retain the
  uploaded file, raw CSV, notes, or local paths.
- **FR-051**: The safe default `Add new positions only` MUST skip normalized assets whose
  ledger-derived current quantity is greater than zero and report skipped rows without adding
  snapshots or memberships. An asset with closed history and zero current quantity MAY be
  initialized by a new snapshot without deleting that history.
- **FR-052**: `Set or reset matching positions` MUST use normal snapshot semantics, preserve
  history, preview resets, and require explicit destructive confirmation.
- **FR-053**: The exact 14-row sample from `docs/initial_prompt.md` MUST be checked in as a
  test-only fixture and reproduced unchanged in the regression guide.
- **FR-054**: A clean sample import MUST yield exactly 14 accepted rows, 14 current positions,
  14 snapshots, 0 buys, 0 sells, 0 imported realized result, and 14 unique watchlist entries.
- **FR-055**: The sample MUST preserve all notes and decimals exactly, resolve `BRK.B` to
  `BRK-B` and `ES3` to `ES3.SI`, infer USD for US rows and SGD for ES3, and produce native
  bases of exactly 137,413.15 USD and 543.20 SGD without directly adding them.
- **FR-056**: Re-importing the sample in safe mode MUST add nothing; reset mode MUST add
  snapshots while retaining history; any deliberately invalid row MUST roll back the batch.

#### Currency, rationale, targets, and preferences

- **FR-057**: Base currency MUST default to SGD, be configurable to a validated currency, and
  persist across restarts.
- **FR-058**: Base-currency aggregates MUST use sourced forex quotes and show rate, direction,
  source, conversion time, and stale state. A validated direct pair is preferred; a validated
  inverse MAY be used with its direction disclosed.
- **FR-059**: If any required conversion is unavailable, the app MUST retain native subtotals
  and identify the base aggregate as incomplete rather than combine unlike currencies.
- **FR-060**: Position and event rationale MUST support a safe rich-text subset and MUST be
  identified as user-authored rather than market fact or AI advice.
- **FR-061**: Position theses MUST support entry rationale, fundamental thesis, technical
  setup, risks, intended holding period, exit and invalidation conditions, and review date.
- **FR-062**: Personal price targets MUST be stored as structured records with value,
  currency, optional target date/horizon, status, and notes and MUST remain visually distinct
  from analyst targets.

#### Backup, local AI context, PWA, and portability

- **FR-063**: Users MUST be able to export a versioned JSON backup containing portfolio,
  ledger, notes, targets, preferences, watchlist, and required asset metadata.
- **FR-064**: Restore MUST validate schema version, structure, identifiers, values, limits,
  and relationships before a single transactional replacement; malformed, oversized, or
  incompatible input MUST not partially mutate data.
- **FR-065**: Backup restore into non-empty data MUST require explicit confirmation and use
  replacement semantics rather than an ambiguous implicit merge.
- **FR-066**: A documented read-only machine-readable local context MUST include watchlist,
  current positions, ledger, rationale, personal targets and exits, cached quotes, recent
  cached news, timestamps, source, and freshness.
- **FR-067**: Local AI context MUST classify user-entered, provider-sourced, calculated, and AI
  content; omit secrets and irrelevant filesystem paths; and expose no mutation or trade
  operation.
- **FR-068**: The application MUST be installable where the platform permits, with name,
  short name, icons, theme colors, standalone presentation, responsive viewport, an offline
  shell, and safe update behavior.
- **FR-069**: When internet or provider connectivity is unavailable but the local server and
  SQLite remain reachable, local user data and persisted market-data fallback MUST remain
  available through the server with honest cached, stale, or offline labels. When browser-
  offline operation makes the local server unreachable, only the public shell and static assets
  MAY be served from service-worker storage. The service worker MUST NEVER cache or serve
  private, API, or provider responses and MUST NEVER queue or replay mutations.
- **FR-070**: Normal local startup MUST bind only to loopback; any opt-in LAN startup MUST bind
  explicitly, warn about trusted networks and absent authentication, and remain optional.
- **FR-071**: The design MUST keep user data portable for a future authenticated hosted store,
  but no hosted deployment, hosted authentication, or cloud database is part of this feature.

### Quality, Security & Resilience Requirements _(mandatory)_

- **QR-001**: Decimal calculations MUST preserve supplied quantity and cost precision and use
  documented deterministic rounding only at display or explicit storage boundaries.
- **QR-002**: Normal automated verification MUST use deterministic provider fixtures and MUST
  not depend on live Yahoo availability; any live-provider smoke check is optional and clearly
  separate.
- **QR-003**: Provider requests MUST be server-controlled, use validated symbols and allowlisted
  Yahoo hosts, and MUST NOT accept arbitrary fetch URLs or bypass access controls, CAPTCHAs,
  robots protections, or anti-bot mechanisms.
- **QR-004**: State-changing requests MUST validate bodies and same-origin intent; database
  access MUST be parameterized; failures MUST avoid stack traces, secrets, notes, and local
  filesystem paths.
- **QR-005**: CSV input MUST be limited to 1 MiB, 1,000 data rows, exactly the documented six
  columns, 32 characters per symbol, and 8 KiB per notes field; JSON restore MUST be limited to
  10 MiB. Limits MUST be enforced before expensive or mutating work.
- **QR-006**: User and provider text MUST be sanitized or rendered as text; external links MUST
  allow only safe web schemes and open with `noopener` and `noreferrer`; formula-like CSV text
  MUST never execute.
- **QR-007**: Primary workflows MUST be operable by keyboard with semantic names, logical focus,
  visible focus, adequate contrast, non-color-only gain/loss status, and touch-friendly controls.
- **QR-008**: Desktop, tablet, and approximately 390x844 mobile layouts MUST avoid horizontal
  page overflow and keep charts, tables/cards, drawers, and dialogs usable.
- **QR-009**: The normal selected-symbol refresh MUST not issue more than one provider refresh
  per minute and broad watchlist refresh not more than once per five minutes unless the user
  explicitly requests a manual refresh; hidden pages MUST not continue aggressive polling.
- **QR-010**: A fresh local setup MUST let a junior developer reach an empty working Watchlist
  and Portfolio from documented commands within 15 minutes after prerequisites are installed.
- **QR-011**: Unit, integration/contract, and end-to-end tests MUST cover the prompt's named
  accounting, indicator, normalization, cache, import, persistence, backup, API, accessibility,
  theme, mobile, PWA, refresh, offline, and security-oriented cases.
- **QR-012**: Formatting, linting, strict type analysis, all required automated test layers,
  production build, dependency review, security review, and desktop/mobile visual regression
  MUST pass before the feature is complete.
- **QR-013**: Databases, caches, backups, environment secrets, logs containing portfolio
  details, and browser artifacts MUST be excluded from version control.
- **QR-014**: README, repository agent guidance, detailed architecture/data/accounting/import/
  AI/security/testing/PWA/hosting documents, and an exact repeatable regression guide MUST
  describe the final verified behavior and commands without obsolete boilerplate.

### Out of Scope _(mandatory)_

- Brokerage connectivity, order entry, execution, automated trading, or position syncing.
- Short selling, options, futures, crypto spot holdings, tax-lot accounting, wash-sale or tax
  reporting, dividend cash-ledger events, and multi-user collaboration.
- Guaranteed real-time or exchange-grade market data and any paid market-data service.
- Cloud hosting, cloud authentication, production authorization, production backups, or an
  implemented Supabase/Cloudflare deployment.
- Generated investment recommendations or presentation of AI content as financial advice.
- Bypassing provider protections or maintaining a fragile scraper as the normal data source.

### Requirement Traceability _(mandatory)_

| Requirement group | User stories / scenarios | Success criteria       | Planned evidence                                                        |
| ----------------- | ------------------------ | ---------------------- | ----------------------------------------------------------------------- |
| FR-001–FR-020     | US1, US8                 | SC-001, SC-002, SC-013 | Unit provider/cache tests, API integration tests, Watchlist E2E         |
| FR-021–FR-027     | US2                      | SC-003, SC-004         | Indicator unit tests, detail integration fixtures, chart/news E2E       |
| FR-028–FR-040     | US3, US5                 | SC-005, SC-006, SC-009 | Accounting unit matrix, repository integration, ledger E2E              |
| FR-041–FR-056     | US4                      | SC-007, SC-008         | Parser unit tests, transactional import integration, exact sample E2E   |
| FR-057–FR-062     | US5, US6                 | SC-009, SC-010         | Currency and sanitization tests, Portfolio/thesis E2E                   |
| FR-063–FR-071     | US7, US8                 | SC-011, SC-012, SC-013 | Backup/context integration, PWA/offline/restore E2E                     |
| QR-001–QR-014     | All                      | SC-001–SC-017          | Quality commands, security review, browser and documentation regression |

### Key Entities _(include if feature involves data)_

- **Asset**: A canonical supported instrument with friendly and provider symbols, market
  identity, native currency, timezone, provider ID, and enrichment status.
- **Watchlist Membership**: An idempotent relationship between the user and an asset with
  ordering and creation metadata.
- **Ledger Event**: An immutable-identity, editable audit record representing a buy, sell, or
  inventory snapshot with effective ordering, decimal amounts, currency, fees, and notes.
- **Current Position**: A deterministic projection of an asset's ordered ledger events,
  including quantity, average basis, native total basis, and realized result.
- **Position Thesis**: User-authored structured rationale, risks, timeframe, review and exit
  conditions associated with an asset position.
- **Personal Target**: A structured user-authored price objective with currency, horizon/date,
  lifecycle status, and notes, distinct from provider analyst targets.
- **Market Data Record**: A normalized quote, chart, fundamental, dividend, earnings, analyst,
  forex, or news result with provider, source timestamp, retrieval time, and freshness state.
- **Cache Entry**: Persisted safe provider result and metadata supporting freshness decisions,
  stale-while-revalidate, deduplication, and offline fallback.
- **Import Batch**: Provenance and outcome for an atomic CSV operation, including row decisions,
  mode, timestamps, counts, warnings, and safe filename.
- **User Preference**: Persistent base currency, theme, refresh intervals, and relevant locale/
  timezone choices.
- **Backup Envelope**: A bounded, versioned representation of portable user data and required
  relationships for atomic replacement restore.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A user can add US, Singapore, and forex assets through unambiguous search and see
  each saved asset after restart with no duplicate canonical memberships.
- **SC-002**: During a simulated provider outage, 100% of previously cached watchlist items
  remain distinguishable as cached/stale with source and last-success time, and no missing
  value is displayed as zero or live.
- **SC-003**: All seven required chart ranges and all seven required indicator/volume toggles
  behave correctly with deterministic fixtures, including explicit insufficient-history cases.
- **SC-004**: Every fundamental, target, dividend, earnings, and news field in a recorded
  fixture is either rendered with provenance or explicitly labeled unavailable/not applicable;
  unsafe or duplicate news never renders executable content or duplicate stories.
- **SC-005**: The required accounting regression produces exactly 110.00 realized profit,
  1,360.00 remaining basis before reset, 12.00 final average cost, and 100.00 final unrealized
  profit without internal precision loss.
- **SC-006**: 100% of tested oversells, invalid numeric inputs, and invalid backdated sequences
  are rejected with unchanged ledger and position state.
- **SC-007**: The exact sample import produces 14 positions, 14 snapshots, 0 buys, 0 sells,
  0 artificial realized result, 14 unique watchlist memberships, 137,413.15 USD basis, and
  543.20 SGD basis with exact notes and decimals.
- **SC-008**: Safe sample re-import creates zero records; reset-mode re-import preserves
  history; and every tested fatal row or write failure leaves zero partial batch effects.
- **SC-009**: For every tested mixed-currency portfolio, unlike native totals are never added
  without conversion; unavailable conversion yields correct native subtotals and an explicitly
  incomplete base total.
- **SC-010**: Stored notes and targets survive restart with 100% field preservation while all
  tested script markup and unsafe URLs are neutralized and content provenance remains visible.
- **SC-011**: A valid backup restores all covered user records into a clean store with matching
  counts and values; all malformed, oversized, incompatible, or interrupted restore cases
  produce no partial state.
- **SC-012**: Read-only local AI context includes every documented data category with source and
  freshness, contains no configured secret or absolute local path, and offers no mutating action.
- **SC-013**: At desktop, tablet, and 390x844 mobile sizes, every primary flow is keyboard- and
  touch-usable with no horizontal page overflow and all theme modes persist. In every tested
  internet/provider outage with the local server and SQLite available, local portfolio data
  remains usable and persisted market data is clearly labeled cached, stale, or offline. In
  every tested browser-offline case where the local server is unreachable, only the public shell
  and static assets load, zero private, API, or provider responses are served from service-worker
  storage, and no mutation is queued or replayed.
- **SC-014**: A fresh setup, migration, local start, sample import, full automated verification,
  production build, and optional LAN start are all reproducible from documented commands.
- **SC-015**: All named unit, integration/contract, and end-to-end scenarios pass without live
  Yahoo access, and the production build completes without errors.
- **SC-016**: Final security review finds no unresolved critical or high issue in input handling,
  SQL, rendering, URL fetching, origin checks, imports, secrets, errors, service-worker caching,
  provider content, local database handling, or documented future hosting.
- **SC-017**: With the maximum supported 1,000-row CSV on a documented reference development
  machine, preview completes within 5 seconds and confirmation either commits or rolls back
  atomically within 10 seconds, excluding optional provider enrichment time.

## Assumptions

- This is a trusted single-user local application with no application login. Normal startup is
  loopback-only; optional LAN access is explicitly unauthenticated and for trusted networks.
- Offline operation assumes the local application server remains running: the shell, local
  portfolio data, and persisted cached market data remain useful without internet. The product
  does not promise private portfolio access when the local server itself is unreachable and
  does not solve that case by service-worker caching sensitive portfolio responses.
- The application serializes local mutations for its single writer; simultaneous multi-user or
  multi-process conflict resolution is outside scope.
- The user's operating-system account and filesystem permissions protect the local data file;
  application-level encryption at rest and password recovery are outside this feature.
- Local user data is retained until explicitly changed, reset, restored, or deleted; caches may
  expire or be pruned independently without deleting ledger history.
- Date-only events and imports use the saved application timezone when configured, otherwise
  the browser-local timezone at confirmation. All stored effective instants are normalized.
- Fees are supported and denominated in the transaction's native currency. Taxes and exchange
  fees in other currencies are outside scope.
- JSON restore replaces the complete local user dataset after preview and confirmation; it does
  not silently merge with existing records.
- Provider-supplied adjusted price history is used consistently for analysis where available;
  the UI discloses the selected price basis rather than attempting tax-lot adjustments.
- A safe Markdown subset is sufficient for rich rationale. Raw HTML authoring is unnecessary.
- The concrete input limits in QR-005 are conservative single-user defaults and may later be
  made configurable only if verification preserves denial-of-service protections.
- Future hosting guidance assumes per-user authentication, authorization, row-level isolation,
  secret management, rate limiting, backups, and provider-runtime revalidation before launch.
- No jurisdiction-specific financial, tax, record-retention, or accessibility certification is
  claimed; the product remains an informational personal tool with the stated disclaimer.
