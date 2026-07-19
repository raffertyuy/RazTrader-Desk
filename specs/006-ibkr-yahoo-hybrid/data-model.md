# Data Model: IBKR and Yahoo Hybrid Market Data

**Feature:** `006-ibkr-yahoo-hybrid`

## Existing entities retained

### `assets`

The existing canonical asset remains the user-facing identity referenced by watchlist, ledger, planning, imports, backups, and portfolio workflows. Existing `provider`, `provider_symbol`, and `provider_id` columns remain during this milestone for compatibility. Their database constraint remains limited to the existing Yahoo and guarded fixture identities; IBKR identity belongs only in `asset_provider_bindings`.

### Market-data cache

Normalized cache entries remain provider-specific. A Yahoo fallback is stored under a Yahoo key and never written into an IBKR cache record.

## New entity: `asset_provider_bindings`

One canonical asset may have multiple provider identities.

| Field                  | Meaning                                                     |
| ---------------------- | ----------------------------------------------------------- |
| `id`                   | Portable UUID primary key                                   |
| `asset_id`             | Foreign key to canonical `assets.id`                        |
| `provider`             | `YAHOO`, `IBKR`, or guarded `FIXTURE`                       |
| `provider_symbol`      | Validated provider-specific symbol                          |
| `provider_external_id` | Provider-specific stable ID; IBKR uses decimal `conid` text |
| `exchange_code`        | Provider exchange/venue code when available                 |
| `currency`             | Three-letter uppercase currency                             |
| `status`               | `RESOLVED`, `AMBIGUOUS`, `FAILED`, or `DISABLED`            |
| `identity_confidence`  | `CONFIRMED` or `PARTIAL`                                    |
| `last_validated_at_ms` | Last successful identity validation time                    |
| `last_failure_code`    | Safe bounded failure code, nullable                         |
| `created_at_ms`        | Creation instant                                            |
| `updated_at_ms`        | Last modification instant                                   |

## Constraints

- Unique `(asset_id, provider)` prevents two active bindings for one provider and asset in milestone one.
- Unique `(provider, provider_external_id)` when external ID is present prevents one IBKR contract from being bound to multiple canonical assets.
- Unique `(provider, provider_symbol, exchange_code, currency)` provides a bounded identity fallback where no stable external ID is available.
- `provider_external_id` for IBKR contains decimal digits only and is bounded.
- Provider symbols remain uppercase and bounded; Yahoo-specific suffixes are not reused as IBKR symbols without validation.
- Currency remains exactly three uppercase letters.
- Timestamps are non-negative and ordered.
- Deleting a canonical asset cascades to its provider bindings; bindings never own ledger or portfolio state.

## Migration

1. Create the table and indexes additively.
2. Insert one binding for every existing asset using its current provider fields.
3. Use deterministic UUID generation inside the migration or a stable derived identifier reviewed for repeatability.
4. Preserve every existing asset row and cache record.
5. Re-running migration through the normal migration system must not duplicate bindings.
6. Do not rebuild the canonical `assets` parent table; populated ledger, watchlist, planning, and cache foreign keys remain valid throughout the additive migration.

## Backup compatibility

The first implementation does not add provider bindings to the portable backup contract. Existing asset provider fields remain sufficient to restore current behavior. IBKR bindings can be re-resolved after restore. Adding bindings to a future backup version requires a separately reviewed versioned contract change.

## New value objects

### `IbkrGatewayConfig`

- `enabled`
- fixed loopback HTTPS origin
- TLS mode
- optional non-secret display diagnostics

No credentials, cookies, session IDs, or account identifiers are part of this object.

### `IbkrSessionOperationResult`

- success or safe typed failure only
- operation kind limited to market-data preflight or keepalive
- no raw body, account ID, account property, session ID, user ID, hardware ID, or server metadata

This is transient transport state and is never persisted. The identifier-bearing upstream bytes
are bounded and discarded before this result is produced.

### `IbkrConnectionStatus`

- state enum
- checked-at instant
- safe message
- authenticated boolean where safe
- fallback-active boolean
- retry-after seconds where supplied

### `ProviderRoute`

- capability
- primary provider
- optional fallback provider
- route reason
- chart range constraint where applicable

### `FallbackMetadata`

- attempted provider
- selected provider
- stable safe reason code
- occurred-at instant

## State transitions

### Provider binding

`AMBIGUOUS -> RESOLVED` only after a later refresh finds one automatically verifiable exact
candidate.
`FAILED -> RESOLVED` after successful revalidation.
Any state may move to `DISABLED` by an explicit local setting.  
No automatic transition may select among multiple supported contracts.

Bindings may be created only for an existing canonical asset after one unique supported IBKR
contract match is independently verified by exact contract details. This exact match is
automatically persisted; this milestone exposes no ambiguous-candidate selection UI. Broker
holdings and broker watchlists never create canonical assets or bindings.

### Gateway connection

`DISABLED`, `GATEWAY_UNREACHABLE`, `LOGIN_REQUIRED`, `AUTHENTICATED`, `COMPETING_SESSION`, `RATE_LIMITED`, and `MAINTENANCE` are observational states. They do not mutate portfolio or ledger data.
