# Research: Reliable Desktop Workflows and Table UX

## Decision 1: Confirm partial search candidates with the existing cache and quote boundary

**Decision**: Include the bounded original search query in the resolve request as lookup context, then resolve with the same normalized SEARCH identity used by the UI (`query`, market hint, and reviewed limit), allowing `MarketDataService` to reuse its 24-hour server cache. The server still chooses the exact trusted candidate and never treats the query or other client fields as canonical metadata. If that candidate has no canonical currency, issue one bounded QUOTE request for its provider symbol before persistence. Persist only after currency is confirmed.

**Rationale**: Yahoo search legitimately omits currency/timezone for many US results, while normalized quotes require and provide currency. This keeps provider identity server-owned, avoids the current repeated live search, and fixes the observed QBTS failure without guessing USD.

**Alternatives considered**:

- Trust all candidate fields returned by the client: rejected because it weakens the provider trust boundary.
- Disable every partial US result: rejected because partial results are normal and quote can safely complete currency.
- Introduce a signed candidate token: sound but unnecessary while the bounded original query can address the existing server search cache and the server still performs exact candidate selection; a token adds lifecycle and contract surface.

## Decision 2: Complete pending asset enrichment in place

**Decision**: Existing assets return immediately only when canonical metadata is already resolved. A pending/name-null asset follows the trusted search/quote confirmation path, then uses the existing canonical upsert to retain its ID and update name/exchange/type/provenance. Operator-triggered Watchlist refresh attempts enrichment only for requested visible pending assets before refreshing quotes. Transient provider failure leaves the asset pending and usable.

**Rationale**: Import intentionally creates pending assets offline, but no transition currently exists. The repository already blocks unsafe native-currency changes when ledger history exists, which preserves financial integrity.

**Alternatives considered**:

- Enrich during the import transaction: rejected because provider I/O must not hold or determine the atomic financial import.
- Mutate assets during GET/search: rejected because reads should not silently write canonical data.
- Fabricate names or infer all US currencies: rejected by honest-data and provider-provenance requirements.

## Decision 3: Version Watchlist mutations from memberships only

**Decision**: Generate GET and mutation-response ETags from the ordered membership projection (stable membership identity, asset ID, order, and creation identity), and validate `If-Match` against the same projection. Exclude quotes, cache age, freshness, asset names, and other metadata.

**Rationale**: `ageSeconds` changes every second and currently makes an unchanged Watchlist fail reorder/remove. Only concurrent membership/order changes conflict with those operations.

**Alternatives considered**:

- Keep whole-snapshot ETags and retry 412 automatically: rejected because it masks a false concurrency model and can still race.
- Remove optimistic concurrency: rejected because genuine conflicting membership changes must remain protected.

## Decision 4: Persist bounded table widths in localStorage

**Decision**: Each customizable table has a stable ID and reviewed numeric defaults/minimums/maximums. A versioned namespaced localStorage value contains only known column IDs and integer CSS-pixel widths. Validate and clamp on read, ignore malformed/unknown data, persist on resize completion, and remove the override on reset. Storage failure falls back to defaults.

**Rationale**: Width is browser-specific presentation state, not portable user data. LocalStorage already supports the theme preference and is allowed; Cache Storage is expressly prohibited.

**Alternatives considered**:

- SQLite preferences: rejected because cosmetic per-browser geometry should not enter backup/restore or server contracts.
- Cache Storage: rejected by product policy and unnecessary.
- Remember widths only in React state: rejected because the user explicitly requested persistence.

## Decision 5: Use accessible separators and a fixed computed table width

**Decision**: Render one labelled vertical separator handle at each resizable header boundary. Pointer drag updates locally and commits on release; Left/Right arrows change by 8px, Shift+Arrow by 32px, Home resets that column, and double-click resets that column. Announce committed width. Apply validated widths through a colgroup/fixed computed table width so child content cannot silently override geometry.

**Rationale**: Native table intrinsic sizing caused fixed presets to lose against long provenance strings. A computed width keeps resize deterministic while the labelled scroll region retains overflow.

**Alternatives considered**:

- CSS `resize`: rejected because table-header support and keyboard semantics are inconsistent.
- Pointer-only drag: rejected because primary workflows must remain keyboard accessible.
- Make every value a tab stop: rejected because it creates dozens of low-value stops; screen readers still receive the full DOM text and users can resize the column.

## Decision 6: Recover canvas instead of adding another navigation preference

**Decision**: Move brand plus Watchlist, Portfolio, and existing Import destination into the persistent top command area; remove the empty 216px side rail. Keep one desktop layout rather than adding collapse state. Pin only identity and actions in wide tables, merge duplicate Watchlist session/observation/freshness columns into one resizable Data status column, and give ledger its own full-width row.

**Rationale**: Three destinations fit comfortably beside search/settings at 1280px. Removing the rail recovers more useful width than a collapsed-rail control and avoids another preference and hidden-label mode.

**Alternatives considered**:

- Keep a 168px rail: improves width modestly but retains most empty vertical chrome.
- Add a collapsible rail: adds state and controls for a navigation set small enough to remain fully visible.
- Add unrelated dashboard widgets to fill the rail: rejected as adjacent product scope.

## Decision 7: Reduce duplicate and permanently expanded evidence

**Decision**: Keep the research chart primary and put the latest raw chart values in a collapsed, keyboard-operable details disclosure with a bounded table region. Arrange evidence as two explicit vertical columns. Wrap ledger audit cards rather than adding a second horizontal rail. Reuse `ChangeValue` for result fields only.

**Rationale**: This retains all evidence while removing unnecessary initial scroll and multiple competing horizontal surfaces. Neutral price/basis values remain visually neutral.

**Alternatives considered**:

- Delete raw values/audit cards: rejected because they are useful accessible/audit evidence.
- Keep nested horizontal rails and add more hints: rejected because instructions do not solve constrained geometry.

## Decision 8: Make preferences reactive through the existing SWR resource

**Decision**: Mounted Watchlist/research/position workspaces subscribe to the existing preferences resource and pass the persisted bounded intervals to their hooks. A successful settings save invalidates Portfolio only when base currency changed; failed/conflicting drafts never update data consumers. Theme retains its existing immediate preview behavior. Import reset clears the draft-timezone override and restores the current saved timezone rather than a hard-coded locale.

**Rationale**: Preferences already use one SWR key, so consumers update without a new context or request type. Targeted invalidation fixes stale base totals without refetching every API.

**Alternatives considered**:

- Reload the document after save: rejected because it disrupts local workflow and loses transient UI state.
- Add a second global preferences context: rejected because SWR already supplies the shared reactive cache.
