# Quickstart: Authenticated IBKR Market Data

## Preconditions

- RazTrader runs only on loopback.
- Client Portal Gateway runs locally. Before live validation, verify that its listener is
  loopback-only, its own `ips.allow` list contains only `127.0.0.1`, or an inbound firewall rule
  blocks TCP port 5000 from LAN/public clients. Configuring RazTrader itself to use `127.0.0.1`
  does not restrict the separate Gateway listener.
- The operator has completed interactive login and sees `Client login succeeds`.
- `.env.local` selects `hybrid`, the exact loopback API root, and scoped local TLS handling.

## Acceptance flow

1. Start or restart RazTrader after changing `.env.local`.
2. Open `http://127.0.0.1:3000/watchlist`.
3. Confirm Settings reports the local IBKR Gateway as authenticated.
4. Refresh the existing local watchlist.
5. Confirm an entitled quote identifies Interactive Brokers as its actual source.
6. Confirm Yahoo-backed research continues to identify Yahoo.
7. If IBKR is unavailable or not entitled, confirm the quote is explicitly marked as Yahoo
   fallback or unavailable rather than fabricated.
8. Confirm local watchlist membership/order and local portfolio quantities are unchanged.

## Optional bounded live observation

Run the repository's explicit IBKR live-smoke command only while the local Gateway is
authenticated. It observes AAPL, one SGX instrument, and USD/SGD through normalized market-data
ports. It must not print or retain raw Gateway responses and remains outside deterministic release
evidence.

## Recovery

- After a Gateway reset or logout, complete interactive login again.
- After editing `.env.local`, restart the development server; the application also re-registers
  route services after a development hot reload.
- Hybrid mode continues with honest Yahoo fallback when IBKR cannot serve a capability.
