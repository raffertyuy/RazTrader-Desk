# Implementation Plan: IBKR and Yahoo Hybrid Market Data

**Branch:** `006-ibkr-yahoo-hybrid`  
**Specification:** [spec.md](spec.md)  
**Status:** In implementation

## Summary

Add optional, read-only Interactive Brokers Client Portal Gateway support without replacing Yahoo Finance or making a broker connection a startup requirement. The first milestone introduces hybrid and strict IBKR modes, a safe gateway diagnostics boundary, per-capability provider routing, additive external provider bindings, and IBKR-preferred quotes, FX, and charts through one year. Yahoo continues to own research capabilities and long-range charts.

**Current implementation hold (2026-07-19):** Client Portal requires an
`/iserver/accounts` bootstrap before market-data snapshots and returns raw account identifiers.
That vendor contract conflicts with QR-002. The production adapter therefore excludes
`/iserver/accounts` and `/tickle`, fails closed before snapshot/history reads, and keeps hybrid
Yahoo fallback operational. Authenticated IBKR completion requires a product-owner privacy
decision and is not part of the verified local result.

## Constitution and governance check

This feature changes an external-provider trust boundary and adds optional brokerage connectivity. It therefore uses the Full Spec Kit profile. Before production code is considered complete, the constitution and live `AGENTS.md` product boundary must be amended to permit optional read-only broker data while continuing to prohibit order submission, simulation, cancellation, automated trading, mandatory broker login, and paid-service dependency.

That governance amendment is complete in constitution version `3.1.0`, and the live `AGENTS.md`
boundary is reconciled. It permits optional read-only broker market data but does not resolve the
separate QR-002 conflict described above.

The feature preserves:

- local-first startup and useful offline/Yahoo behavior;
- deterministic offline normal tests;
- server-only provider access;
- exact decimal strings and existing accounting semantics;
- explicit source, timestamp, session, freshness, and fallback provenance;
- an authoritative local ledger with no broker-driven mutation.

## Technical context

- Runtime: Node.js `24.18.0`
- Framework: Next.js App Router, React, strict TypeScript
- Persistence: SQLite through Drizzle ORM
- Tests: Vitest and Playwright
- Existing market provider: `yahoo-finance2` behind `MarketDataProvider`
- New external process: official IBKR Client Portal Gateway on loopback HTTPS
- New dependencies: none planned initially; prefer built-in Node HTTPS/fetch facilities and existing Zod

## Architecture

### Provider registry and routing

Introduce a registry of provider-specific `MarketDataService` instances rather than replacing the existing cache service with a monolithic fallback adapter. A routing service selects an ordered route per capability and chart range. Each provider keeps its own cache key and actual provenance.

This avoids overwriting an IBKR cache record with Yahoo fallback data and keeps current retry, backoff, singleflight, and stale handling provider-specific.

### External provider bindings

Add an additive `asset_provider_bindings` table. It stores provider identity separately from canonical asset and legacy asset columns. Existing asset provider data seeds one binding during migration. IBKR bindings store `conid` as the external ID.

Legacy columns remain during this milestone to avoid a backup-contract and broad repository rewrite. Services read the existing primary identity until the routing path explicitly requests another provider binding.

### IBKR gateway client

Create `src/infrastructure/market-data/ibkr/ibkr-gateway-client.ts` with typed read-only methods only. There is no public generic request method. The client validates a fixed loopback HTTPS origin, scopes TLS behavior to this client, disables cross-origin redirects, applies bounded timeouts, and classifies safe failures.

Initial methods:

- authentication status;
- session keepalive;
- contract search/details needed for binding;
- market-data snapshot preflight and read;
- historical bars.

No account, portfolio, order, or mutation paths are included.

### Diagnostics

Add an application service and GET-only local API route that expose redacted operational status. Settings can consume this later in the same feature. Public status contains state, safe message, last checked time, and whether Yahoo fallback is active. It excludes credentials, cookies, session IDs, raw account IDs, response bodies, request headers, and paths.

### Normalization

Create an IBKR normalizer that converts formatted provider fields to existing decimal-string DTOs. Missing, malformed, non-finite, unavailable, halted, delayed, or frozen values remain explicit. The normalizer retains the provider observation timestamp where IBKR supplies one.

## Data model

See [data-model.md](data-model.md). Migration is additive and repeatable. Recovery guidance is to restore the pre-migration safety copy or use the existing versioned application backup; no destructive rollback SQL is required for local production data.

## Delivery increments

### Increment 1 — governance, configuration, and diagnostics foundation

- amend constitution and `AGENTS.md` scope;
- add `hybrid` and `ibkr` configuration with Yahoo default unchanged;
- validate loopback gateway settings and redact diagnostics;
- add typed gateway status client/service;
- add deterministic configuration and endpoint-allowlist tests.

### Increment 2 — provider bindings and routing foundation

- add provider type `IBKR`;
- add additive provider-binding migration and repository;
- seed legacy bindings;
- introduce provider registry and capability policy;
- prove Yahoo-only behavior remains unchanged.

### Increment 3 — IBKR quote and FX adapter

- contract resolution and `conid` binding;
- snapshot preflight/read;
- quote and FX normalization;
- explicit hybrid fallback metadata;
- deterministic US, SGX, and USD/SGD fixtures.

### Increment 4 — IBKR chart adapter and desktop diagnostics

- historical bars through one year;
- request pacing and point bounds;
- settings diagnostics and provenance UI;
- one applicable desktop Playwright journey.

### Increment 5 — verification and reconciliation

- optional skipped-by-default paper-account smoke command;
- full non-duplicative gates;
- security and dependency review;
- reconcile docs, tasks, checklist, and requirement evidence.

## Testing strategy

During implementation, run the smallest affected test project first. Required durable evidence includes:

- configuration validation and secret redaction unit tests;
- loopback/TLS/redirect/endpoint allowlist security tests;
- IBKR response normalizer tests;
- provider routing and fallback integration tests;
- additive migration and provider-binding repository tests;
- API contract tests for diagnostics/provenance;
- one retained Chromium desktop flow for connection status and source labels.

Final verification runs each distinct gate once:

```powershell
npm run db:check
npm run verify
npm run test:runtime
npm run test:e2e
npm audit --audit-level=high
```

The optional live provider smoke is separate and does not block deterministic completion.

## Risks and mitigations

- **Self-signed local TLS:** use a dedicated scoped client; never set process-wide TLS bypass.
- **Gateway session instability:** model login/reset/competing session as normal states and retain Yahoo fallback.
- **Pacing limits:** use cache, singleflight, bounded concurrency, and endpoint-specific backoff.
- **Ambiguous contract identity:** require unique supported match and explicit user confirmation path; never guess.
- **Provider cache contamination:** keep cache execution provider-specific and represent fallback above it.
- **Schema compatibility:** additive binding table, legacy columns retained, migration tests from pre-feature databases.
- **Scope creep into brokerage operations:** static endpoint allowlist and tests reject every trading/account operation.

## Out-of-scope follow-ups

Read-only account comparison, Flex statement import, historical transaction reconciliation, TWS/IB Gateway support, streaming, long-range IBKR chart chunking, hosted access, and all trading operations remain separate future features.
