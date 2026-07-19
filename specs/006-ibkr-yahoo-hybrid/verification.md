# Verification: IBKR and Yahoo Hybrid Market Data

**Date:** 2026-07-19
**Branch:** `006-ibkr-yahoo-hybrid`
**Upstream base:** `3c32028afb6460f4d52e1e4e19be5924b92c2533`
**Result:** Local startup, deterministic behavior, Yahoo fallback, and desktop diagnostics verified;
authenticated IBKR market data remains blocked by the QR-002/vendor-bootstrap conflict.

## Environment

- Windows `10.0.26200.0`
- Node.js `24.18.0`
- npm `11.16.0`
- Local runtime bound only to `127.0.0.1`
- Existing `.env.local` preserved; verification used isolated ignored databases

The local checkout was fetched from GitHub and switched to the upstream
`006-ibkr-yahoo-hybrid` branch before remediation. No dependency or lockfile change was required.

## Final deterministic and browser gates

| Gate                                  | Result                       | Evidence                                                                                                                                                                                                                                        |
| ------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run db:check`                    | PASS                         | Drizzle schema/migration consistency accepted.                                                                                                                                                                                                  |
| Isolated `npm run db:migrate`         | PASS                         | Feature database created under an ignored temporary data directory.                                                                                                                                                                             |
| `npm run verify`                      | PASS                         | Prettier, ESLint, strict TypeScript, 65 Vitest files passed with 2 intentional skips; 311 tests passed with 2 intentional skips; Next.js production build completed with 16 static pages. The post-review state is covered by the rows below.   |
| Post-review `npm test`                | PASS                         | 65 test files and 316 tests passed with the same 2 intentional skips after the provider-routing, privacy-reason, and per-symbol cache fixes.                                                                                                    |
| Final focused regressions             | PASS                         | 38/38 routed-provider, SQLite quote-reader, IBKR-provider, and provenance UI tests passed, including persisted nonretryable privacy state and mixed fresh-IBKR/stale-Yahoo metadata.                                                            |
| Post-review TypeScript/lint/format    | PASS                         | Strict TypeScript and scoped ESLint passed; final repository-wide Prettier and diff checks passed.                                                                                                                                              |
| `npm run test:runtime`                | PASS                         | 2/2 development-runtime Chromium tests passed in 3.2 s; no CSP, request-intent, server, or cleanup failure.                                                                                                                                     |
| Final `npm run test:e2e`              | PASS                         | The isolated-environment production build completed and 14/14 desktop Chromium journeys passed in 15.6 s, including IBKR diagnostics, fallback/provenance, stale/unavailable state, watchlist, portfolio, import, backup/restore, and security. |
| `npm audit --audit-level=high`        | PASS at configured threshold | No high/critical advisory. Six moderate transitive advisories remain in the existing esbuild/drizzle-kit and PostCSS/Next chains; the offered forced remediations are breaking downgrades, so dependencies were not changed in this feature.    |
| Optional `npm run test:provider:live` | PASS observation, not a gate | Current upstream AAPL search and one normalized Yahoo quote passed in 2.41 s; the IBKR live project remained skipped. This proves only that Yahoo responded at that moment.                                                                     |

An initial final-suite run exposed a stale security assertion that still required `/tickle` and
`/iserver/accounts`. The test was corrected to prohibit those paths, the focused security test
passed 2/2, and the complete final gate then passed.

## Local hybrid-mode smoke

An isolated migrated database was started with:

```text
RAZ_MARKET_DATA_MODE=hybrid
http://127.0.0.1:3317
```

Observed on this machine:

- `/` redirected to the Watchlist and returned a successful page response;
- `/api/v1/health` returned `READY`, database `READY`, schema version `1`, and `localOnly: true`;
- `/api/v1/watchlist` returned an empty valid fresh-workspace result;
- `/api/v1/ibkr/status` returned `GATEWAY_UNREACHABLE`, `authenticated: false`, and
  `fallbackActive: true`;
- server stderr remained empty; and
- the exact agent-started Next.js process tree was stopped, port `3317` was released, and the
  isolated database/log directory was removed.

The in-app interactive browser backend was unavailable in this session. No substitute browser
session was claimed. Visual and browser-console evidence comes from the retained production
Chromium suite above, which completed without console, page, or failed-request errors in the IBKR
diagnostics journey.

## Windows runtime-runner remediation

The upstream Playwright `webServer` lifecycle passed its test assertions but could hang while
shutting down Next.js on Windows. The repository wrapper now:

- owns the exact Next.js server process tree;
- lets Playwright reuse that known server;
- captures bounded runtime logs;
- terminates only that tracked tree;
- waits for the child `close` event so inherited stdio is drained before deleting SQLite files; and
- uses bounded cleanup retries rather than waiting for minutes on a persistent sharing lock.

The final development and production browser runs both exited successfully with no new E2E
directory, repository process, browser worker, or listener left behind.

## Authenticated IBKR blocker

No Client Portal Gateway or Java process was listening locally on port `5000`, so no personal
paper-account authentication was attempted. More importantly, live market-data success is
deliberately unavailable in the current production contract:

1. IBKR documents `/iserver/accounts` as a prerequisite for market-data snapshots, and its response
   contains account identifiers.
2. Feature requirement QR-002 prohibits RazTrader from requesting or receiving a raw account or
   session identifier.
3. Production source therefore contains neither `/iserver/accounts` nor `/tickle`; snapshot and
   history bootstrap raises a safe privacy-boundary failure.
4. `hybrid` records the IBKR attempt and may return honestly labelled Yahoo data. Strict `ibkr`
   reports the capability as unavailable.

Primary vendor references:

- [IBKR Web API documentation](https://ibkrcampus.com/campus/ibkr-api-page/webapi-doc/)
- [IBKR Client Portal API v1 reference](https://ibkrcampus.com/campus/ibkr-api-page/cpapi-v1/)
- [IBKR Web API changelog](https://ibkrcampus.com/campus/ibkr-api-page/web-api-changelog/)

The product owner must choose one of two paths before authenticated validation:

1. amend QR-002 to permit the minimum transient in-memory bootstrap identifiers while still
   prohibiting persistence, logging, return, export, and AI/backup inclusion; or
2. select a different approved IBKR/vendor integration contract that does not return the
   prohibited identifiers.

Until then, User Story 2 and the optional live paper-account success criterion remain incomplete and
must not be described as passing.

## Security and data review

- No order, order-preview, reply, cancellation, position, balance, trade, Flex, or account-mutation
  endpoint is present in the production IBKR allowlist.
- IBKR and Yahoo use separate provider-scoped cache execution; deserialized payloads must match the
  executing provider before fresh or stale replay.
- Batched quote DTOs retain a complete cache envelope per provider symbol, so a stale Yahoo
  fallback cannot inherit another symbol's fresh IBKR timestamps or state.
- The privacy bootstrap hold is a distinct nonretryable provider state and is labelled
  `IBKR_PRIVACY_REVIEW_REQUIRED`; it is not presented as gateway maintenance.
- One shared IBKR governor enforces request-start pacing; historical calls are bounded to five
  active requests and 1,000 returned points.
- LAN scripts disable IBKR access automatically.
- The branch CI source transform is idempotent for provider issue codes and preserves
  `PRIVACY_BLOCKED` rather than recreating the previous duplicate client union.
- No `.env` value, credentials, database, backup, export, raw provider response, report, or real
  portfolio data is included in the tracked diff.

The current API-contract authority still needs a feature-level decision: `docs/architecture.md`
points to the completed feature-001 OpenAPI artifact, which intentionally does not describe IBKR
provider identity, fallback metadata, or privacy-state codes. That historical artifact was not
rewritten; current-contract and explicit binding-confirmation work remains open under T024/T025.
