# Research: IBKR and Yahoo Hybrid Market Data

**Feature:** `006-ibkr-yahoo-hybrid`  
**Date:** 2026-07-18

## Decisions

### Client Portal Gateway is the first IBKR transport

RazTrader will integrate with the official local Client Portal Gateway over a narrowly scoped server-only HTTPS client. The gateway remains a separate user-run Java process and the user authenticates in its local browser flow with IBKR credentials and two-factor authentication. RazTrader never receives those credentials.

This is preferred over TWS/IB Gateway for the first milestone because the existing Next.js process can call the official HTTP API directly. TWS would require an additional official-language bridge because IBKR does not provide an official Node.js TWS client.

### Capability routing, not a global provider replacement

The application will route by capability:

- Yahoo: friendly search, fundamentals, dividend history, earnings, analyst targets, news, and five-year/maximum charts.
- IBKR preferred with Yahoo fallback in hybrid mode: current quotes, FX, and charts through one year.
- Strict IBKR mode: no silent Yahoo fallback for IBKR-owned capabilities.

Provider source, timestamp, freshness, and fallback reason remain explicit.

### No account or trading integration in milestone one

The first milestone does not read positions, balances, executions, trades, Flex reports, orders, or account mutation endpoints. It contains no order placement, preview, reply, cancellation, or automated trading code.

### Gateway security model

The IBKR client will:

- accept only an HTTPS URL on loopback;
- use a dedicated TLS configuration rather than process-wide certificate weakening;
- expose typed methods for an allowlist of read-only paths;
- reject redirects outside the exact configured origin;
- return bounded safe failures without raw upstream bodies, cookies, headers, sessions, account IDs, or local paths;
- remain disabled in LAN mode for this milestone.

### Authentication and lifecycle

There is no static API key for Client Portal Gateway. The app observes gateway reachability and `/iserver/auth/status`, uses `/tickle` only on a bounded server-side cadence, and treats login resets or competing sessions as normal operational states.

### Market-data details

IBKR snapshot requests require a preflight subscription request before fields may be populated. The adapter will account for that behavior and will not convert missing fields to zero.

Historical requests will remain within documented pacing and point limits. The first milestone avoids long-range chunking by leaving five-year and maximum charts on Yahoo.

### Provider identities

A canonical RazTrader asset may have multiple external bindings. Existing Yahoo identity remains intact; an IBKR binding stores a contract ID (`conid`) and provider-specific exchange/currency metadata. Contract resolution must be unique and must not guess among ambiguous exchanges or currencies.

## Primary sources reviewed

- IBKR Client Portal Web API v1 documentation
- IBKR market-data subscription and API acknowledgement documentation
- IBKR Web API changelog
- IBKR TWS API documentation
- Existing RazTrader architecture, security, caching, provider contract, and data-source documentation

## Unresolved implementation detail

Client Portal Gateway commonly uses a local self-signed certificate. The plan permits either a user-supplied trusted certificate/fingerprint or an explicit loopback-only self-signed mode implemented with a dedicated client. The implementation phase must choose the smallest option that can be tested deterministically without disabling TLS validation process-wide.
