# Feature Specification: IBKR and Yahoo Hybrid Market Data

**Feature Branch**: `006-ibkr-yahoo-hybrid`

**Created**: 2026-07-18

**Status**: In implementation — authenticated market-data validation authorized

**Input**: User description: "Use the best balance of Interactive Brokers and Yahoo Finance, implement it remotely in the GitHub repository, and keep the app local-first and testable while I am using ChatGPT from my mobile phone."

## Clarifications

### Session 2026-07-19

- Q: Should IBKR synchronize brokerage holdings or only improve market data for the existing local
  watchlist? → A: Use IBKR only to enrich market data for RazTrader's existing local watchlist;
  never synchronize the brokerage portfolio.
- “Watchlist sync” means refreshing market data for assets already selected in RazTrader's local
  watchlist. RazTrader MUST NOT import an IBKR watchlist, create or remove local watchlist
  membership from broker data, or treat brokerage holdings as watchlist membership.
- The user's explicit purpose for IBKR is more accurate market information where Yahoo is
  unavailable, delayed, or incomplete. IBKR MUST NOT supply portfolio membership, position
  quantities, cost basis, balances, transactions, executions, orders, or ledger events.
- The exact server-only `GET /iserver/accounts` call is approved solely as the vendor-required
  market-data preflight. Its bounded response MUST be consumed and discarded at the transport edge
  without parsing, inspecting, retaining, logging, returning, caching, backing up, or exporting
  account identifiers or account properties.
- The exact server-only `POST /tickle` call is approved solely to keep an actively used
  market-data session alive. Its bounded response MUST likewise be discarded without parsing or
  retaining its session, user, hardware, or server identifiers.
- The exact server-only `POST /iserver/auth/status` diagnostic call MAY transiently parse only
  allowlisted authentication, connection, and competing-session booleans from its bounded body.
  Unknown fields and arbitrary upstream text MUST be discarded, and every public status message
  MUST be locally authored.
- Generic normalized quotes for a canonical asset MAY be reused anywhere that same local asset is
  displayed. This is market-data reuse, not brokerage portfolio synchronization; the local ledger
  remains the only source of portfolio membership, quantities, and accounting.

### Local verification 2026-07-19

- Official Client Portal behavior requires `/iserver/accounts` before market-data snapshots and
  recommends `/tickle` for session keepalive. Both responses contain identifiers that RazTrader
  does not need.
- The product-owner decision above resolves the former QR-002 conflict by allowing only these two
  exact calls with discard-only response handling. It does not authorize any account-data use.
- Authenticated US/SGX/FX validation and User Story 2 may proceed through the normalized
  market-data boundary without reading brokerage portfolio data.

### Session 2026-07-18

- The first implementation milestone covers optional read-only IBKR Client Portal Gateway connectivity, diagnostics, contract identity, quotes, FX, and charts through one year.
- Yahoo remains the source for friendly search, fundamentals, dividend history, earnings, analyst targets, news, and initially five-year/maximum charts.
- `hybrid` mode automatically falls back to Yahoo when IBKR is unreachable, logged out, unsupported, or not entitled. The actual provider and fallback reason remain visible.
- `ibkr` mode is a strict diagnostic mode: it does not silently use Yahoo for IBKR-owned capabilities, while Yahoo-only research capabilities remain explicitly unavailable unless the feature later defines a separate research policy.
- The first milestone does not import account positions or historical broker activity and never calls an order, order-preview, cancellation, or trading endpoint.
- Client Portal Gateway is selected over TWS/IB Gateway for the first adapter so the existing Next.js server can use the official local HTTP API without an additional Python or Java bridge owned by RazTrader.
- Five-year and maximum chart requests stay on Yahoo initially because IBKR historical responses are bounded and would require reviewed chunking.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Keep RazTrader Useful Without IBKR (Priority: P1)

As the local operator, I can enable hybrid mode while RazTrader continues to start and provide Yahoo-backed research when the IBKR gateway is missing, logged out, resetting, or unavailable.

**Why this priority**: Optional broker connectivity must not break the defining local-first workflow or make a third-party login a startup requirement.

**Independent Test**: Start the application in hybrid mode with no gateway listener, load an existing watchlist and asset detail, and verify that local data remains available and eligible market sections use honestly labelled Yahoo or stale cache data.

**Acceptance Scenarios**:

1. **Given** hybrid mode and no gateway process, **When** the application starts, **Then** startup succeeds and the connection state is `GATEWAY_UNREACHABLE` rather than an application failure.
2. **Given** an eligible quote or FX request and an unavailable gateway, **When** Yahoo succeeds, **Then** the returned value is labelled Yahoo and the response records that IBKR fallback occurred.
3. **Given** an unavailable gateway and a prior normalized value, **When** both providers fail, **Then** the prior value may remain stale with its original source and no missing value becomes zero.

---

### User Story 2 - Prefer IBKR for Broker-Grade Market Data (Priority: P1)

As an IBKR Singapore customer, I can use an authenticated local Client Portal Gateway so supported
current quotes, FX, and charts through one year for my local RazTrader watchlist prefer IBKR data.

**Why this priority**: This is the requested enhancement and provides data aligned with the user's broker and entitlements while preserving Yahoo research coverage.

**Independent Test**: Run the deterministic IBKR adapter suite against recorded gateway fixtures
for AAPL, an SGX ETF, and USD/SGD, then perform an optional bounded local smoke against the
operator's already authenticated Gateway.

**Acceptance Scenarios**:

1. **Given** an authenticated gateway and a uniquely resolved US or SGX contract, **When** a quote is refreshed, **Then** RazTrader normalizes the IBKR snapshot with its actual availability, observation time, and source label.
2. **Given** an authenticated gateway and a supported chart range of one year or less, **When** history is requested, **Then** RazTrader normalizes at most the reviewed bar set and keeps malformed or incomplete bars unavailable.
3. **Given** USD/SGD or another supported FX pair, **When** an IBKR cash contract is uniquely resolved, **Then** RazTrader uses the sourced direct rate or leaves conversion incomplete.
4. **Given** a missing entitlement or incomplete Market Data API Acknowledgement, **When** IBKR reports the condition, **Then** hybrid mode may use Yahoo and the UI exposes a safe entitlement-specific state.
5. **Given** an authenticated gateway containing brokerage accounts and positions, **When** the
   watchlist is refreshed, **Then** no broker holding, quantity, balance, account identifier, or
   broker watchlist item is read into RazTrader.

---

### User Story 3 - Understand and Restore the IBKR Session (Priority: P2)

As the local operator, I can see whether Client Portal Gateway is disabled, unreachable, awaiting login, authenticated, competing with another session, rate limited, or in maintenance so I know the next action without exposing credentials.

**Why this priority**: Client Portal Gateway authentication is local, session-bound, and periodically reset; opaque failures would make the feature difficult to operate safely.

**Independent Test**: Exercise the diagnostics service with deterministic responses for every public connection state and confirm that the API and desktop settings surface contain no username, account number, session token, cookie, local path, or raw upstream body.

**Acceptance Scenarios**:

1. **Given** a reachable gateway with `authenticated: false`, **When** status is requested, **Then** the app reports `LOGIN_REQUIRED` and provides only the fixed local login URL.
2. **Given** an authenticated gateway, **When** normal application requests keep the session active, **Then** keepalive is bounded to the documented cadence and never runs from the browser directly.
3. **Given** a competing session or daily reset, **When** status changes, **Then** the app reports the specific safe state and does not retry aggressively.

---

### User Story 4 - Preserve Provider Identity and Existing Assets (Priority: P2)

As the local operator, I can keep existing Yahoo-backed assets while RazTrader records an independently validated IBKR contract binding for the same canonical asset.

**Why this priority**: Yahoo symbols and IBKR conids are different external identities. Replacing one with the other would corrupt provenance, cache identity, and future reconciliation.

**Independent Test**: Migrate a fixture database containing existing Yahoo assets, add an IBKR binding, restart, and prove that both provider identities remain unique and the legacy asset remains readable.

**Acceptance Scenarios**:

1. **Given** an existing Yahoo asset, **When** one unique IBKR search candidate is confirmed by
   exact contract details, **Then** RazTrader automatically stores a separate provider binding
   without rewriting the asset's historical Yahoo identity.
2. **Given** multiple possible IBKR contracts, **When** no unique supported match exists, **Then** the binding remains unresolved and RazTrader uses Yahoo rather than guessing.
3. **Given** a migrated database, **When** the application restarts, **Then** existing assets, ledger events, backups, and cached Yahoo values remain compatible.

### Edge Cases

- The gateway certificate is self-signed, expired, changed, or supplied by a non-loopback host.
- A gateway redirect attempts to leave the configured loopback origin.
- The first snapshot request is only a preflight and contains no requested fields yet.
- The required account preflight or keepalive response contains identifiers or unexpected fields;
  the transport discards the bounded body without parsing it.
- IBKR returns formatted numbers, price prefixes, missing fields, halted state, delayed/frozen availability, or an incomplete API acknowledgement marker.
- A symbol maps to multiple exchanges or currencies and cannot be selected safely automatically;
  no binding is created and hybrid mode may use Yahoo.
- An SGX or forex symbol uses a Yahoo-specific suffix that is not an IBKR ticker.
- Historical data exceeds 1,000 points, returns duplicated timestamps, or uses an unsupported interval/range combination.
- IBKR returns HTTP 429 and the client enters the documented penalty period.
- The username has a competing Client Portal, TWS, or API brokerage session.
- Hybrid mode falls back after an IBKR failure while the prior cache entry was sourced from a different provider.
- The app runs in unauthenticated LAN mode; IBKR reads remain disabled unless a separate explicit opt-in is introduced.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The application MUST support `yahoo`, `hybrid`, `ibkr`, `offline`, and guarded `fixture` market-data modes, with Yahoo remaining the default.
- **FR-002**: Hybrid mode MUST prefer IBKR for current quotes, supported FX, and chart ranges through one year, and MAY fall back to Yahoo only according to an explicit capability policy.
- **FR-003**: Yahoo MUST remain the initial provider for friendly asset search, fundamentals, market-wide dividend history, earnings, analyst targets, news, and five-year/maximum charts.
- **FR-004**: The application MUST expose a server-only IBKR gateway client with fixed allowlisted
  market-data, diagnostics, session-preflight, and keepalive operations and MUST NOT expose a
  generic arbitrary-path request method.
- **FR-005**: The gateway client MUST report a bounded public connection state covering disabled, unreachable, login required, authenticated, competing session, rate limited, maintenance/reset, and degraded/fallback conditions.
- **FR-006**: The application MUST support a fixed loopback Client Portal Gateway base URL and scoped TLS handling without changing process-wide certificate verification.
- **FR-007**: The application MUST call the exact required `GET /iserver/accounts` market-data
  preflight and bounded `POST /tickle` keepalive within documented pacing limits, discard both
  response bodies without parsing, and then perform snapshot preflight/read and historical
  requests through typed market-data methods.
- **FR-008**: The application MUST normalize IBKR responses into existing provider-neutral decimal-string types and preserve actual provider, source time, session, availability, retrieval time, freshness, and safe failure metadata.
- **FR-009**: The application MUST retain separate Yahoo and IBKR external bindings for one canonical asset and store the IBKR conid as provider-specific identity.
- **FR-010**: Contract resolution MUST require one unique supported search candidate and MUST
  verify that candidate with the fixed `GET /iserver/contract/{conid}/info` operation before
  persistence. The returned contract ID, ticker, asset class, currency, and bounded listing
  exchange MUST match the canonical asset context; the application MUST NOT silently choose or
  persist an ambiguous or mismatched contract.
- **FR-011**: Existing Yahoo assets and cached values MUST remain readable after migration, and the migration MUST be additive and repeatable.
- **FR-012**: The UI MUST show the actual source and a safe reason whenever Yahoo was used after an IBKR attempt.
- **FR-013**: Normal tests MUST use deterministic recorded IBKR fixtures and MUST NOT require a live brokerage account or gateway.
- **FR-014**: The repository MUST include an optional explicit live smoke command for an already
  authenticated local Gateway; it MUST be excluded from normal verification and MUST read only the
  bounded market-data operations in this feature.
- **FR-015**: The application MUST NOT read positions, balances, trades, orders, or Flex activity in this feature milestone.
- **FR-016**: The local RazTrader watchlist MUST remain authoritative for membership. IBKR
  market-data refreshes MUST NOT import an IBKR watchlist or create, remove, or reorder local
  watchlist entries.

### Quality, Security & Resilience Requirements

- **QR-001**: RazTrader MUST start and retain local portfolio, ledger, backup, import, preferences, and Yahoo workflows when IBKR configuration is absent or the gateway is unavailable.
- **QR-002**: RazTrader MUST never request or receive the user's IBKR username, password,
  two-factor code, or browser cookies. The server transport MAY transiently receive bounded
  identifier-bearing bodies only from the exact authentication-status, vendor-required account
  preflight, and keepalive operations in FR-004 and FR-007. Preflight and keepalive bodies MUST be
  discarded without parsing. Authentication status MAY project only allowlisted booleans and MUST
  discard unknown fields and arbitrary upstream text. None of these operations may persist,
  retain, log, return, cache, back up, export, or otherwise use session identifiers, raw account
  identifiers, account properties, user IDs, hardware IDs, server IDs, or raw messages.
- **QR-003**: The IBKR client MUST reject non-loopback origins, non-HTTPS gateway URLs, redirects outside the exact configured origin, and every trading-related endpoint.
- **QR-004**: `NODE_TLS_REJECT_UNAUTHORIZED=0` or any equivalent process-wide TLS weakening MUST NOT be introduced.
- **QR-005**: Provider fallback MUST be explicit and deterministic; a response MUST NOT be relabelled as IBKR when Yahoo supplied it or as fresh when only stale data is available.
- **QR-006**: The provider routing, binding migration, IBKR normalization, endpoint allowlist, secret redaction, and fallback behavior MUST have deterministic automated evidence at the smallest applicable layer.
- **QR-007**: The complete feature MUST pass the non-duplicative full verification gates on Node.js `24.18.0`, including the production build and one retained desktop browser journey for diagnostics/provenance.
- **QR-008**: No recurring paid service is required. Live exchange data may depend on subscriptions chosen and paid directly by the user, but Yahoo/offline/local workflows remain available without them.

### Out of Scope _(mandatory)_

- Order placement, order preview, order cancellation, automated trading, recommendations, or financial advice.
- Importing or reconciling IBKR positions, balances, executions, transactions, commissions, dividends received, interest, deposits, withdrawals, or corporate actions.
- Importing an IBKR watchlist or deriving local watchlist membership from broker holdings.
- Flex Web Service tokens and historical statement synchronization.
- OAuth registration, hosted gateway access, public deployment, multi-user authentication, or exposing the gateway over a LAN or the internet.
- TWS/IB Gateway socket integration or an additional Python/Java bridge owned by RazTrader.
- WebSocket market-data streaming in the first milestone.
- Long-range IBKR chart chunking beyond one year.
- Replacing Yahoo research capabilities that IBKR no longer supplies reliably.

### Requirement Traceability _(mandatory)_

| Requirement                  | User Story / Scenario          | Success Criterion | Planned Evidence                                                                       |
| ---------------------------- | ------------------------------ | ----------------- | -------------------------------------------------------------------------------------- |
| FR-001–FR-003, QR-001        | US1 / all                      | SC-001, SC-002    | Configuration unit tests and hybrid provider integration tests                         |
| FR-004–FR-007, QR-002–QR-004 | US3 / all                      | SC-003, SC-004    | Gateway client contract, discard-only transport, and endpoint allowlist security tests |
| FR-008, FR-010, FR-013       | US2 / Scenarios 1-4            | SC-005, SC-006    | Recorded response normalizer and provider tests                                        |
| FR-009, FR-011               | US4 / all                      | SC-007            | Additive migration and repository compatibility tests                                  |
| FR-012, QR-005               | US1 / Scenario 2; US3          | SC-002, SC-008    | DTO/API tests and one desktop Playwright journey                                       |
| FR-014                       | US2 / independent test         | SC-009, SC-013    | Explicit skipped-by-default live smoke script                                          |
| FR-015–FR-016                | US2 / Scenario 5; out of scope | SC-010, SC-012    | Static endpoint allowlist, watchlist-membership regression, and source scan            |
| QR-006–QR-008                | all                            | SC-011            | Full non-duplicative verification and dependency/security review                       |

### Key Entities

- **Canonical Asset**: Existing user-facing asset identity used by watchlist and ledger workflows.
- **Provider Binding**: A provider-specific identity for a canonical asset, including provider, symbol, external ID/conid, exchange, currency, validation status, and timestamps.
- **Provider Route**: Ordered capability decision identifying the primary provider, optional fallback, and reason.
- **IBKR Connection Status**: Redacted operational state derived from gateway reachability and brokerage-session status.
- **IBKR Contract Candidate**: Bounded normalized contract-search result used only for deterministic binding resolution.
- **Fallback Metadata**: Safe record of attempted provider, selected provider, and reason for fallback.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Hybrid mode starts successfully with no gateway process in 100% of deterministic startup tests.
- **SC-002**: Every fallback response identifies Yahoo as the actual provider and includes one stable safe fallback reason; no test observes provider mislabelling.
- **SC-003**: 100% of exported gateway operations map to an approved read-only endpoint; known order/trading prefixes are rejected by automated tests.
- **SC-004**: Public diagnostics contain zero credentials, cookies, session IDs, raw account IDs, local filesystem paths, or raw upstream response bodies across all fixture states.
- **SC-005**: Recorded AAPL, SGX ETF, and USD/SGD fixtures normalize deterministically with decimal strings and the expected live/delayed/frozen/unavailable classification.
- **SC-006**: Historical requests never exceed five concurrent calls or 1,000 returned points per response in tested scheduling paths.
- **SC-007**: An existing pre-feature database migrates additively, retains all existing asset rows, and can store one unique Yahoo and one unique IBKR binding for the same asset.
- **SC-008**: The retained desktop acceptance flow visibly distinguishes IBKR, Yahoo fallback, stale, and unavailable states at 1280x720 or larger.
- **SC-009**: The live smoke is opt-in and skipped during normal `verify`, unit, integration, contract, runtime, and browser gates.
- **SC-010**: Static review finds no order, reply-to-order, cancellation, or account-mutation endpoint in application source.
- **SC-011**: The final feature passes formatting, linting, strict type checking, deterministic tests, database checks, production build, runtime test, one applicable browser flow, and a high-severity dependency audit once each.
- **SC-012**: A market-data refresh changes zero local watchlist memberships, portfolio
  quantities, ledger events, or accounting records, and production source contains no IBKR
  position, balance, trade, order, portfolio, ledger, or account-detail operation.
- **SC-013**: The optional authenticated observation returns normalized IBKR market data for each
  entitled bounded instrument and reports a safe explicit entitlement or availability state for
  any non-entitled instrument, while emitting zero raw Gateway bodies or identifiers.

## Assumptions

- The user has or can switch to an opened, funded IBKR Pro account and will complete the Market Data API Acknowledgement.
- Live US and SGX data depends on the user's API-capable market-data subscriptions; delayed or unavailable outcomes are valid and visible.
- Client Portal Gateway runs on the same computer as RazTrader and uses its default loopback HTTPS endpoint unless explicitly configured to another loopback port.
- The user accepts an interactive IBKR login with two-factor authentication and periodic reauthentication.
- Live validation uses the already authenticated local Gateway and a bounded set of instruments;
  it performs market-data reads only and remains an operator observation rather than a
  deterministic release gate.
- Existing Yahoo symbols remain the canonical search/display source for this milestone; a provider binding stores IBKR identity separately.
