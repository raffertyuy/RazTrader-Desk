# IBKR and Yahoo Finance Hybrid Data Strategy

> **Historical proposal — superseded.** The authoritative first milestone is
> [`specs/006-ibkr-yahoo-hybrid/spec.md`](../specs/006-ibkr-yahoo-hybrid/spec.md), which excludes
> account positions, balances, activity, and Flex integration. The account/Flex phases and related
> endpoint/configuration ideas below are not approved implementation guidance. The implemented
> milestone uses IBKR only for market-data enrichment of existing local assets, with narrowly
> quarantined session plumbing and no broker watchlist or portfolio synchronization; see
> [Interactive Brokers local setup](ibkr-local-setup.md).

**Status:** Proposed for discussion  
**Date:** 2026-07-18  
**Scope:** Documentation and architecture decision only. No runtime behavior has been changed.

## Decision summary

RazTrader Desk should not replace Yahoo Finance outright. The recommended direction is a
**capability-routed hybrid**:

- **IBKR Client Portal Gateway** becomes the preferred source for account-aware, broker-grade
  information: contract identity, current quotes, short/medium-range historical bars, FX, current
  positions, cash, and account balances.
- **Yahoo Finance** remains the preferred research source for the capabilities it already supplies
  well in RazTrader Desk: friendly search, fundamentals, market-wide dividend history, earnings,
  analyst targets, news metadata, and initially long-range charts.
- **IBKR Flex Web Service** is a later, separate integration for durable broker activity such as
  trades, commissions, cash movements, dividends received, interest, and corporate actions.
- RazTrader remains **read-only with respect to IBKR**. No order placement, cancellation, order
  preview, or trading endpoint will be implemented as part of this work.
- Existing local ledger events remain authoritative. Broker data may be compared with or imported
  into the ledger only through an explicit preview and confirmation workflow.

This gives RazTrader better quote and portfolio fidelity without giving up the richer research
sections that IBKR does not replace cleanly.

## Why this is the best balance

### Why not IBKR-only

IBKR is a strong source for tradable contract identity, live or delayed market data, FX, and the
user's own account state. It is not a complete replacement for RazTrader's research surface.
IBKR's Web API changelog states that several fundamental snapshot tags, including dividend amount,
dividend yield, ex-date, P/E, market capitalization, EPS, and beta, were deprecated from the API in
January 2026. IBKR news also depends on a small set of enabled providers and, in some cases,
additional subscriptions.

An IBKR-only switch would therefore make several existing RazTrader sections less complete:

- fundamentals;
- market-wide dividend history;
- analyst targets;
- earnings history and estimates; and
- general company news.

### Why not Yahoo-only

Yahoo is unofficial and can be delayed, rate-limited, incomplete, changed, or unavailable. It also
cannot provide an authoritative view of the user's IBKR account, contract identifiers, current
broker positions, cash balances, or executions. The current source policy and limitations are
already documented in [Data Sources](data-sources.md).

### Why a routed hybrid is better than a simple fallback

A single global provider switch is too coarse. The providers are good at different things, so the
application should select a provider **per capability**, not once for the whole process.

The selection must remain visible in the UI and cache metadata. A Yahoo fallback must never be
presented as IBKR data, and a cached IBKR value must never be relabeled as fresh after a gateway
failure.

## Recommended capability policy

| Capability                                                 | Primary source        | Secondary source            | Initial behavior                                                                                               |
| ---------------------------------------------------------- | --------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Asset search                                               | Yahoo                 | IBKR contract search        | Yahoo provides the friendly candidate list; IBKR confirms a selected contract and stores its `conid`.          |
| Current quote                                              | IBKR                  | Yahoo                       | Prefer IBKR when authenticated and entitled; otherwise return an honestly labeled Yahoo result.                |
| Intraday chart                                             | IBKR                  | Yahoo                       | Use IBKR where the requested interval and entitlement are available.                                           |
| One month through one year chart                           | IBKR                  | Yahoo                       | Prefer IBKR; preserve current normalized bar validation and cache behavior.                                    |
| Five year and maximum chart                                | Yahoo                 | None initially              | Keep Yahoo initially because IBKR history is capped per request and requires careful chunking.                 |
| FX                                                         | IBKR                  | Yahoo                       | Prefer IBKR; Yahoo remains fallback. Forex normally does not require a separate IBKR market-data subscription. |
| Fundamentals                                               | Yahoo                 | None                        | Do not depend on deprecated IBKR fundamental tags.                                                             |
| Dividend history                                           | Yahoo                 | None                        | This means market-wide declared dividend history, not dividends actually received in the account.              |
| Earnings                                                   | Yahoo                 | None                        | Preserve unavailable and not-applicable states.                                                                |
| Analyst targets                                            | Yahoo                 | None                        | Preserve existing source and horizon warnings.                                                                 |
| News metadata                                              | Yahoo                 | None initially              | An IBKR news adapter can be evaluated separately if the user subscribes to an eligible provider.               |
| Current account positions                                  | IBKR                  | None                        | Read-only account snapshot. Do not mutate the RazTrader ledger automatically.                                  |
| Cash and account balances                                  | IBKR                  | None                        | Read-only account snapshot with masked account identity in the UI.                                             |
| Trades, fees, dividends received, interest, cash movements | IBKR Flex Web Service | Manual CSV/backup workflows | Add only in a later reconciliation/import phase with preview, idempotency, and confirmation.                   |

## Selected IBKR integration path

### Use Client Portal Gateway first

The first adapter should use the official **IBKR Client Portal Gateway**, not a custom Python bridge
and not an unofficial Node implementation of the TWS socket protocol.

This fits the current application because RazTrader is already one local Next.js/Node process. The
server can call the gateway's local HTTP and WebSocket endpoints directly:

```text
Browser
  -> RazTrader Next.js server
       -> provider selection policy
            -> Yahoo Finance adapter
            -> IBKR HTTP client
                 -> https://localhost:5000/v1/api
                      -> Client Portal Gateway
                           -> IBKR
```

The gateway is still a separate Java process because IBKR requires it for individual Web API
clients. It cannot be replaced by code embedded in Next.js, and authentication must occur through a
browser on the same machine. RazTrader can nevertheless make the operational experience much
better by adding:

- connection diagnostics;
- a clear **Open IBKR login** action;
- session keepalive while RazTrader is running;
- bounded retry and backoff;
- entitlement-specific error messages; and
- optional helper scripts that verify Java and start a user-supplied gateway installation.

RazTrader must not redistribute the gateway binary or store IBKR credentials.

### Why not TWS or IB Gateway first

The TWS API is mature and suitable for high-volume streaming, but IBKR's official client libraries
are Python, Java, C++, C#, and Visual Basic rather than Node.js. Using it safely would add another
locally managed bridge process and protocol surface.

A TWS/IB Gateway adapter remains a reasonable future option if the Client Portal Gateway proves too
fragile for daily use or if substantially more streaming throughput is needed. It should be a
second adapter behind the same provider ports, not the first implementation.

### Why not OAuth first

For an individual account, Client Portal Gateway is the intended local authentication route. OAuth
onboarding is designed for different deployment and third-party integration scenarios and would
add unnecessary registration and compliance work for this single-user local application.

## Authentication and secrets

### Market data and current account state

There is **no static API key** for the recommended Client Portal Gateway integration.

The user will:

1. run Client Portal Gateway locally;
2. open its local login page;
3. authenticate with normal IBKR credentials and two-factor authentication; and
4. leave the gateway running while RazTrader uses it.

RazTrader must never request, receive, store, log, or proxy the username, password, two-factor code,
session cookie, or browser form data.

The gateway session is operational state rather than application configuration. It may time out
without keepalive, it is subject to daily resets and maintenance, and a username can have only one
active brokerage session across IBKR platforms. These conditions must be visible as normal
connection states, not generic application failures.

### Historical broker activity

A later Flex Web Service integration does use a secret **Flex token** and one or more query IDs. The
user creates them manually in Client Portal after configuring Activity and/or Trade Confirmation
Flex Queries.

The token must be stored only in an ignored local secret source such as `.env.local` or an operating
system credential store. It must be excluded from:

- Git;
- SQLite backups;
- AI context exports;
- logs;
- error responses; and
- browser-visible configuration payloads.

Activity Flex data is normally appropriate for once-daily synchronization rather than continuous
polling.

## Account and subscription prerequisites

Before live validation, the user must confirm:

- the account is open, funded, and **IBKR Pro**;
- the **Market Data API Acknowledgement** is enabled in Client Portal;
- the username has the required API-capable Level 1 subscriptions for US and SGX instruments where
  live data is expected; and
- a paper-trading username is available for the first end-to-end test.

IBKR treats API data as off-platform data. A quote visible in TWS at no charge is not necessarily
licensed for API use. Missing entitlements must produce a specific degraded state and allow the
hybrid policy to use Yahoo where configured.

## Proposed application architecture

The current architecture already isolates market-data providers from React, accounting, and SQLite.
See [Architecture](architecture.md) and the current
[Market Data Provider contract](../specs/001-investor-watchlist-ledger/contracts/market-data-provider.md).
The integration should extend those boundaries rather than place IBKR calls in route handlers or UI
components.

### 1. Provider registry

Replace the composition root's single provider choice with a registry:

```ts
interface MarketDataProviderRegistry {
  get(provider: ProviderName): MarketDataProvider;
}
```

Initial providers:

- `YAHOO`;
- `IBKR`;
- `OFFLINE`; and
- guarded `FIXTURE` providers for deterministic tests.

### 2. Capability selection policy

Add a provider-selection service above individual adapters:

```ts
interface ProviderSelectionPolicy {
  candidates(input: {
    capability: MarketDataCapability;
    asset: CanonicalAsset;
    range?: ChartRange;
  }): readonly ProviderRoute[];
}
```

A route identifies the provider binding, priority, and whether fallback is allowed. This policy is
where the matrix in this document is enforced.

### 3. Multiple provider bindings per asset

The current `assets` record stores one provider and one provider symbol. A hybrid design needs more
than one external identity for the same canonical asset.

Add an `asset_provider_bindings` table containing at least:

- canonical asset ID;
- provider;
- provider symbol;
- provider-specific ID, including IBKR `conid`;
- exchange code;
- currency;
- binding status;
- identity confidence;
- last validation time; and
- safe failure metadata.

Recommended migration sequence:

1. add the bindings table;
2. seed one binding from every existing asset's current provider fields;
3. keep legacy asset provider columns temporarily for backward compatibility;
4. add IBKR bindings through explicit resolution; and
5. remove or redefine legacy columns only in a later schema/backup-version change.

This avoids rewriting every asset as “IBKR” and preserves existing Yahoo identities and caches.

### 4. Provider-specific cache identity

Every normalized cache entry must remain keyed by provider as well as capability and external
identity. The application may return a fallback value, but it must preserve:

- actual provider;
- provider source timestamp;
- retrieval timestamp;
- fallback reason;
- last successful time;
- freshness state; and
- entitlement or authentication failure metadata where safe.

A fallback response should be a normal routed result, not a silent cache overwrite.

### 5. IBKR client boundary

Create a server-only, allowlisted client for the exact loopback gateway origin. It should expose
only methods needed by the read-only adapter, such as:

- authentication status and keepalive;
- account discovery;
- contract search and contract details;
- market-data snapshots;
- historical bars;
- current positions;
- portfolio summary; and
- account ledger.

The client must reject every non-allowlisted path and every trading-related endpoint. No generic
“request any IBKR URL” method should be exported outside the infrastructure adapter.

### 6. Scoped TLS handling

Client Portal Gateway normally presents a local certificate that is not publicly trusted.
RazTrader must not disable TLS verification process-wide with
`NODE_TLS_REJECT_UNAUTHORIZED=0`.

The implementation should use a dedicated HTTPS client scoped to:

- an exact loopback hostname;
- an exact configured port;
- no redirects to non-loopback hosts; and
- either a user-supplied trusted certificate/fingerprint or an explicit local self-signed mode.

The selected TLS mode must be visible in diagnostics and never affect Yahoo or any other outbound
request.

### 7. Connection diagnostics

Add an IBKR section to Settings with these states:

- disabled;
- gateway unreachable;
- login required;
- authenticated;
- competing brokerage session;
- market-data entitlement missing;
- rate limited;
- maintenance/reset; and
- degraded with Yahoo fallback active.

The application must continue to start and preserve all local portfolio workflows when the gateway
is missing or logged out.

## Proposed configuration

The exact names can change during implementation, but the intended shape is:

```dotenv
# Existing safe default remains Yahoo until the user opts in.
RAZ_MARKET_DATA_MODE=hybrid

# Client Portal Gateway is local and read-only from RazTrader's perspective.
RAZ_IBKR_BASE_URL=https://localhost:5000/v1/api
RAZ_IBKR_TLS_MODE=local-self-signed

# Optional when a username can see more than one account.
RAZ_IBKR_ACCOUNT_ID=

# Later phase only: Flex Web Service.
RAZ_IBKR_FLEX_TOKEN=
RAZ_IBKR_ACTIVITY_QUERY_ID=
RAZ_IBKR_TRADE_QUERY_ID=
```

Rules:

- `hybrid` must degrade to Yahoo rather than block startup when IBKR is unavailable;
- `ibkr` may be offered as a strict diagnostic mode with no Yahoo fallback;
- `yahoo`, `offline`, and guarded `fixture` behavior must remain supported;
- secrets must be omitted from public diagnostics; and
- unknown modes must continue to fail closed.

## Rate limits and request strategy

The IBKR Web API has global and endpoint-specific pacing limits. Historical data is also bounded by
concurrency and a maximum number of points per response.

The adapter should therefore:

- reuse the existing singleflight and persistent cache service;
- deduplicate contract resolution and quote requests;
- batch snapshots within current IBKR limits;
- cap concurrent historical requests below the documented maximum;
- use jittered backoff for 429 and temporary infrastructure failures;
- never retry invalid contracts or entitlement errors blindly;
- call keepalive on a separate bounded cadence; and
- keep long-range chunking out of the first implementation.

## Account reconciliation design

Current IBKR positions and the RazTrader ledger answer different questions:

- IBKR shows the broker's current account state.
- RazTrader preserves the user's local audit trail and calculations.

The first account integration should be **comparison only**:

1. retrieve IBKR positions and cash;
2. map contracts to canonical assets through provider bindings;
3. compare quantities and currencies with projected local positions;
4. show matched, missing, and differing records; and
5. make no ledger mutation.

A later import workflow may create snapshots or trade events only after:

- a deterministic preview;
- duplicate detection;
- source identifiers and idempotency checks;
- explicit user decisions for unmatched contracts;
- exact decimal normalization; and
- confirmation in one atomic transaction.

Flex Query data is the preferred source for historical broker activity because it can include
trades, commissions, dividends, interest, cash movements, and corporate actions. The live gateway
should not be treated as a complete long-term statement archive.

## Read-only safety contract

The IBKR feature must enforce these non-negotiable rules:

- no order-placement code;
- no order-cancellation code;
- no “what-if” order endpoint;
- no generic passthrough endpoint;
- no browser-to-IBKR direct calls;
- no account credentials or session cookies in RazTrader;
- no gateway exposure to the LAN or public internet;
- no automatic ledger mutation from a broker response;
- no missing value converted to zero; and
- no provider fallback hidden from the user.

A unit test should enumerate the allowed IBKR endpoint prefixes and prove that trading endpoints are
rejected.

## What can be developed remotely

The implementation can be created entirely through the connected GitHub repository and a remote
cloud development environment. The user does not need to perform development work on a laptop.
Remote work can include:

- branches, commits, and draft pull requests;
- schema migrations and backup-version handling;
- provider registry and routing policy;
- IBKR HTTP adapter;
- deterministic recorded fixtures;
- unit, integration, contract, and browser tests;
- settings and diagnostics UI;
- documentation and setup scripts; and
- static validation, build, and non-live test execution.

The remote environment cannot authenticate to the user's personal IBKR account and should never be
given the user's credentials. The following operational steps require the user's own computer at
final validation time:

- install or unzip the official Client Portal Gateway and a suitable Java runtime;
- log in locally with IBKR two-factor authentication;
- enable the API acknowledgement and any market-data subscriptions;
- add local `.env.local` configuration;
- run one bounded live smoke test; and
- create a Flex token/query later if historical account synchronization is approved.

These are setup and validation steps, not software development tasks. They can be reduced to a
short checklist and helper command after the implementation is ready.

## Delivery plan

### Phase 0 — decision document

- This document only.
- No production code or configuration changes.
- Resolve the open questions below before implementation.

### Phase 1 — hybrid foundation

- add `IBKR` provider types and capability routing;
- add provider bindings and migration;
- add deterministic IBKR fixtures and contract tests;
- add configuration validation;
- keep Yahoo behavior unchanged when hybrid mode is not enabled.

### Phase 2 — Client Portal Gateway market data

- connection status and keepalive;
- contract resolution and `conid` binding;
- IBKR-preferred quotes;
- IBKR-preferred FX;
- IBKR charts through one year;
- Yahoo fallback with explicit provenance;
- settings diagnostics and bounded live smoke script.

### Phase 3 — account comparison

- account discovery;
- current positions, summary, and ledger reads;
- canonical asset matching;
- read-only reconciliation UI;
- no mutation.

### Phase 4 — Flex history import

- local secret configuration;
- Activity and Trade Confirmation Flex retrieval;
- preview and mapping;
- idempotent, explicit import into the local ledger;
- commissions, dividends received, interest, and cash movement handling.

### Phase 5 — optional enhancements

- long-range IBKR chart chunking;
- WebSocket streaming where it provides a real UX benefit;
- optional TWS/IB Gateway adapter;
- optional subscribed IBKR news provider;
- packaged local launcher experience without redistributing IBKR software.

## Acceptance criteria for the first implementation

The first implementation is complete when:

- Yahoo-only mode behaves exactly as before;
- hybrid mode starts normally with no gateway running;
- the UI clearly reports that IBKR login is required;
- an authenticated paper account can resolve one US stock, one SGX security, and USD/SGD;
- quotes and one-year charts prefer IBKR where entitled;
- fundamentals, earnings, analyst targets, dividends, and news still come from Yahoo;
- every displayed value identifies its actual provider and freshness;
- entitlement, session, and rate-limit failures do not erase prior normalized data;
- no trading endpoint is reachable from application code;
- all deterministic tests pass without IBKR network access; and
- the only live test is an explicit, optional operator action.

Suggested validation instruments:

- `AAPL` for a US equity;
- `ES3` / the matching SGX contract for a Singapore ETF; and
- `USD/SGD` for FX.

## Open decisions for discussion

1. Should Phase 2 include only market data, or market data plus the read-only account comparison?
   Recommendation: market data first, account comparison in a separate pull request.
2. Is daily Client Portal Gateway login acceptable for the initial release?
   Recommendation: yes, because it avoids an additional bridge service and keeps the Node
   architecture simple.
3. Should Yahoo fallback occur automatically when IBKR is logged out or missing entitlement?
   Recommendation: yes in `hybrid` mode, never in strict `ibkr` mode, and always with visible
   provenance.
4. Should five-year and maximum charts stay on Yahoo initially?
   Recommendation: yes; add IBKR chunking only after the core adapter is stable.
5. Should Flex synchronization be included in the first milestone?
   Recommendation: no. Treat it as a separate security- and accounting-sensitive phase.
6. Should the app allow IBKR reads while RazTrader is running in LAN mode?
   Recommendation: disable by default and require a separate explicit opt-in because the local app
   has no authentication.

## References

Repository references:

- [Architecture](architecture.md)
- [Data Sources](data-sources.md)
- [Market-data caching](market-data-caching.md)
- [Security](security.md)
- [Market Data Provider contract](../specs/001-investor-watchlist-ledger/contracts/market-data-provider.md)

Official IBKR references reviewed for this proposal:

- [IBKR Web API v1.0 documentation](https://ibkrcampus.com/campus/ibkr-api-page/cpapi-v1/)
- [IBKR Market Data Subscriptions](https://ibkrcampus.com/campus/ibkr-api-page/market-data-subscriptions/)
- [IBKR Web API changelog](https://ibkrcampus.com/campus/ibkr-api-page/web-api-changelog/)
- [IBKR Flex Web Service](https://ibkrcampus.com/campus/ibkr-api-page/flex-web-service/)
- [IBKR TWS API documentation](https://ibkrcampus.com/campus/ibkr-api-page/twsapi-doc/)
