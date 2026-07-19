# RazTrader Desk

RazTrader Desk is a private, local-first watchlist and portfolio ledger for one
investor. It tracks US and Singapore shares and ETFs plus forex pairs, keeps an exact
buy/sell/snapshot audit trail, imports existing positions from CSV, and shows
provider-sourced market context without requiring a cloud account or paid data service.

The application is informational only. It includes optional local Interactive Brokers Client
Portal Gateway diagnostics and a read-only market-data adapter for existing local assets. IBKR
never supplies portfolio membership or quantities. The application never places, previews,
modifies, or cancels orders and does not provide financial advice. Yahoo Finance data remains
unofficial, may be delayed or incomplete, and has no availability guarantee.

## What is included

- A persistent market navigator that keeps compact Portfolio and Watchlist groups visible while
  route-selected research, overview, and position detail changes beside them.
- An ordered Watchlist with explicit symbol selection, market session, source, timestamp,
  freshness labels, in-place research, and membership/order controls.
- Asset research with candlesticks, volume, SMA/EMA/RSI/MACD, metrics, dividends,
  earnings, analyst targets, and bounded text-only news metadata.
- A decimal-safe portfolio ledger with `BUY`, `SELL`, and `POSITION_SNAPSHOT` events.
- Native-currency subtotals and a sourced, timestamped base-currency view that stays
  incomplete when a required FX rate is unavailable.
- Atomic six-column CSV onboarding, including safe re-import and explicit reset modes.
- User-authored theses and personal targets, kept separate from provider facts.
- Versioned JSON backup/restore and a read-only local AI context export.
- A fixed desktop workspace with persistent navigation, dense tables, contextual detail panes,
  and light, dark, and system themes at 1280x720 CSS pixels or larger.

## Prerequisites

- Git.
- Node.js `24.18.0` is the required runtime, pinned by `.nvmrc`. Native dependencies are
  installed for that exact runtime; the startup preflight rejects a different Node version.
- npm, supplied with Node.
- A current desktop browser and a window of at least 1280x720 CSS pixels. Chromium is the retained
  automated browser; Firefox and WebKit changes require applicable manual checks.

No cloud database, API key, login, broker account, or paid service is required for normal
Yahoo/offline operation. Internet access is needed for the first dependency/browser install and
for optional live data. Hybrid mode starts without an IBKR installation and falls back to Yahoo.
Future authenticated IBKR validation additionally requires the official Client Portal Gateway, a
suitable Java runtime, and an interactive local login with two-factor authentication. Normal
automated tests use deterministic fixtures.

## First local start

From the repository root:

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

On macOS or Linux, the copy step is:

```sh
cp .env.example .env.local
```

Open <http://127.0.0.1:3000>. You may instead use <http://localhost:3000> when `localhost`
resolves to the bound IPv4 loopback listener. `/` redirects to `/watchlist`; a fresh database
shows empty Watchlist and Portfolio workflows. `npm run dev` deliberately binds to loopback; it
does not expose the application to the LAN.

The committed lockfile is the dependency source of truth. Use `npm ci` for a normal checkout
and `npm install` only when intentionally updating dependencies and the lockfile.

## Desktop workspace

The product is intentionally desktop-only. At 1280x720 CSS pixels and larger, a persistent
navigation rail, command bar, workspace, and status strip keep dense financial context visible.
The primary market routes add a second, persistent two-group navigator: Portfolio Overview and
current positions are always visible above the Watchlist group while the selected detail canvas
changes on the right. Each group and the detail canvas contain their own overflow, so a long list
or ledger does not discard the other region's context or create whole-page horizontal scrolling.
Wider screens grow substantive chart, facts, holdings, audit, and planning panels before adding
outer whitespace.

Below either minimum dimension, the application shows a desktop-workspace requirement instead
of a mobile or tablet layout. The supported routes are:

| Route                   | Workflow and selected context                                                                |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `/watchlist`            | Empty/search entry, or one-way replacement to the first valid member in manual order.        |
| `/watchlist/<asset-id>` | Embedded asset research; valid non-members remain researchable and can be added explicitly.  |
| `/portfolio`            | Portfolio Overview with aggregate, authoritative native totals, sourced FX, and holdings.    |
| `/portfolio/<asset-id>` | Embedded current-position market context, ledger audit, thesis, targets, and provider facts. |
| `/portfolio/import`     | Dedicated bounded, atomic CSV import workflow; intentionally outside the market split frame. |

Selecting any Portfolio or Watchlist row uses a real route and replaces only the detail canvas;
there is no Back-to-list step. Deep links, reload, Back, and Forward restore the two groups and
selected context. A missing selection uses a bounded one-way fallback, while a transient local
read failure keeps the route and offers Retry. Unsaved ledger, thesis, target, import, and
settings drafts continue to intercept link, Back, and guarded programmatic navigation before
anything is discarded.

Settings are available from the persistent workspace chrome. Portfolio backup and restore stay
inside the Portfolio Overview workflow.

## Configuration

The defaults in `.env.example` are suitable for local use:

```dotenv
RAZ_DATA_DIR=./.data
DATABASE_URL=file:./.data/raz-trader.sqlite
RAZ_DEFAULT_TIMEZONE=Asia/Singapore
RAZ_MARKET_DATA_MODE=yahoo
RAZ_IBKR_BASE_URL=https://127.0.0.1:5000/v1/api
RAZ_IBKR_TLS_MODE=local-self-signed
```

| Setting                | Meaning                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| `RAZ_DATA_DIR`         | Ignored directory for private runtime artifacts.                                         |
| `DATABASE_URL`         | Local `file:` SQLite URL. Keep it under the private data directory.                      |
| `RAZ_DEFAULT_TIMEZONE` | IANA timezone for a new profile; defaults to UTC+8 (`Asia/Singapore`).                   |
| `RAZ_MARKET_DATA_MODE` | `yahoo` (default), `hybrid`, strict `ibkr`, or `offline`.                                |
| `RAZ_IBKR_BASE_URL`    | Exact HTTPS loopback Client Portal Gateway API root ending in `/v1/api`.                 |
| `RAZ_IBKR_TLS_MODE`    | `local-self-signed` for the gateway default or `strict` for a trusted local certificate. |

`fixture` is test-only. It is rejected unless `RAZ_ENABLE_TEST_FIXTURES=true`, and test data
is visibly identified as synthetic. Do not enable fixture mode for a real portfolio.

If you customize the database location, change `RAZ_DATA_DIR` and `DATABASE_URL`
consistently. Command-line scripts read the process environment; set custom values in that
shell as well as in the Next.js environment file.

For an intentional custom development port, append the port override to the npm command:

```powershell
npm run dev -- --port 3200
```

Open <http://127.0.0.1:3200>, or <http://localhost:3200> when it resolves to IPv4 loopback. No
separate application-origin setting is required. The browser page and its API requests must use
the same scheme, host, and port; the normal command remains loopback-only.

Never commit `.env.local`, `.data/`, SQLite files, backups, AI exports, logs, coverage, or
browser artifacts. The repository `.gitignore` excludes these paths.

## Database and migrations

Apply all reviewed migrations before starting after a fresh checkout or schema update:

```powershell
npm run db:migrate
```

Useful schema commands are:

```powershell
npm run db:check
npm run db:generate -- --name describe-the-change
npm run db:studio
```

`db:generate` is a developer command: review and commit the generated SQL and Drizzle
metadata. Do not use `drizzle-kit push` as the normal migration workflow. Stop the app before
using Studio, and do not hand-edit financial records.

The connection enables foreign keys, WAL journaling, `synchronous=FULL`, and a five-second
busy timeout. Authoritative decimals are SQLite `TEXT`, not floating-point values. Current
positions are recomputed from ledger events; there is no editable `positions` table. See
[database schema](docs/database-schema.md) and [ledger accounting](docs/ledger-accounting.md).

## Market-data modes

- `yahoo`: server-side requests through `yahoo-finance2`; normalized results are stored in
  SQLite. A failure may return the last successful value as cached/stale, but never silently
  substitutes fixtures.
- `hybrid`: uses Yahoo for search and research, prefers IBKR for quotes, FX, and charts through
  one year for existing local assets, and visibly falls back to Yahoo when IBKR is unavailable or
  not entitled.
- `ibkr`: strict read-only IBKR market-data mode for existing assets; IBKR-owned capabilities do
  not silently fall back to Yahoo. Research sections unsupported by IBKR remain unavailable.
- `offline`: makes no provider calls. Existing local user data remains available, and prior
  normalized cache entries may be used with honest stale/unavailable labels.
- `fixture`: deterministic tests only, protected by the explicit guard described above.

Authenticated IBKR quote, FX, and chart reads use only the fixed local market-data operations in
the feature contract. Vendor-required account-preflight and keepalive bodies are bounded and
discarded without parsing; authentication diagnostics project only allowlisted booleans. IBKR
never supplies local watchlist membership, portfolio quantities, balances, transactions, cost
basis, or ledger events. Hybrid mode keeps an honestly labelled Yahoo fallback, and strict `ibkr`
mode keeps unsupported data unavailable. See
[Interactive Brokers local setup](docs/ibkr-local-setup.md).

Missing market values remain unavailable; they are never changed to zero. Source time,
retrieval time, session, and cache freshness have different meanings. Read
[data sources](docs/data-sources.md) and [market-data caching](docs/market-data-caching.md)
before interpreting values.

## Interactive Brokers Client Portal Gateway

Normal Yahoo and offline operation needs no broker account. To enrich quotes, FX, and charts for
your existing local assets with broker-grade data, run Interactive Brokers' official Client Portal
Gateway on the same computer and switch RazTrader into `hybrid` (or strict `ibkr`) mode. The gateway
is a separate IBKR process; RazTrader only makes fixed read-only market-data reads against its local
loopback API and never receives your IBKR username, password, two-factor code, cookies, or account
identifiers.

### Gateway prerequisites

- An opened and funded IBKR Pro account.
- A Java runtime supported by the current Client Portal Gateway distribution.
- The Market Data API Acknowledgement completed in IBKR Client Portal, plus API-capable Level 1
  market-data subscriptions for any exchange where you want live quotes. FX normally needs no extra
  subscription. Missing entitlements are shown explicitly; hybrid mode then uses a labelled Yahoo
  fallback.

### Download and run the gateway

1. Download the official **Client Portal Gateway** from Interactive Brokers' Web API documentation:
   <https://ibkrcampus.com/campus/ibkr-api-page/webapi-doc/> (Client Portal API reference:
   <https://ibkrcampus.com/campus/ibkr-api-page/cpapi-v1/>). Do not use a third-party build.
2. Extract it to a private local directory, never inside this repository.
3. Start it with the command shipped in the distribution. From the extracted folder that is
   typically:

   ```powershell
   # Windows
   bin\run.bat root\conf.yaml
   ```

   ```sh
   # macOS / Linux
   bin/run.sh root/conf.yaml
   ```

4. Open the gateway login page on the same computer at <https://localhost:5000>, accept its local
   self-signed certificate, sign in, and complete two-factor authentication.
5. Keep the gateway process running while you use RazTrader. Authentication is interactive and may
   need repeating after a daily reset, IBKR maintenance, or a competing IBKR session.

The default gateway API root RazTrader targets is `https://127.0.0.1:5000/v1/api`.

Keep the gateway loopback-only: confirm its listener binds to `127.0.0.1`, that its `ips.allow` list
contains only `127.0.0.1`, or that a firewall blocks inbound TCP 5000 from other machines. Pointing
RazTrader at `127.0.0.1` does not by itself restrict a gateway that listens on `0.0.0.0`. IBKR reads
are automatically disabled in LAN mode (`dev:lan` / `start:lan`).

### Change `.env.local` before starting

The defaults copied from `.env.example` already point at the local gateway, so the only value you
must change is the mode:

```dotenv
# Change from the default `yahoo`:
RAZ_MARKET_DATA_MODE=hybrid

# Already set by default in .env.example — leave as-is unless your gateway differs:
RAZ_IBKR_BASE_URL=https://127.0.0.1:5000/v1/api
RAZ_IBKR_TLS_MODE=local-self-signed
```

- `RAZ_MARKET_DATA_MODE=hybrid` prefers IBKR for eligible reads and falls back to a visibly labelled
  Yahoo result when IBKR is unavailable or not entitled. Use strict `ibkr` to keep IBKR-owned values
  unavailable instead of falling back.
- `RAZ_IBKR_BASE_URL` accepts only an exact HTTPS loopback URL ending in `/v1/api`.
- `RAZ_IBKR_TLS_MODE=local-self-signed` trusts the gateway's local certificate only inside
  RazTrader's dedicated IBKR HTTPS client; it does not weaken TLS for Yahoo, Node, or the process.
  Switch to `strict` after installing a locally trusted gateway certificate. Never set
  `NODE_TLS_REJECT_UNAUTHORIZED=0`.

Then start RazTrader normally and confirm the connection in **Settings → Interactive Brokers**. Once
it reports **Authenticated**, open **Watchlist → Refresh** to enrich existing assets. Only local
watchlist/portfolio assets are enriched — no broker positions, balances, or watchlist membership are
imported.

For the full setup, status states, troubleshooting, and the optional live smoke, see
[Interactive Brokers local setup](docs/ibkr-local-setup.md).

### Why the gateway instead of pure Yahoo

Yahoo Finance stays the zero-setup default and still supplies search, fundamentals, dividends,
earnings, analyst targets, news, and long-range charts. Adding the gateway upgrades the data IBKR
does better while keeping Yahoo for everything else — the hybrid is routed per capability, not an
all-or-nothing switch.

| Aspect                                                                                | Pure Yahoo (default)                                                                      | With IBKR gateway (`hybrid`)                                                                                         |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Quotes                                                                                | Unofficial; possibly delayed, rate-limited, or incomplete, with no availability guarantee | Broker-grade, entitlement-backed quotes (live or delayed per your IBKR subscription), with a labelled Yahoo fallback |
| FX                                                                                    | Yahoo pair rates                                                                          | IBKR FX preferred (usually no extra subscription), Yahoo fallback                                                    |
| Intraday–1-year charts                                                                | Yahoo bars                                                                                | IBKR bars where the interval and entitlement allow, Yahoo fallback                                                   |
| Contract identity                                                                     | Symbol matching                                                                           | Confirmed IBKR contract (`conid`) for the selected asset                                                             |
| Search, fundamentals, dividends, earnings, analyst targets, news, 5-year / max charts | Yahoo                                                                                     | Yahoo (unchanged — IBKR does not replace these cleanly)                                                              |
| Setup                                                                                 | None                                                                                      | Funded IBKR Pro account, running gateway, entitlements, interactive login                                            |
| Provenance                                                                            | Yahoo-labelled                                                                            | Source, session, and freshness always labelled; a Yahoo fallback is never presented as IBKR                          |

Choose `hybrid` for the best fidelity with a safe fallback, strict `ibkr` for read-only diagnostics
that never silently use Yahoo for IBKR-owned capabilities, and plain `yahoo` when you do not want to
run the gateway at all.

## Import the sample portfolio

The checked-in acceptance fixture is
`tests/fixtures/imports/initial-positions.csv`. It is test data and is never loaded
automatically.

1. Open **Portfolio**, choose **Import positions**, and continue to `/portfolio/import`.
2. Upload the fixture or paste its exact text.
3. Keep **Add new positions; skip existing positions** for the safe default.
4. Review every canonical symbol, currency origin, date, note preview, warning, and decision.
5. Confirm the atomic import.

The acceptance result is 14 snapshots/positions/watchlist memberships, no imported buys or
sells, no artificial realized result, `BRK.B` normalized to `BRK-B`, `ES3` normalized to
`ES3.SI`, and native bases of `137,413.15 USD` and `543.20 SGD`. These currencies are never
added without FX conversion. A safe re-import skips existing open positions; reset mode adds
new snapshots while preserving history and requires explicit confirmation.

See [bulk import](docs/bulk-import.md) for the exact grammar, limits, preview token, and
rollback behavior.

## Backups and recovery

Use the Portfolio backup controls to export a versioned JSON document. Restore first validates
size, schema version, checksum, IDs, relationships, decimal values, and complete ledger
projections. Confirmation creates a SQLite safety copy and then replaces portable user data in
one transaction. Restore is replacement, not merge.

Integrity-checked safety copies are written under `${RAZ_DATA_DIR}/recovery` with bounded
timestamp/checksum-based names. Restore previews are held only in bounded process memory; a
server restart intentionally invalidates an outstanding preview.

Portable backup includes assets, watchlist order, import provenance, ledger events, theses,
personal targets, and preferences. It excludes provider cache, idempotency records, secrets,
environment values, and local paths. Treat both JSON exports and SQLite safety copies as
private financial data.

Do not copy a running SQLite file as the routine backup method. If an emergency raw copy is
necessary, stop the server and preserve the database together with any WAL/SHM sidecars. See
[database schema](docs/database-schema.md) for restore order and recovery guidance.

## Read-only AI context

Write compact JSON to stdout:

```powershell
npm run ai:context
```

Pretty-print it, or write it to an ignored private path:

```powershell
npm run ai:context -- --pretty
npm run ai:context -- --pretty --output ".data/exports/ai-context.json"
```

The same versioned document is available from `GET /api/v1/ai/context`. It includes selected
local/user/calculated/provider data with content classifications and completeness warnings.
It has no mutation or trading operation. It may contain portfolio notes and is private; inspect
it before sharing. See [AI integration](docs/ai-integration.md).

## Production desktop app

Run the production server on loopback:

```powershell
npm run build
npm run start
```

Open <http://127.0.0.1:3000>, or <http://localhost:3000> when it resolves to IPv4 loopback.
Development adds the narrowly scoped `unsafe-eval` CSP
token required by React's development tooling; the production server never includes that token.

The browser must be able to reach the local server while the application is in use. This is an
ordinary desktop browser application, not a PWA: it uses a normal favicon and intentionally
provides no web-app manifest, install prompt, service-worker registration, offline shell,
background sync, Cache Storage, cached navigation, or queued write.
`RAZ_MARKET_DATA_MODE=offline` disables provider calls; it does not make the web application
available without its local server.

One release of scoped compatibility cleanup retires the exact same-origin root `/sw.js` worker
and only `raz-public-*` caches from older versions. It does not clear portfolio data, browser
storage, or unrelated origin workers/caches. An operating-system shortcut installed from an
older PWA cannot be removed by the site: close that standalone window, remove the shortcut
through the OS or browser app manager, and open <http://127.0.0.1:3000> in a regular desktop
browser.

## Optional LAN access

LAN mode has no authentication. It exposes portfolio data to any device that can reach the
listening port. Use only on a trusted private network, never public Wi-Fi, and stop it after
testing.

```powershell
npm run dev:lan

# Or after a production build:
npm run start:lan
```

These commands print a warning and bind to `0.0.0.0`. They are the only normal scripts that do
so, and they default to port 3000. Open the machine's actual IP-literal URL, for example
`http://192.168.1.23:3000`; no separate application-origin setting is required. During
development, Next.js admits only `localhost`, loopback, and IP addresses present on the machine
when the server starts for its internal resources and WebSocket. Restart `dev:lan` after an
interface address changes. IBKR access is automatically disabled in LAN mode: `hybrid` uses Yahoo
directly and strict `ibkr` remains unavailable. Do not add public port forwarding. The future
hosted design requires real authentication and authorization; see
[future hosting](docs/future-hosting.md).

## Tests and release checks

Install the retained Chromium browser once after `npm ci` or a Playwright version change:

```powershell
npm run test:e2e:install
```

During development, run the smallest affected test file/project and one relevant browser or
manual flow:

```powershell
npm run test:unit
npm run test:integration
npm run test:contract
```

The deterministic portfolio keeps direct owners for accounting, ledger projection, currency,
import, backup/restore, migrations, provider trust, request security, legacy-cache cleanup, and
read-only AI context. Browser automation is intentionally limited to one production Chromium
project for the major desktop journeys and one development Chromium project for CSP, request
security, and browser/runtime health.

For the current workspace release, run each distinct gate once:

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run db:check
npm audit --audit-level=high
npm run test:runtime
npm run test:e2e
git diff --check
```

`npm run test:e2e` owns the one production build before its isolated production-browser run.
Do not also run `npm run verify` or `npm run build` on the unchanged candidate, because either
would duplicate that build. `npm run test:runtime` supplies the distinct development/Turbopack
path. The database and dependency-security gates apply to the current IBKR integration because it
adds provider persistence and a local gateway security/privacy boundary.

The lean suite does not automatically guarantee pixel/visual layout, Firefox or WebKit behavior,
multiple viewport sizes, exhaustive accessibility, navigation history, performance, or uncommon
component states. These remain manual residual risks: inspect the affected areas when a change can
influence them, and treat a manual failure as release evidence rather than ignoring it because
Chromium passed.

Optional live provider smokes are deliberately outside deterministic verification:

```powershell
npm run test:provider:live
npm run test:provider:ibkr-live
```

Their results depend on network and provider availability; the IBKR smoke also requires the
guarded local setup in [the IBKR guide](docs/ibkr-local-setup.md). Neither is proof of real-time or
future availability. See [testing](docs/testing.md) for retained automated ownership and
[the regression guide](docs/regression-test.md) for concise manual release checks.

## Troubleshooting

| Symptom                              | What to check                                                                                                                                                                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Native SQLite module fails to load   | Activate Node `24.18.0` with `$env:Path = "$env:NVM_HOME\v24.18.0;$env:Path"`, confirm `node --version`, and rerun `npm ci`. Do not disable the allowlisted native install scripts.                                                        |
| Database is busy                     | Ensure only one RazTrader Desk writer is running, close Studio, wait for the five-second busy timeout, and retry. Do not delete WAL/SHM files while a process is open.                                                                     |
| Fixture startup is refused           | Use `yahoo` or `offline`. Fixture mode intentionally needs `RAZ_ENABLE_TEST_FIXTURES=true` and is only for isolated tests.                                                                                                                 |
| Yahoo values are missing or stale    | Confirm `RAZ_MARKET_DATA_MODE`, network access, and the displayed error/freshness. Cached values are retained; use `offline` for intentional no-provider operation.                                                                        |
| Desktop workspace is unavailable     | Increase the browser viewport to at least 1280x720 CSS pixels. Mobile and tablet layouts are intentionally unsupported.                                                                                                                    |
| A write returns `ORIGIN_NOT_ALLOWED` | Use the browser UI from a supported `localhost` or IP-literal URL, and ensure the request `Origin` exactly matches the target scheme, host, and port. Do not mix `localhost` and `127.0.0.1` within one request flow.                      |
| Port 3000 is occupied                | Run `npm run dev -- --port 3200`, then open the matching loopback URL. No separate application-origin setting is required.                                                                                                                 |
| Playwright reports a missing browser | Run `npm run test:e2e:install`; on Linux CI use `npx playwright install --with-deps chromium`.                                                                                                                                             |
| A legacy installed shortcut remains  | Remove the old shortcut through the OS or browser app manager, then use the loopback URL in a normal desktop browser. Do not delete `.data/`; scoped in-browser cleanup handles only this app's exact legacy worker and namespaced caches. |
| Restore is rejected                  | Keep the original file unchanged, review schema/checksum/relationship errors, and do not bypass preview. Future schema versions are intentionally rejected.                                                                                |

## Documentation map

- [Architecture](docs/architecture.md)
- [Data sources](docs/data-sources.md)
- [Interactive Brokers local setup](docs/ibkr-local-setup.md)
- [Market-data caching](docs/market-data-caching.md)
- [Database schema](docs/database-schema.md)
- [Ledger accounting](docs/ledger-accounting.md)
- [Bulk import](docs/bulk-import.md)
- [AI integration](docs/ai-integration.md)
- [Desktop workspace](docs/desktop-workspace.md)
- [Security](docs/security.md)
- [Testing](docs/testing.md)
- [Regression test](docs/regression-test.md)
- [Future hosting](docs/future-hosting.md)
- [Latest completed local-network runtime specification and contracts](specs/004-local-network-runtime/)
- [Latest completed local-network runtime verification](specs/004-local-network-runtime/verification.md)
- [Historical local-runtime repair specification and contracts](specs/003-fix-local-runtime/)
- [Historical local-runtime repair verification](specs/003-fix-local-runtime/verification.md)
- [Historical desktop redesign specification and contracts](specs/002-desktop-workspace-redesign/)
- [Historical desktop redesign verification](specs/002-desktop-workspace-redesign/verification.md)
- [Historical feature 001 specification and contracts](specs/001-investor-watchlist-ledger/)
- [Historical feature 001 verification](specs/001-investor-watchlist-ledger/verification.md)
