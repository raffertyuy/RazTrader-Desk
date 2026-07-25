# Interactive Brokers Local Setup

RazTrader Desk includes optional Client Portal Gateway diagnostics and an IBKR market-data adapter.
Yahoo Finance remains the default source and continues to supply search, research, and hybrid
fallback.

RazTrader does not ask for or receive an IBKR username, password, two-factor code, or browser
cookie. It never stores, logs, returns, caches, exports, or otherwise uses account or session
identifiers. Vendor-required account-preflight and keepalive responses are bounded and discarded
without parsing, and authentication status projects only allowlisted booleans into locally
authored states. It implements no position, balance, portfolio, order, order-preview,
order-change, or cancellation endpoint.

Authenticated IBKR quote, FX, and chart reads enrich market data for assets already in RazTrader.
They do not import an IBKR watchlist or brokerage portfolio, and the local ledger remains the sole
source for portfolio quantities and accounting. Hybrid mode uses Yahoo fallback when IBKR is
unavailable or not entitled; strict `ibkr` mode keeps the affected value unavailable. See the
official
[Web API documentation](https://ibkrcampus.com/campus/ibkr-api-page/webapi-doc/) and
[Client Portal API reference](https://ibkrcampus.com/campus/ibkr-api-page/cpapi-v1/).

## Authenticated-validation prerequisites

- An opened and funded IBKR Pro account.
- A Java runtime supported by the current Client Portal Gateway distribution.
- The official Client Portal Gateway downloaded from Interactive Brokers.
- The Market Data API Acknowledgement completed in IBKR Client Portal.
- API-capable market-data subscriptions for exchanges where live data is required. Missing
  entitlements are shown explicitly and hybrid mode may use Yahoo fallback.

## Gateway startup

1. Download the official Client Portal Gateway from the vendor documentation linked above.
2. Extract it into `clientportal.gw/` at the RazTrader repository root. The directory is ignored by
   Git and must contain `bin/run.bat`, `bin/run.sh`, and `root/conf.yaml`.
3. From the repository root, run the platform launcher:

   ```powershell
   # Windows PowerShell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\start-with-ibkr.ps1
   ```

   ```sh
   # macOS or Linux
   bash ./start-with-ibkr.sh
   ```

4. Open <https://localhost:5000>, accept the local certificate, sign in, and complete two-factor
   authentication.
5. Keep the Gateway process running while using RazTrader.

The launcher checks `127.0.0.1:5000` first. If the port is already listening it leaves that process
alone; otherwise it starts the platform-specific Gateway script in the background and waits up to
60 seconds. It then starts RazTrader in `hybrid` mode. This is a TCP-port check, not authentication:
the user still completes IBKR login and MFA in the browser. If another application owns port 5000,
stop it before using the launcher.

If port 3000 is already occupied, the interactive launcher defaults to leaving it unchanged. It may
restart an existing process only when both the RazTrader health response and the operating-system
listener command identify this exact checkout. A verified RazTrader can be restarted on port 3000
or stopped and restarted on another validated port. An unrelated application is never terminated;
RazTrader may instead use another port. Ambiguous ownership fails closed.

There is deliberately no production build before this development startup. `next dev` recompiles
changed source automatically. The launcher also refuses to run two development instances from the
same checkout simultaneously because they would contend for `.next` and the local SQLite database.

For visible vendor diagnostics, start the Gateway manually from `clientportal.gw/`:

```powershell
# Windows
.\bin\run.bat .\root\conf.yaml
```

```sh
# macOS or Linux
sh ./bin/run.sh ./root/conf.yaml
```

The default gateway API root used by RazTrader is:

```text
https://127.0.0.1:5000/v1/api
```

Authentication is interactive and may need to be repeated after a daily reset, maintenance, or a
competing IBKR brokerage session.

The Gateway is a separate process. Before using live data, confirm its listener is loopback-only,
its `ips.allow` configuration contains only `127.0.0.1`, or Windows Firewall blocks inbound TCP
port 5000 from LAN/public clients. Pointing RazTrader at `127.0.0.1` does not itself restrict a
Gateway that listens on `0.0.0.0`.

## RazTrader configuration

The platform launcher forces `hybrid` mode for the RazTrader process it starts. Copy `.env.example`
to `.env.local` if the local file does not already exist, and use these values when starting the app
manually:

```dotenv
RAZ_MARKET_DATA_MODE=hybrid
RAZ_IBKR_BASE_URL=https://127.0.0.1:5000/v1/api
RAZ_IBKR_TLS_MODE=local-self-signed
```

Available modes:

- `yahoo`: current default; no IBKR gateway is contacted.
- `hybrid`: routes eligible quote, FX, and chart requests through the IBKR adapter, then uses an
  explicitly labelled Yahoo fallback when necessary. Yahoo also supplies search, research, and
  long-range charts.
- `ibkr`: strict read-only diagnostic mode. It does not silently use Yahoo for IBKR-owned
  capabilities.
- `offline`: no upstream provider calls.

`RAZ_IBKR_BASE_URL` accepts only an exact HTTPS loopback URL ending in `/v1/api`. LAN addresses,
public hostnames, embedded credentials, query strings, and fragments are rejected.

`local-self-signed` permits the gateway's local certificate only within RazTrader's dedicated IBKR
HTTPS client. It does not disable certificate verification for Yahoo, Node.js, or the process as a
whole. Use `strict` after configuring a locally trusted gateway certificate.

## Start and inspect status

For the normal IBKR startup, run the platform launcher documented above. For a manual startup, run
the Gateway first and then use a second terminal:

```powershell
npm run db:migrate
npm run dev
```

Open RazTrader, then open **Settings → Interactive Brokers**. The status can report:

- disabled;
- gateway unreachable;
- login required;
- authenticated;
- competing session;
- rate limited;
- maintenance/reset; or
- unknown.

When login is required, RazTrader exposes only the fixed local gateway login link. It never proxies
the login form. If the gateway is authenticated, diagnostics report that state without exposing
the raw upstream response or identifiers.

After RazTrader reports `Authenticated`, open **Watchlist** and choose **Refresh**. Only existing
local watchlist assets are enriched. No brokerage holding, quantity, or account data is imported.

## Authenticated market-data smoke

The repository retains an explicit opt-in smoke command:

```powershell
$env:RAZ_RUN_LIVE_IBKR = "1"
npm run test:provider:ibkr-live
```

The smoke remains bounded to:

- AAPL;
- `ES3.SI` by default, or the symbol in `RAZ_IBKR_LIVE_SGX_SYMBOL`; and
- USD/SGD.

The command is intentionally excluded from normal `verify`, runtime, and browser tests. It is an
operator observation rather than a deterministic release gate and must retain no raw provider
payload or broker identifier.

## Troubleshooting

### Gateway unreachable

Confirm that Client Portal Gateway is running on the same computer and that the configured port
matches its local API listener. RazTrader will continue using Yahoo in hybrid mode.

### Login required or competing session

Open the local gateway login link from Settings. Log out of another Client Portal, TWS, or API
brokerage session using the same username if IBKR reports a competing session.

### Missing entitlement

Complete the API acknowledgement and review the account's API-capable Level 1 subscriptions. A
quote visible inside TWS is not necessarily licensed for off-platform API use.

### Certificate error in strict mode

Either install and configure a locally trusted gateway certificate or return to the scoped
`local-self-signed` mode. Never set `NODE_TLS_REJECT_UNAUTHORIZED=0`.

## Security boundaries

- Never expose the gateway over port forwarding, a public hostname, or public Wi-Fi.
- Prefer a loopback-only Gateway listener. If the distribution listens on all interfaces, restrict
  its `ips.allow` list to `127.0.0.1` or enforce an inbound firewall block for its port before live
  validation.
- Never commit `.env.local`, gateway files, logs, cookies, tokens, or account exports.
- IBKR access stays server-side and uses fixed read-only methods.
- The production allowlist includes only the exact discard-only `/iserver/accounts` preflight,
  discard-only `/tickle` keepalive, boolean-only authentication status, and fixed contract/market
  data methods. Every other account and trading endpoint is excluded.
- RazTrader's local watchlist owns membership and ordering; IBKR supplies market observations only.
- The local portfolio ledger remains authoritative; broker responses do not mutate it.
- Account positions, balances, executions, and Flex statements are outside this milestone.
