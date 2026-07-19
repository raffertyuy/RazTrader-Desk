# Interactive Brokers Local Setup

RazTrader Desk includes optional Client Portal Gateway diagnostics and an IBKR market-data adapter.
Yahoo Finance remains the default source and continues to supply search, research, and hybrid
fallback.

RazTrader does not ask for, receive, store, or log an IBKR username, password, two-factor code,
cookie, session identifier, or account number. It implements no order, order-preview, order-change,
or cancellation endpoint.

Authenticated IBKR quote, FX, and chart reads are currently **disabled pending privacy review**.
IBKR requires `/iserver/accounts` to be called before market-data snapshots, and that bootstrap
returns raw account identifiers. Feature requirement QR-002 currently forbids RazTrader from even
requesting or receiving such an identifier, so the production transport does not call that endpoint
and fails closed before snapshot or history requests. Hybrid mode uses Yahoo fallback; strict
`ibkr` mode reports the data as unavailable. See the official
[Web API documentation](https://ibkrcampus.com/campus/ibkr-api-page/webapi-doc/) and
[Client Portal API reference](https://ibkrcampus.com/campus/ibkr-api-page/cpapi-v1/).

## Future authenticated-validation prerequisites

These prerequisites apply only after the QR-002/vendor-bootstrap conflict has an approved
resolution:

- An opened and funded IBKR Pro account.
- A paper-trading username for the first live validation.
- A Java runtime supported by the current Client Portal Gateway distribution.
- The official Client Portal Gateway downloaded from Interactive Brokers.
- The Market Data API Acknowledgement completed in IBKR Client Portal.
- API-capable market-data subscriptions for exchanges where live data is required. Missing
  entitlements are shown explicitly and hybrid mode may use Yahoo fallback.

## Gateway startup

1. Extract the official Client Portal Gateway to a private local directory.
2. Start the gateway using the command supplied with its distribution.
3. Open the gateway login page on the same computer.
4. Sign in using the paper-trading username and complete two-factor authentication.
5. Keep the gateway process running while using RazTrader.

The default gateway API root used by RazTrader is:

```text
https://127.0.0.1:5000/v1/api
```

Authentication is interactive and may need to be repeated after a daily reset, maintenance, or a
competing IBKR brokerage session.

## RazTrader configuration

Copy `.env.example` to `.env.local` if the local file does not already exist. For the recommended
mode:

```dotenv
RAZ_MARKET_DATA_MODE=hybrid
RAZ_IBKR_BASE_URL=https://127.0.0.1:5000/v1/api
RAZ_IBKR_TLS_MODE=local-self-signed
```

Available modes:

- `yahoo`: current default; no IBKR gateway is contacted.
- `hybrid`: routes eligible quote, FX, and chart requests through the IBKR adapter, then uses an
  explicitly labelled Yahoo fallback while the required bootstrap remains privacy-blocked. Yahoo
  also supplies search, research, and long-range charts.
- `ibkr`: strict read-only diagnostic mode. It does not silently use Yahoo for IBKR-owned
  capabilities, which currently remain unavailable at the privacy boundary.
- `offline`: no upstream provider calls.

`RAZ_IBKR_BASE_URL` accepts only an exact HTTPS loopback URL ending in `/v1/api`. LAN addresses,
public hostnames, embedded credentials, query strings, and fragments are rejected.

`local-self-signed` permits the gateway's local certificate only within RazTrader's dedicated IBKR
HTTPS client. It does not disable certificate verification for Yahoo, Node.js, or the process as a
whole. Use `strict` after configuring a locally trusted gateway certificate.

## Start and inspect status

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
the login form. If the gateway is authenticated, diagnostics deliberately report the market-data
privacy hold rather than claiming that live IBKR reads are operational.

## Authenticated paper-account smoke

The repository retains an explicit opt-in smoke command:

```powershell
$env:RAZ_RUN_LIVE_IBKR = "1"
npm run test:provider:ibkr-live
```

Do not use it as release evidence until QR-002 is amended to permit a reviewed transient bootstrap,
or the adapter moves to a vendor path that does not return prohibited identifiers. In the current
implementation it is expected to fail closed before market-data snapshots. The intended future
smoke remains bounded to:

- AAPL;
- `ES3.SI` by default, or the symbol in `RAZ_IBKR_LIVE_SGX_SYMBOL`; and
- USD/SGD.

The command is intentionally excluded from normal `verify`, runtime, and browser tests. Even after
the privacy decision, it will be an operator observation rather than a deterministic release gate
and must retain no raw provider payload.

## Troubleshooting

### Gateway unreachable

Confirm that Client Portal Gateway is running on the same computer and that the configured port
matches its local API listener. RazTrader will continue using Yahoo in hybrid mode.

### Login required or competing session

Open the local gateway login link from Settings. Log out of another Client Portal, TWS, or API
brokerage session using the same username if IBKR reports a competing session.

### Missing entitlement

After authenticated market-data validation is approved, complete the API acknowledgement and review
the account's API-capable Level 1 subscriptions. A quote visible inside TWS is not necessarily
licensed for off-platform API use.

### Certificate error in strict mode

Either install and configure a locally trusted gateway certificate or return to the scoped
`local-self-signed` mode. Never set `NODE_TLS_REJECT_UNAUTHORIZED=0`.

## Security boundaries

- Never expose the gateway over port forwarding, a public hostname, or public Wi-Fi.
- Never commit `.env.local`, gateway files, logs, cookies, tokens, or account exports.
- IBKR access stays server-side and uses fixed read-only methods.
- The production allowlist excludes `/iserver/accounts`, `/tickle`, and every account/trading
  endpoint while QR-002 remains unchanged.
- The local portfolio ledger remains authoritative; broker responses do not mutate it.
- Account positions, balances, executions, and Flex statements are outside this milestone.
