# Contract: IBKR Market-Data Boundary

**Feature:** `006-ibkr-yahoo-hybrid`

## Purpose

Permit an authenticated local Client Portal Gateway to improve market information for existing
RazTrader assets without exposing brokerage account data or any trading capability.

## Fixed upstream operations

| Operation             | Method | Exact path                       | Response handling                                                                                                                                        |
| --------------------- | ------ | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication status | `POST` | `/iserver/auth/status`           | Parse a bounded body, project only `authenticated`, `connected`, and `competing` booleans, discard every other field, and use locally authored messages. |
| Market-data preflight | `GET`  | `/iserver/accounts`              | Bound and drain bytes; do not parse, retain, log, return, cache, back up, or export the body.                                                            |
| Session keepalive     | `POST` | `/tickle`                        | Bound and drain bytes; do not parse or retain session, user, hardware, or server identifiers.                                                            |
| Contract search       | `GET`  | `/iserver/secdef/search`         | Parse bounded contract candidates needed for unique market identity.                                                                                     |
| Contract identity     | `GET`  | `/iserver/contract/{conid}/info` | Parse only bounded identity fields for one digits-only candidate; require exact identity agreement before binding.                                       |
| Quote snapshot        | `GET`  | `/iserver/marketdata/snapshot`   | Parse only requested market-data fields for validated contract IDs.                                                                                      |
| Historical bars       | `GET`  | `/iserver/marketdata/history`    | Parse only bounded normalized bar fields for one validated contract ID.                                                                                  |

There is no generic path method. Every request uses the configured exact HTTPS loopback origin,
rejects cross-origin redirects, applies a bounded timeout and response limit, and participates in
the shared pacing governor.

`{conid}` is a digits-only path segment obtained from a unique bounded search candidate. Contract
identity parsing is limited to the returned conid, ticker, security type, currency, and listing
exchange needed to reject a mismatch; no account or portfolio field is accepted.

## Measurable transport limits

- Authentication status, account preflight, and keepalive responses: at most 65,536 bytes.
- Contract search/details, snapshots, and history responses: at most 1,048,576 bytes.
- Authentication status timeout: 5 seconds; every market-data operation timeout: 10 seconds.
- Keepalive: only while a market-data method is actively requested and never more than once per
  60 seconds per client instance.
- Account preflight: singleflight and once per client instance until a `401` invalidates the
  authenticated session.
- Shared request-start pacing: at most 10 starts per rolling second; historical concurrency:
  at most 5 requests.
- Automatic HTTP retries: none. The documented snapshot flow performs one preflight read and one
  data read after 500 milliseconds. A `429` exposes only bounded `Retry-After` metadata to the
  routing layer.

## Application-facing contract

The preflight and keepalive expose only completion or a safe typed failure. No upstream body or
identifier crosses into an application service.

Normalized quote, chart, and FX results preserve:

- actual provider;
- provider-specific contract identity;
- observation and retrieval time;
- session/availability classification;
- freshness;
- entitlement state; and
- explicit Yahoo fallback reason when applicable.

## Local ownership invariants

- RazTrader's local watchlist owns membership and ordering.
- `ledger_events` owns portfolio membership, quantities, cost basis, and results.
- Broker responses cannot create, remove, reorder, reconcile, or mutate either source.
- A generic market quote may be reused wherever the same local canonical asset is displayed.

## Default-denied families

All other gateway operations are forbidden, including account detail, portfolio, positions,
balances, ledger, trades, executions, orders, order replies, previews, modifications,
cancellations, scanners, Flex activity, notifications, and arbitrary passthroughs.
