You are a senior full-stack engineer, product designer, data engineer, QA engineer, and security reviewer. Build the complete application described below in the current workspace.

This is an implementation task, not a planning or mockup exercise. Inspect the repository first, preserve compatible existing work, and implement the application end to end. Make sensible decisions without asking questions unless a genuinely blocking ambiguity cannot be resolved from this specification.

# Working method

Work deliberately in small, verifiable steps.

Before making substantial architectural decisions:

1. Inspect the existing repository, instructions, configuration, and dependencies.
2. Identify the simplest architecture that satisfies all current requirements.
3. Consider how the decision affects accounting correctness, local development, testing, security, PWA behavior, and future hosting.
4. Implement the smallest coherent piece.
5. Verify it before building on top of it.

Always take a step back and reassess when:

- An approach becomes unnecessarily complicated.
- Several patches are accumulating around the same problem.
- A dependency or API behaves differently from what was expected.
- The same test continues to fail.
- A workaround weakens accounting correctness, security, maintainability, or user experience.
- You become stuck or uncertain about the architecture.

When this happens:

1. Restate the actual requirement internally.
2. Find the root cause rather than patching symptoms.
3. Simplify the design if possible.
4. Replace or redesign the problematic component when simplification is insufficient.
5. Re-run the relevant tests after the change.
6. Update documentation if the architecture or workflow changed.

Do not preserve a bad implementation merely because time has already been spent on it. Prefer a simple, correct, tested design over a complicated workaround.

Do not output private chain-of-thought or lengthy internal reasoning. Communicate decisions through concise architectural explanations, documentation, appropriate code comments, and the final implementation report.

Before finishing:

1. Run the application.
2. Exercise its principal workflows.
3. Run linting, formatting checks, type checking, unit tests, integration tests, end-to-end tests, and a production build.
4. Fix all failures attributable to this project.
5. Perform a security review and address discovered vulnerabilities.
6. Review every requirement in this prompt and close any omissions.
7. Review `README.md`, `AGENTS.md`, and the detailed documents in `docs/` against the final implementation.
8. Remove obsolete instructions and update documentation that became inaccurate during development.
9. Deliver a concise completion report containing implemented features, commands run, test results, known limitations, and exact local startup instructions.

Do not stop after scaffolding, generating a plan, or building only the UI.

# Product

Build a polished personal Investor Trading Watchlist and Portfolio Ledger application optimized for swing trading and fundamental analysis.

The application is for a single user and must run locally with no paid services. Architect it so it could later be hosted using a free or nearly free combination such as Cloudflare and Supabase, but do not require Supabase, Cloudflare, cloud authentication, or any external database for the current local version.

The application is informational and must not:

- Connect to a brokerage
- Execute trades
- Submit orders
- Present generated AI content as financial advice

# Preferred implementation stack

If the repository already contains a viable application stack, extend it rather than replacing it without good reason.

If starting from an empty repository, use a cohesive TypeScript stack with:

- A current stable version of Next.js using the App Router
- Strict TypeScript
- React
- Tailwind CSS
- Accessible reusable UI components
- A free, open-source charting library capable of interactive candlestick charts and indicator overlays
- SQLite for local persistence
- A typed SQLite ORM or query layer with migrations
- Zod or an equivalent runtime validation library
- A robust RFC 4180-compatible CSV parser
- A PWA manifest and service worker
- Vitest or an equivalent unit and integration test runner
- Playwright for browser end-to-end testing

Prefer maintainability and portability over unnecessary abstraction. Pin dependencies using the project lockfile. Do not add paid SDKs or services.

Keep these concerns separated:

- Market-data provider access
- Market-data normalization
- Caching
- Persistence
- Portfolio accounting
- Bulk import parsing and validation
- Currency conversion
- Application services
- API or server actions
- UI components

Do not let React client components call Yahoo Finance directly.

# Core navigation and user experience

The application must have at least two first-class top-level tabs:

1. Watchlist
2. Portfolio

A settings drawer, modal, or secondary page may be added for preferences, but initialization and resetting of positions must not be split into separate tabs.

Provide:

- Light mode
- Dark mode
- System theme mode
- Persistent theme preference
- Responsive desktop, tablet, and mobile layouts
- Keyboard-accessible controls
- Visible focus states
- Accessible labels
- Sufficient color contrast
- Loading, empty, error, offline, and stale-data states
- Non-color-only indicators for gains and losses
- Clear timestamps and data-freshness labels
- User-friendly confirmations for destructive actions
- A financial-data and AI-content disclaimer

On desktop, the Watchlist may use a master/detail layout. On mobile, use cards, drawers, or stacked sections that remain easy to navigate without horizontal overflow.

# Supported assets

Support:

- US stocks
- US ETFs
- Singapore-listed stocks and ETFs
- Forex pairs

The application must work with examples such as:

- VOO
- MSFT
- NVDA
- IAUM
- DRAM
- ES3, normalized to a Yahoo symbol such as `ES3.SI`
- USD/SGD, normalized to `USDSGD=X`
- USD/JPY, normalized to `USDJPY=X`
- SGD/PHP, normalized to `SGDPHP=X`

Do not rely only on hard-coded examples. Implement symbol search and selection so the user can add other supported assets.

Store both a user-friendly display symbol and the canonical provider symbol. Also store, when available:

- Asset name
- Asset type
- Exchange
- Exchange timezone
- Native quotation currency
- Provider identifier
- Resolution or enrichment status

Resolve ambiguous symbols through search results rather than silently choosing the wrong exchange.

Support common aliases and provider normalization, including:

- `BRK.B` to Yahoo’s canonical `BRK-B`
- `ES3` to `ES3.SI`
- User-friendly forex pairs to Yahoo `=X` symbols

Preserve the user’s original display symbol where helpful while using the canonical symbol for provider requests and deduplication.

# Market-data policy

The total recurring cost for market-data APIs must be exactly $0.

Use Yahoo Finance as the primary source for:

- Symbol search
- Quotes
- Daily changes
- Intraday and historical OHLCV data
- Pre-market and post-market quote fields where Yahoo provides them
- Fundamentals
- Dividend history
- Analyst price targets
- Earnings dates
- News

Do not use Alpha Vantage as the normal provider because its low free daily request allowance is insufficient.

Yahoo Finance’s accessible endpoints are unofficial, may be delayed, may be rate-limited, and may change. Reflect this honestly:

- Do not claim guaranteed exchange-grade real-time data.
- Label delayed, stale, cached, pre-market, regular-market, and post-market values.
- Show the source and last successful update time.
- Display `Not available` where Yahoo does not supply a value.
- Never fabricate fundamentals, targets, sessions, prices, or timestamps.
- Treat extended-hours data as applicable only where supported.
- For Singapore instruments without extended-hours data, show `Not applicable` or `Not available`.
- Handle forex as a near-24-hour weekday market rather than pretending it follows US equity sessions.

Implement a typed `MarketDataProvider` boundary and a Yahoo Finance implementation behind it. Normalize provider responses into internal domain types so Yahoo can be replaced later without rewriting the UI.

Provider capabilities must include:

- Search
- Batch quotes where possible
- Historical charts
- Fundamentals
- Dividends
- Earnings data
- Analyst targets
- Relevant news

All provider calls must be server-side. Use:

- Timeouts
- Bounded retries with backoff
- Request deduplication
- Batching where possible
- Conservative refresh intervals
- Structured error handling

Suggested refresh behavior:

- Refresh a selected active symbol approximately once per minute while the page is active.
- Refresh the broader watchlist approximately every five minutes.
- Reduce or pause polling when the page is hidden.
- Provide manual refresh.
- Make intervals configurable.
- Avoid aggressive polling likely to trigger rate limits.

Cache successful responses locally. Use stale-while-revalidate behavior so previously downloaded data remains available during outages. Persist enough cache data for a useful startup experience without network access.

Do not scrape as the first choice. If scraping becomes necessary:

- Perform it server-side.
- Restrict requests to known Yahoo Finance pages.
- Apply strict timeouts and rate limits.
- Parse defensively.
- Sanitize extracted content.
- Do not bypass authentication, CAPTCHAs, access controls, robots protections, or anti-bot systems.
- Document the scraper, its fragility, and fallback behavior.
- Prefer stale cached data to repeated failing requests.

Do not embed secrets. If an optional free fallback provider is added, the app must still work without it. Document configuration in `.env.example`, `README.md`, and the appropriate detailed document under `docs/`.

# Watchlist

Allow the user to:

- Search for and add an asset
- Remove an asset without deleting portfolio history
- Reorder or sort watchlist items
- Select an asset to view details
- Refresh prices manually
- See whether data is live-ish, delayed, stale, cached, or unavailable

Each watchlist row or card should show:

- Symbol
- Name
- Asset type or exchange
- Current or last available price
- Native currency
- Absolute daily change
- Daily percentage change
- Current market session
- Last-updated timestamp
- Stale or error state

Use the regular-session previous close as the normal daily-change baseline where available. Show extended-hours change separately and identify its comparison baseline.

Whenever a position is created manually or through bulk import, automatically add its asset to the Watchlist if absent. This must be idempotent and must not create duplicates.

# Asset detail experience

Provide a Google Finance-inspired layout without copying Google branding.

## Interactive chart

Provide an interactive OHLCV candlestick chart with:

- Crosshair
- Tooltips
- Time and price axes
- Zooming and panning
- Responsive resizing
- Volume
- Configurable intervals and ranges
- At minimum: 1 month, 3 months, 6 months, year to date, 1 year, 5 years, and maximum where available
- Technical-indicator toggles

Include:

- SMA 20
- SMA 50
- SMA 200 when sufficient history exists
- EMA 20
- RSI 14
- MACD
- Volume

Overlay price-based indicators on the price chart and show oscillators in appropriately separated panes. Do not calculate an indicator with insufficient history. Unit-test indicator calculations.

## Market and fundamental metrics

Display applicable metrics:

- Open
- Previous close
- Day range
- 52-week range
- Volume
- Average volume
- Market capitalization
- Trailing P/E
- Forward P/E
- Dividend rate
- Dividend yield
- Ex-dividend date
- Earnings per share
- Next earnings date for applicable stocks
- Analyst target low
- Analyst target mean or median
- Analyst target high
- Number of analysts
- Target source
- Target as-of date
- Target time horizon

Do not imply a known target horizon when the source does not provide one. Show `Horizon not supplied by source` where appropriate.

For ETFs, forex, and other instruments where a metric is meaningless, show `Not applicable` rather than a misleading value.

## Dividends

Show:

- Individual dividend history
- Ex-date or payment date where available
- Dividend amount
- Currency
- Annual totals
- Number of calendar years with a recorded dividend
- Consecutive annual dividend-payment years when calculable

Clearly label calculated statistics. Do not call an asset a dividend grower unless the data supports it.

## News

Provide a dynamic selected-asset news feed with:

- Headline
- Publisher
- Published time
- Short summary when available
- Safe thumbnail when available
- Original-article link
- Source attribution
- Loading, empty, stale, and error states

Open external links safely with `noopener` and `noreferrer`. Never render unsanitized publisher HTML. Deduplicate stories.

# Portfolio

The Portfolio tab must contain:

- Summary cards
- Current positions
- Overall market value
- Total cost basis
- Overall unrealized gain/loss
- Overall realized gain/loss based on recorded sells
- Daily portfolio change where data is available
- Native-currency values
- Configurable base-currency totals
- Position detail
- Ledger history
- Trade and position rationale
- Structured personal price targets
- Exit conditions
- Manual position entry
- Bulk initial-position import

Default the base currency to SGD, but allow the user to change and persist it.

For aggregation:

- Treat prices and cost bases as denominated in the asset’s native quotation currency.
- Convert totals using Yahoo Finance forex quotes.
- Show exchange rate, conversion timestamp, and stale state.
- Never add values in different currencies without conversion.
- If conversion is unavailable, show native-currency subtotals and identify the incomplete aggregate.

Support fractional quantities. Use decimal-safe arithmetic or a deliberate precision strategy. Document internal precision and display rounding.

# Ledger transaction model

Support:

- `BUY`
- `SELL`
- `POSITION_SNAPSHOT`

A buy or sell must contain:

- Asset
- Quantity
- Price per unit
- Trade date and time
- Native transaction currency
- Optional fees
- Optional rich rationale or notes
- Created timestamp
- Updated timestamp

Use UUIDs or another portable identifier strategy.

Do not allow zero or negative quantities. Unless short-position support is fully implemented, prevent selling more than the available quantity.

When events are created, imported, edited, deleted, or backdated, recalculate the affected position deterministically in chronological order. Use a stable secondary ordering key for identical timestamps.

Use weighted-average cost accounting.

With zero fees:

`New Average Price = ((Existing Shares × Existing Average Price) + (New Shares × New Price)) ÷ (Existing Shares + New Shares)`

If fees are supported:

- Add buy fees to acquisition cost.
- Subtract sell fees from sale proceeds.
- Document the treatment.
- Preserve the exact formula above when fees are zero.

For a sell:

- Reduce quantity by the amount sold.
- Keep weighted-average cost per unit unchanged for remaining units.
- Calculate realized P/L as net proceeds minus weighted-average cost of sold units.
- Do not count open-position movements as realized.
- Do not include dividends unless a future dividend-ledger feature explicitly supports them.

Unrealized P/L:

`Remaining Quantity × (Current Price − Current Average Cost)`

Show amount and percentage where meaningful.

# Initial position and reset

Initialization and reset are the same conceptual action and must use the same UI and event type.

Provide modes such as:

- `Set or reset current position`
- `Log a new trade`
- `Bulk import positions`

These belong within the Portfolio workflow, not separate top-level tabs.

A `POSITION_SNAPSHOT` contains:

- Effective date and time
- Current total quantity
- Current average cost per unit
- Currency
- Optional explanation or note
- Optional import-batch identifier and provenance

Snapshot semantics:

- The latest snapshot at or before a calculation point establishes quantity and average cost from that point forward.
- Apply subsequent trades sequentially.
- Preserve earlier events for audit and history.
- A snapshot supersedes earlier calculated inventory but does not delete history.
- A snapshot is not a buy, sell, cash flow, or realized gain/loss.
- Recorded realized P/L from actual sells remains recorded.
- Never invent unrecorded historical realized P/L.
- A mismatch between previous calculated inventory and a new snapshot is an inventory adjustment, not a trade.
- A zero-quantity reset, if supported, requires clear confirmation.

Before resetting an existing position, explain that earlier records remain but the new snapshot becomes the current inventory baseline.

# Bulk initial-position CSV import

Implement a user-facing bulk import workflow in the Portfolio tab for establishing or resetting multiple positions.

Support uploading a UTF-8 CSV file and, if practical, pasting CSV text directly.

The required CSV columns are:

- `symbol`
- `shares`
- `avg_cost`
- `date`
- `notes`
- `asset_type`

Support UTF-8 files with or without a byte-order mark. Parse quoted fields, embedded commas, normal line endings, and empty optional fields correctly using a robust CSV parser. Do not parse CSV by manually splitting strings on commas.

## CSV field semantics

### symbol

- Required
- Trim surrounding whitespace.
- Validate using a conservative symbol format.
- Normalize known aliases for provider access and deduplication.
- Preserve the original display symbol when useful.
- Examples:
  - `BRK.B` resolves to Yahoo `BRK-B`
  - `ES3` with `sg_stock` resolves to `ES3.SI`

### shares

- Required
- Must be a finite decimal greater than zero.
- Preserve fractional quantities.
- Do not silently round to an integer.

### avg_cost

- Required
- Must be a finite decimal greater than or equal to zero.
- Preserve supplied precision, including values such as `5.432`.
- Treat it as cost per share or unit, not total position cost.

### date

- Optional
- Accept a documented ISO date or ISO date-time format.
- Validate invalid or ambiguous values.
- When blank, assign one common import effective timestamp captured when the user confirms the import.
- Use the configured or browser-local timezone for interpreting date-only values, then store normalized UTC timestamps.
- Do not assign slightly different timestamps to each blank-date row.

### notes

- Optional
- Preserve the complete user-authored text.
- Handle quoted commas correctly.
- Sanitize notes before rendering.
- Treat notes as user-authored rationale, not verified market facts or AI-generated advice.
- Attach imported notes to the snapshot and, when appropriate, initialize the position-level thesis without overwriting an existing thesis silently.

### asset_type

Accept at least:

- `us_stock`
- `sg_stock`
- `forex`

Treat this as a market/category hint for symbol normalization and initial currency inference. It does not need to distinguish US stocks from US ETFs. Yahoo enrichment may later refine the type to stock or ETF.

Expected initial currency inference:

- `us_stock` → USD
- `sg_stock` → SGD
- `forex` → infer the quotation currency from the pair where possible

Record when currency or asset metadata was inferred rather than provider-confirmed. Reconcile it safely when provider enrichment succeeds.

## Import behavior

Each successfully imported row creates a `POSITION_SNAPSHOT`, not a `BUY`.

Therefore:

- Importing positions must not create artificial realized P/L.
- Importing positions must not create trade cash flows.
- Current quantity equals imported `shares`.
- Current average cost equals imported `avg_cost`.
- Total cost basis equals `shares × avg_cost`.
- Each imported asset is automatically added to the Watchlist.
- Watchlist insertion must be idempotent.
- Imported notes must remain visibly user-authored.

Provide a preview before committing. The preview must show:

- Original symbol
- Normalized provider symbol
- Shares
- Average cost
- Effective date
- Inferred or confirmed currency
- Asset type
- Notes preview
- Whether the row will create, skip, or reset a position
- Warnings
- Row-level validation errors

Do not require Yahoo to be online for the import to succeed. If provider enrichment is unavailable:

- Import structurally valid rows using validated local metadata.
- Mark unresolved assets as pending enrichment.
- Display a warning rather than inventing a company name or current price.
- Enrich later when the provider becomes available.

The import must be atomic:

- Validate all rows before writing.
- Use a database transaction.
- If a fatal validation or database error occurs, roll back the entire import.
- Do not leave a partially imported portfolio.
- Return errors with CSV row numbers and field names.

Track import provenance using an import-batch record or equivalent metadata, including:

- Batch ID
- Original filename when available
- Import timestamp
- Row count
- Success or failure status
- Validation summary

Do not store the original uploaded file unless clearly necessary. Never expose local filesystem paths.

## Existing-position behavior

Provide explicit import modes:

1. `Add new positions only` — safe default
2. `Set or reset matching positions`

For `Add new positions only`:

- Skip rows whose normalized asset already has a current position.
- Show skipped rows in the preview and completion summary.
- Do not create duplicate snapshots.

For `Set or reset matching positions`:

- Create a new `POSITION_SNAPSHOT` at the effective timestamp.
- Preserve prior ledger history.
- Apply normal snapshot/reset semantics.
- Require clear confirmation because this changes the current inventory baseline.

Re-importing the same file using the safe default must not duplicate positions, snapshots, or Watchlist entries.

## Sample CSV required for automated and manual testing

Include the following exact sample as a checked-in test fixture under an appropriate test-fixtures directory and reproduce it in `docs/regression-test.md`.

The fixture must be test-only and must not be automatically loaded as production user data.

```csv
symbol,shares,avg_cost,date,notes,asset_type
AAPL,42,274.07,,"Long-term core big tech, DCA on dips, no exit target",us_stock
AVGO,32,365.40,,"4-week swing on AI networking momentum, target +10% (~402), cut if closes below 340",us_stock
BRK.B,25,484.62,,"Long-term compounder / defensive ballast, hold indefinitely",us_stock
GOOG,40,337.63,,"Long-term big tech, DCA position, holding through AI buildout",us_stock
IAUM,270,45.39,,"Gold hedge, long-term DCA, keep ~5-10% of portfolio",us_stock
IBIT,296,41.58,,"Bitcoin allocation via ETF, long-term DCA, rebalance yearly",us_stock
INTC,202,61.35,,"4-week swing on foundry turnaround news, target +10% (~67.50), stop below 56",us_stock
MSFT,28,415.88,,"Long-term core big tech, DCA, no exit target",us_stock
NVDA,70,192.35,,"Long-term AI infrastructure holding, DCA on pullbacks, trim only if position exceeds 15% of portfolio",us_stock
RGTI,663,18.81,,"4-week quantum computing swing, target +10% (~20.70), tight stop at 16.50 - high volatility",us_stock
SPCX,10,150.30,,"4-week swing on SpaceX pre-IPO buzz, target +10% (~165), exit on time stop regardless",us_stock
TSLA,28,400.13,,"4-week swing into delivery numbers, target +10% (~440), stop below 370",us_stock
VOO,18,74.79,,"Core S&P 500 ETF, long-term DCA every month, never sell",us_stock
ES3,100,5.432,,"STI ETF for SGD exposure, long-term DCA, hold for dividends",sg_stock
```

Do not alter the sample values or notes. The notes are user-authored rationales and do not need to match current market facts.

## Required sample-import assertions

Automated integration and end-to-end tests must verify that importing the sample into a clean database results in:

- 14 accepted CSV data rows
- 14 current positions
- 14 `POSITION_SNAPSHOT` events
- 0 artificial `BUY` events
- 0 artificial `SELL` events
- 0 realized P/L created by the import
- 14 Watchlist memberships with no duplicates
- One shared effective timestamp for all blank-date rows in the batch
- Exact preservation of shares and average-cost precision
- Exact preservation of quoted notes containing commas
- `BRK.B` resolving to the canonical Yahoo symbol `BRK-B`
- `ES3` resolving to `ES3.SI`
- `ES3` using SGD as its inferred or confirmed native currency
- US positions using USD as their inferred or confirmed native currency
- Every position’s cost basis equaling `shares × avg_cost`
- USD positions having a combined native cost basis of `137,413.15 USD`
- ES3 having a native cost basis of `543.20 SGD`
- No direct addition of the USD and SGD cost bases without currency conversion
- Imported notes rendering safely
- Imported notes being identified as user-entered content
- Safe re-import skipping all 14 existing positions without duplicating snapshots or Watchlist entries
- Reset-mode re-import using normal snapshot semantics and preserving historical records
- A deliberately invalid row causing a full rollback rather than a partial import

Use deterministic provider fixtures for symbol resolution and enrichment in automated tests. Do not make the normal test suite depend on live Yahoo availability.

# Required accounting regression example

Automate this zero-fee test:

1. Snapshot: 100 shares at 10.00
2. Buy: 50 shares at 14.00
3. Expected quantity: 150
4. Expected total cost basis: 1,700.00
5. Expected average price: 11.333333… per share
6. Sell: 30 shares at 15.00
7. Expected realized P/L: 110.00
8. Expected remaining quantity: 120
9. Expected remaining total basis: 1,360.00
10. Expected average cost remains 11.333333…
11. Reset with a new snapshot: 80 shares at 12.50
12. Expected new current basis: 1,000.00
13. Expected recorded realized P/L remains 110.00
14. Buy: 20 shares at 10.00
15. Expected quantity: 100
16. Expected average cost: 12.00
17. At a current price of 13.00, expected unrealized P/L: 100.00

Test display rounding without losing internal precision.

# Rationale, targets, and exit planning

Support sanitized rich notes, preferably Markdown with preview or another secure rich-text approach.

Allow notes on ledger entries and a position thesis containing:

- Entry rationale
- Fundamental thesis
- Technical setup
- Risks
- Intended holding period
- Target prices
- Target dates or horizons
- Exit conditions
- Invalidation conditions
- Review date

Where practical, store personal targets as structured records. Personal targets must be visually distinct from analyst targets.

Never render unsanitized HTML.

# Local persistence, backup, and import/export

Store user data locally using SQLite and migrations.

Persist at least:

- Assets
- Watchlist membership and ordering
- Position snapshots
- Buy and sell transactions
- Transaction notes
- Position theses
- Personal price targets
- User preferences
- Market-data cache metadata
- News-cache metadata
- Import batches and provenance

Keep databases and caches out of version control. Include safe `.gitignore` rules and `.env.example`.

In addition to bulk position CSV import, provide versioned JSON backup export and restore:

- Export portfolio, ledger, notes, targets, preferences, and required asset metadata.
- Validate imports before writing.
- Reject malformed, oversized, or incompatible files safely.
- Use a transaction to avoid partial restoration.
- Document backup recommendations.

Keep CSV position initialization distinct from full JSON backup restoration.

# Local AI summary integration

Create a safe local integration boundary allowing Codex, Claude Code, or another local LLM agent to read:

- Watchlist assets
- Current positions
- Ledger transactions
- Position rationale
- Personal targets and exit conditions
- Cached quotes
- Recent cached news
- Data-freshness metadata

Implement at least one documented machine-readable interface:

- A read-only CLI JSON export
- A local read-only API
- A small MCP server only if it materially improves integration

A CLI export and documented schema are preferable to an unnecessary MCP implementation.

The context must:

- Be read-only
- Include timestamps, sources, and freshness
- Distinguish user-entered content from market data and AI content
- Omit secrets and irrelevant paths
- Never place trades or mutate the ledger
- Include example commands

If a reusable agent skill is genuinely useful, follow the `SKILL.md` convention. Do not create agent files only to satisfy a checklist.

# PWA and mobile support

Make the app an installable PWA with:

- Web app manifest
- App name and short name
- Appropriate icons
- Theme colors
- Standalone display mode
- Responsive viewport
- Service worker
- Offline application shell
- Cached market-data fallback
- Safe update behavior

Do not indiscriminately cache private writes or sensitive portfolio API responses.

Test approximately 390×844 and other representative sizes.

Document that mobile PWA installation generally requires HTTPS while desktop localhost is treated specially. Provide safe phone-testing instructions.

If an opt-in LAN command exists:

- Bind to a non-loopback interface only for that command.
- Warn users to use a trusted network.
- Explain the lack of local authentication.
- Keep the normal development command bound to localhost.

# Local now, hosted later

The current app must not require:

- Supabase
- Cloudflare
- OAuth
- A cloud database
- Paid hosting
- Paid data APIs

Prepare for future hosting by:

- Keeping persistence behind a repository interface
- Avoiding SQLite assumptions in domain and accounting logic
- Using portable IDs and timestamps
- Keeping Yahoo access server-side
- Separating local storage from application services
- Documenting a future Supabase repository
- Requiring Supabase Auth and row-level security when hosted
- Documenting a plausible Cloudflare architecture
- Revalidating runtime and Yahoo compatibility before migration
- Providing a SQLite-to-Supabase migration outline
- Keeping local SQLite as the default

Do not implement a half-configured production deployment or claim it is secure without authentication, authorization, secret management, backups, and rate limiting.

# Security requirements

Review:

- Input validation
- SQL injection
- Cross-site scripting
- Rich-text sanitization
- Unsafe URLs
- Server-side request forgery
- Path traversal
- CSV and JSON import validation
- CSV parser abuse
- Spreadsheet-formula injection if CSV export is added
- Oversized files and fields
- Excessive row counts
- Accidental secret exposure
- Dependency vulnerabilities
- Unsafe errors
- Cross-origin writes
- LAN exposure
- Service-worker caching
- News sanitization
- Scraper risks
- Database permissions
- Future hosted authentication

Guardrails:

- Never accept an arbitrary URL for server-side fetching.
- Build provider URLs from validated symbols and allowlisted hosts.
- Validate request bodies.
- Parameterize database operations.
- Sanitize user and third-party content.
- Apply body, file, row, column, and field-length limits.
- Parse CSV with a robust library.
- Never execute CSV content as code.
- Do not expose stack traces, filesystem paths, or secrets.
- Keep secrets out of client bundles.
- Protect state-changing requests with appropriate origin checks.
- Warn about unauthenticated LAN mode.
- Do not implement trade execution.

# Automated testing

## Unit tests

Cover:

- Weighted-average buys
- Sells and realized P/L
- Snapshot initialization and reset
- Mixed snapshots, buys, and sells
- Backdated recomputation
- Oversell prevention
- Invalid numbers
- Fee handling if implemented
- Decimal precision and rounding
- Currency conversion
- Technical indicators
- Yahoo normalization
- Cache decisions
- Symbol normalization
- CSV parsing
- Quoted commas
- Blank dates
- Asset-type validation
- CSV row-number reporting
- Import preview decisions

## Integration tests

Cover:

- SQLite migrations
- Repository operations
- Transactional import and rollback
- JSON backup and restore
- Watchlist deduplication
- Automatic Watchlist addition
- API validation
- Cached fallback
- Portfolio recomputation
- News deduplication
- Base-currency aggregation
- The complete required sample CSV import
- Safe sample re-import
- Reset-mode import
- Provider-unavailable import
- Deferred asset enrichment

Use recorded fixtures so normal tests do not require Yahoo. Keep live-provider smoke tests optional.

## Playwright end-to-end tests

Cover:

- First startup
- Adding US and Singapore symbols
- Adding forex
- Quote freshness and error states
- Watchlist and Portfolio navigation
- Manual snapshot
- Buy
- Sell
- Accounting regression example
- Manual reset
- Bulk CSV upload or paste
- Bulk import preview
- Exact sample-data import
- Import completion summary
- Imported notes
- Symbol normalization
- Automatic Watchlist addition
- Safe re-import
- Atomic invalid-import failure
- Rationale and targets
- Light and dark themes
- Mobile layout
- PWA manifest
- Refresh behavior
- Cached offline state
- JSON export and restore

Use Playwright directly. Browser MCP tools are optional development aids, not runtime dependencies.

Run the app and visually inspect desktop and mobile. Fix overflow, clipping, unreadable charts, broken states, inconsistent themes, small touch targets, and dialogs that do not fit.

# Documentation structure

Documentation must reflect the final implementation.

Use the root for concise entry-point documentation:

- `README.md`
- `AGENTS.md`

Put detailed documentation in `docs/`, including regression testing. Avoid duplicating detailed material across documents.

## Root README.md

Create or update `README.md` for a junior developer who knows nothing about the application.

It must enable that developer to:

- Understand the product and major components
- Install prerequisites and dependencies
- Configure the environment
- Initialize or migrate the database
- Start the app
- Run main tests
- Locate local data
- Import the sample CSV
- Understand common startup problems
- Find detailed documentation

Keep it practical and approachable, not an exhaustive code walkthrough. Assume the developer can read code once directed to the appropriate modules.

Include:

- Product overview
- Main features
- High-level architecture
- Technology stack
- Prerequisites
- Setup
- Environment configuration
- Database commands
- Development commands
- Production build and start
- Test commands
- Optional provider smoke test
- Local-data location
- Backup and restore
- Bulk CSV import instructions
- Location of the checked-in sample CSV
- Mobile and PWA notes
- Yahoo limitations
- LAN security warning
- Troubleshooting
- Links to `AGENTS.md` and detailed `docs/`
- Link to `docs/regression-test.md`

Verify every documented command. Remove irrelevant generated boilerplate.

## Root AGENTS.md

Create or update `AGENTS.md` for future coding agents.

Preserve applicable existing instructions and merge application guidance carefully.

Include:

- Product purpose
- Local-only and zero-cost constraints
- Repository map
- Architecture boundaries
- Source-of-truth locations
- Common commands
- Migration rules
- Yahoo and caching rules
- Accounting invariants
- Snapshot/reset semantics
- Bulk-import semantics
- Sample-import fixture location
- Currency rules
- Security guardrails
- PWA cautions
- Testing expectations
- Documentation expectations
- Ignored files
- Guidance to step back and simplify when stuck

Warn agents not to:

- Call Yahoo from client components
- Mix currencies without conversion
- Change weighted-average accounting casually
- Treat snapshots or CSV rows as trades
- Create realized P/L during initial-position import
- Duplicate positions during safe re-import
- Render unsanitized notes or news
- Cache sensitive writes
- Commit databases, caches, secrets, or browser artifacts
- Claim Yahoo data is guaranteed real-time
- Add cloud dependencies to local defaults
- Add broker connectivity

## Detailed docs

Create or update:

- `docs/architecture.md`
- `docs/data-sources.md`
- `docs/market-data-caching.md`
- `docs/database-schema.md`
- `docs/ledger-accounting.md`
- `docs/bulk-import.md`
- `docs/ai-integration.md`
- `docs/security.md`
- `docs/testing.md`
- `docs/pwa-and-mobile.md`
- `docs/future-hosting.md`
- `docs/regression-test.md`

### docs/bulk-import.md

Document:

- CSV schema
- Field semantics
- Accepted date formats
- Blank-date behavior
- Asset-type hints
- Symbol normalization
- Currency inference
- Preview and confirmation
- Safe and reset modes
- Atomic transactions
- Import provenance
- Provider-unavailable behavior
- Deferred enrichment
- Duplicate handling
- Row and file limits
- Security considerations
- Sample fixture location
- Expected sample-import results

### docs/regression-test.md

Provide exact repeatable steps, prerequisites, expected results, and pass/fail recording.

Cover:

- Clean installation
- Startup and migration
- US, Singapore, and forex assets
- Watchlist persistence
- Automatic Watchlist addition
- Quote freshness
- Cached and provider-failure states
- Charts and indicators
- Fundamentals, dividends, targets, earnings, and news
- Manual snapshot, buy, sell, and reset
- Accounting example
- Bulk import using the exact sample CSV
- Preview verification
- All 14 imported positions
- Canonical symbol mappings
- Exact notes and decimal preservation
- Expected USD cost basis of `137,413.15`
- Expected SGD cost basis of `543.20`
- No cross-currency addition without conversion
- No artificial trades or realized P/L
- Safe re-import
- Reset-mode import
- Invalid-row atomic rollback
- Currency conversion
- Themes and mobile responsiveness
- PWA and offline behavior
- Persistence across restart
- JSON backup and restore
- Security-oriented inputs
- Production build
- Final pass/fail recording

Reproduce the exact sample CSV in this document and link to the checked-in fixture.

# Quality constraints

- Use strict TypeScript and avoid unexplained `any`.
- Do not display test data as live data.
- Keep fixtures visibly test-only.
- Avoid giant components and duplicated accounting.
- Keep calculations out of rendering components.
- Keep provider shapes out of the domain layer.
- Use clear errors without leaking internals.
- Include migrations.
- Do not leave core functionality as TODOs.
- Never substitute zero for missing data.
- Preserve unrelated files and changes.
- Do not commit secrets, databases, caches, or test artifacts.
- Avoid logging notes or sensitive portfolio details.
- Keep `README.md`, `AGENTS.md`, and `docs/` synchronized.
- Prefer a complete, reliable implementation over unnecessary visual effects.

# Definition of done

The task is complete only when:

- The application starts from documented commands.
- Watchlist and Portfolio work.
- US, Singapore, and forex assets are supported.
- Yahoo Finance is the primary provider.
- Market data degrades gracefully.
- Extended sessions are accurately labeled.
- Cached startup works.
- Snapshots, buys, sells, average cost, realized P/L, and unrealized P/L are correct.
- Initialization and reset use the same workflow.
- Bulk CSV import works through preview and atomic confirmation.
- The exact sample imports successfully in automated and manual tests.
- Sample import creates 14 snapshots and no artificial trades.
- Imported positions automatically join the Watchlist.
- Safe re-import creates no duplicates.
- Multi-currency totals never mix currencies without conversion.
- Notes and targets persist safely.
- Themes, mobile layout, and PWA work.
- Local AI context works.
- SQLite persists across restarts.
- Future hosting is prepared for but not required.
- Tests pass.
- Production build succeeds.
- Security findings are fixed and documented.
- `README.md` is sufficient for a junior developer.
- `AGENTS.md` guides future agents accurately.
- Detailed documentation is under `docs/`.
- `docs/regression-test.md` is complete and repeatable.
- No core requirement is silently omitted.

Before completion, privately construct a requirement checklist and verify every requirement against code, tests, manual verification, or documentation.

At the end, provide:

1. Concise implementation summary
2. Important architectural decisions
3. Files and documentation created or updated
4. Commands executed
5. Test, security-review, and build results
6. Remaining free-Yahoo-data limitations
7. Exact local startup commands
8. Confirmation that `README.md`, `AGENTS.md`, and `docs/` match the final implementation