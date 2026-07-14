# Quickstart: Investor Watchlist and Portfolio Ledger

> **Implementation status (2026-07-13):** The application, package scripts, environment
> template, migrations, fixtures, and release gates described here are complete. See the
> [regression record](../../docs/regression-test.md) and [feature verification](verification.md)
> for dated command evidence.

## Prerequisites

- Git.
- Node.js `24.18.0` LTS, including npm. Node 20 is end-of-life and is not a supported
  project baseline even though Next.js has a lower minimum version.
- A current Chromium-based browser for PWA inspection. Firefox and WebKit are also
  installed by Playwright for cross-browser tests.
- Enough local disk space for npm packages, Playwright browsers, a SQLite database,
  and generated test artifacts.

No cloud account, paid service, broker connection, external database, or Yahoo API key
is required. Internet access is needed to install dependencies and for optional live
market-data use, but normal automated tests use recorded fixtures.

Confirm the toolchain from the repository root:

```powershell
git branch --show-current
node --version
npm --version
```

The expected branch is `001-investor-watchlist-ledger`, and Node should report
`v24.18.0` (or another supported Node version `>=22.3.0`).

## Install and configure

The committed `package-lock.json` is the dependency source of truth. Use `npm ci` for a
reproducible checkout; use `npm install` only when intentionally changing dependencies
and commit the resulting lockfile change.

```powershell
npm ci
Copy-Item -LiteralPath .env.example -Destination .env.local
```

The committed local defaults in `.env.example` are:

```dotenv
# Directory for the local database and generated private artifacts.
RAZ_DATA_DIR=./.data

# SQLite URL consumed by the application and migration tooling.
DATABASE_URL=file:./.data/raz-trader.sqlite

# yahoo (default), offline, or fixture. Unknown values fail startup.
RAZ_MARKET_DATA_MODE=yahoo

# Exact browser origin accepted for state-changing requests.
RAZ_APP_ORIGIN=http://127.0.0.1:3000
```

These values are not secrets, but `.env.local` MUST remain uncommitted. The application
must start without provider credentials. Tests override the relevant variables and MUST NOT use
the normal development database.

Fixture mode is test-only and requires both `RAZ_MARKET_DATA_MODE=fixture` and
`RAZ_ENABLE_TEST_FIXTURES=true`; the second variable is intentionally absent from the normal
environment template. Tests also supply a unique temporary `RAZ_DATA_DIR`. The application
rejects unknown modes and fixture mode without the explicit guard, labels fixture values in the
UI, and never changes from Yahoo to fixtures after a provider failure. Use `offline` to exercise
cached/unavailable behavior without network calls.

Next.js reads `.env.local`. The migration, Drizzle, and AI command-line scripts read their
configuration from the process environment and otherwise use the committed defaults. When
using a custom data location from the shell, set `DATABASE_URL` as well as `RAZ_DATA_DIR` so
the server, migration command, safety copies, and exports stay under the intended private
directory.

## Initialize or migrate SQLite

Apply all committed migrations before the first start and after pulling schema changes:

```powershell
npm run db:migrate
```

The migration command creates the database parent directory when absent and applies committed,
repeatable migrations to `DATABASE_URL`. Available schema-maintenance commands are:

```powershell
# Verify migration metadata and schema consistency.
npm run db:check

# After deliberately changing the typed schema, generate a reviewable migration.
npm run db:generate -- --name describe-the-change

# Optional local inspection; stop the application first and do not edit ledger rows.
npm run db:studio
```

Generated migrations are committed source files. The SQLite database, WAL/SHM sidecars,
caches, exports, and temporary databases are local artifacts and MUST stay ignored.

## Start on localhost

Normal development is explicitly loopback-only:

```powershell
npm run dev
```

Open <http://127.0.0.1:3000>. The `dev` script binds Next.js to
`127.0.0.1`; it must not rely on the framework's hostname default. The first successful
startup should show an empty Watchlist and Portfolio and should remain usable for
user-entered data if Yahoo is unavailable.

To exercise the production server locally:

```powershell
npm run build
npm run start
```

The `start` script is also bound to `127.0.0.1`. To use another port for one
PowerShell session:

```powershell
$env:PORT = "3001"
$env:RAZ_APP_ORIGIN = "http://127.0.0.1:3001"
npm run dev
```

Remove the session overrides with:

```powershell
Remove-Item Env:PORT
Remove-Item Env:RAZ_APP_ORIGIN
```

### Optional LAN access

LAN mode has no authentication and exposes private portfolio data to devices that can
reach the machine. Use it only on a trusted private network, never on public Wi-Fi, and
stop it as soon as testing is complete. A firewall prompt may appear.

```powershell
# Replace this example with the exact trusted-device origin.
$env:RAZ_APP_ORIGIN = "http://192.168.1.23:3000"

# Development server on all interfaces.
npm run dev:lan

# Or a production build on all interfaces.
npm run build
npm run start:lan
```

Replace the example address with the computer's actual LAN address before starting, then open
that exact origin from the trusted device. Run `Remove-Item Env:RAZ_APP_ORIGIN` after testing.
The LAN scripts print an unauthenticated-access warning and are the only normal scripts allowed
to bind to `0.0.0.0`. Phone PWA installation and service workers generally require trusted HTTPS;
plain LAN HTTP is suitable for responsive-layout testing but is not the PWA acceptance
environment. Do not add a port-forwarding rule or expose this unauthenticated service to the
internet.

## Local data and backups

With the default configuration, private runtime data is under:

```text
.data/
├── raz-trader.sqlite
├── raz-trader.sqlite-wal   # present while SQLite WAL is active
├── raz-trader.sqlite-shm   # present while SQLite WAL is active
├── exports/                # optional explicit local exports
└── recovery/               # restore safety copies, when created
```

After migration, inspect the resolved location without printing portfolio contents:

```powershell
Resolve-Path -LiteralPath .data
Get-ChildItem -Force -LiteralPath .data
```

Use the application's versioned JSON **Export backup** and **Restore backup** flows for
portable recovery. Restore previews and then transactionally replaces the local dataset
after explicit confirmation. Do not copy an open SQLite file as the normal backup method;
if a raw emergency copy is necessary, stop the server first and copy the database together
with any WAL/SHM files.

## Import the checked-in sample portfolio

The checked-in test-only fixture is:

```text
tests/fixtures/imports/initial-positions.csv
```

It is never loaded automatically or presented as live user data. To exercise the import:

1. Open **Portfolio**.
2. Choose **Import CSV** to open **Bulk position import**.
3. Upload `tests/fixtures/imports/initial-positions.csv` or paste its exact contents.
4. Keep the safe default, **Safe — add new only, skip existing**.
5. Review every normalized symbol, inferred currency, note, effective date, and
   create/skip decision before confirming.
6. Confirm the atomic import.

A clean import must produce:

- 14 accepted rows, current positions, `POSITION_SNAPSHOT` events, and unique Watchlist
  memberships.
- 0 `BUY` events, 0 `SELL` events, and 0 artificial realized profit or loss.
- `BRK.B` normalized to `BRK-B` and `ES3` normalized to `ES3.SI`.
- Native cost bases of exactly `137,413.15 USD` and `543.20 SGD`, never directly added
  without an FX conversion.

Re-importing the same fixture in safe mode should skip all 14 rows. Reset mode must preview
and explicitly confirm new snapshots while preserving history. Provider unavailability
must not block a structurally valid import; unresolved enrichment remains visibly pending.

## Generate read-only local AI context

Write compact JSON to stdout:

```powershell
npm run ai:context
```

Pretty-print it, or write it to an ignored private location:

```powershell
npm run ai:context -- --pretty
npm run ai:context -- --pretty --output ".data/exports/ai-context.json"
```

The file may contain portfolio positions, ledger history, rationale, targets, cached market
data, and news. Treat it as private, inspect it before sharing, and never commit it. The
command must omit secrets and absolute local paths and must expose no trade or ledger write
operation.

## Automated verification

Install the browser binaries once after `npm ci` or whenever the Playwright version changes:

```powershell
npm run test:e2e:install
```

On Linux CI, the equivalent is `npx playwright install --with-deps`.

Run fast checks while developing:

```powershell
npm run format:check
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:contract
npm run test:coverage
```

The normal unit, integration, and contract suites use recorded Yahoo fixtures and isolated
temporary SQLite databases. They must work without internet access and must never mutate
`.data/raz-trader.sqlite`.

Run the production and browser gates:

```powershell
npm run build
npm run test:e2e
npm run test:pwa
```

The Playwright runner builds the production application, starts it on loopback, creates and
removes an isolated `.data/e2e-<pid>` database directory, and covers Chromium, Firefox,
WebKit, and a Pixel 7 mobile profile. The PWA project is Chromium-specific because detailed
service-worker inspection is Chromium-only.

Run the aggregate source gate before completion:

```powershell
npm run verify
npm audit --omit=dev --audit-level=high
npm audit --audit-level=high
```

`verify` currently runs formatting, ESLint, strict type analysis, the complete default Vitest
run, and a production build. Coverage thresholds, browser/PWA suites, and audits remain
separate commands and must also be run and recorded. Next.js 16 does not run linting as part
of `next build`, so lint and typecheck remain separate mandatory gates.

An optional live Yahoo smoke test remains outside the normal deterministic suite:

```powershell
npm run test:provider:live
```

It may fail because Yahoo endpoints are unofficial, delayed, rate-limited, or changed; such
a failure must not be hidden or mistaken for a deterministic test failure.

## Manual PWA and offline checks

Service-worker caching is disabled during ordinary development to avoid stale development
assets. Validate PWA behavior against a production build on desktop localhost:

```powershell
npm run build
npm run start
```

Then, in Chromium:

1. Open <http://127.0.0.1:3000> and inspect **Application > Manifest**.
2. Confirm the manifest, install icons, standalone display, theme colors, and responsive
   viewport are valid.
3. Confirm `/sw.js` registers and reaches the activated state.
4. Leave the local server running but disconnect the machine from the internet (or use the
   implementation's documented provider-outage test switch) without blocking loopback.
   Local SQLite-backed portfolio access should continue normally, and unavailable Yahoo
   data should fall back only to labeled persisted cache.
5. Separately enable Chromium's browser-offline mode. The safe static shell may load, but
   portfolio/API access must report that the local server is unreachable; private responses
   must not be served from the service-worker cache.
6. Inspect Cache Storage. It may contain versioned public shell/static assets, but must not
   contain API or market-data responses, portfolio pages, backups, AI context,
   mutation requests, rationale, or other sensitive user data.
7. Attempt a write while the server is unreachable. It must fail visibly and must not be
   queued or replayed by background sync.
8. Install a changed service-worker build while a form has unsaved input. The current worker
   must remain active until the user accepts the update; acceptance should activate the new
   worker and reload cleanly.

Browser offline mode blocks requests to the local server as well as the internet. The product's
normal offline promise assumes the local server is still running and only internet/provider
connectivity is unavailable; it does not cache sensitive portfolio responses to make the
application fully usable after the local server stops.

## Command reference

| Goal                         | Command                                                                   |
| ---------------------------- | ------------------------------------------------------------------------- |
| Reproducible install         | `npm ci`                                                                  |
| Apply migrations             | `npm run db:migrate`                                                      |
| Loopback development         | `npm run dev`                                                             |
| Opt-in LAN development       | `npm run dev:lan`                                                         |
| Production build             | `npm run build`                                                           |
| Loopback production start    | `npm run start`                                                           |
| Opt-in LAN production start  | `npm run start:lan`                                                       |
| Unit tests                   | `npm run test:unit`                                                       |
| Integration tests            | `npm run test:integration`                                                |
| Contract tests               | `npm run test:contract`                                                   |
| Browser E2E                  | `npm run test:e2e`                                                        |
| PWA/offline E2E              | `npm run test:pwa`                                                        |
| Aggregate source gate        | `npm run verify`                                                          |
| Optional live-provider smoke | `npm run test:provider:live`                                              |
| Read-only AI context         | `npm run ai:context -- --pretty --output ".data/exports/ai-context.json"` |

See the repository [README](../../README.md) for operator troubleshooting,
[testing guide](../../docs/testing.md) for test-layer scope, and
[feature verification](verification.md) for dated execution evidence.
