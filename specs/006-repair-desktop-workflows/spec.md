# Feature Specification: Reliable Desktop Workflows and Table UX

**Feature Branch**: `006-repair-desktop-workflows`

**Created**: 2026-07-14

**Status**: Implemented and automated-release-verified on 2026-07-14; in-app Playwright MCP acceptance unavailable in this session

**Input**: User description: "Thoroughly test every major function with Playwright MCP; fix adding and reordering Watchlist items; make clipped columns resizable with browser-persisted widths; explain and resolve unavailable asset names; add gain/loss color semantics to Portfolio; and improve desktop space usage, long horizontal scrolling, and other observed UI/UX problems, including substantial redesign where justified."

## User Scenarios & Testing

### User Story 1 - Dependable Watchlist Actions (Priority: P1)

As the local operator, I can add a confirmed search result to my Watchlist and move or remove Watchlist rows without valid actions failing because unrelated market data changed.

**Why this priority**: Adding and ordering assets are primary workspace actions and are currently failing in normal use.

**Independent Test**: Search for a supported asset that is not yet present, add it, move it up and down, reload the page, and remove it. Membership and manual order remain correct, no ledger event is created, and every action reports a clear result.

**Acceptance Scenarios**:

1. **Given** a provider search result displayed by the local app, **When** the operator selects Add to Watchlist, **Then** the bounded original search context is submitted only so the server can reuse and verify that same trusted search result without repeating provider search; a partial result may perform one quote confirmation for missing canonical currency before the new row becomes visible exactly once.
2. **Given** a Watchlist whose quotes or freshness metadata changed after loading, **When** the operator moves an item up or down, **Then** the membership order changes and persists after reload unless the membership/order itself was concurrently changed.
3. **Given** a real concurrent membership/order change, **When** an older screen submits a reorder or removal, **Then** the app rejects it as a version conflict and offers a truthful recovery path.
4. **Given** a sorted view that is not manual order, **When** the operator views the actions, **Then** reordering is unavailable or clearly switches to manual order rather than appearing to move the wrong row.

---

### User Story 2 - Understand Asset Identity (Priority: P1)

As the local operator, I see a provider-confirmed asset name when it is available and a truthful pending/unavailable metadata state when it is not.

**Why this priority**: Repeating “Name unavailable” for every holding makes correct symbol identification harder and conceals an incomplete enrichment workflow.

**Independent Test**: Start with imported assets whose metadata is pending, run the normal refresh/resolution flow with available and unavailable deterministic providers, and verify that trusted names are stored when confirmed while pending rows remain usable and explicitly labelled.

**Acceptance Scenarios**:

1. **Given** a pending imported asset and a trusted matching provider candidate, **When** metadata enrichment runs, **Then** its name, exchange, type, and enrichment provenance are updated without changing ledger identity, quantity, cost basis, or native currency incompatibly.
2. **Given** the provider is unavailable or returns no exact identity, **When** enrichment is attempted, **Then** the asset remains usable and the UI says metadata is pending or unavailable rather than fabricating a name.
3. **Given** an existing pending asset appears in search, **When** the operator opens or adds it, **Then** the trusted candidate enriches that existing record instead of creating a duplicate.

---

### User Story 3 - Fit Tables to the Work (Priority: P2)

As the local operator, I can resize information-rich table columns, keep those widths across reloads in this browser, and restore useful defaults.

**Why this priority**: Fixed narrow columns currently clip extended-session and freshness content, while oversized or horizontally scrolling tables waste the available desktop canvas.

**Independent Test**: Resize Watchlist, Portfolio, and Ledger columns with pointer and keyboard controls, reload each route, and verify the widths persist independently; reset widths and verify defaults return.

**Acceptance Scenarios**:

1. **Given** a resizable table at the supported desktop viewport, **When** the operator drags a column boundary, **Then** the column changes within a safe minimum and maximum and adjacent data remains reachable.
2. **Given** a focused resize handle, **When** the operator uses the documented keyboard controls, **Then** the same bounded resize occurs with an announced width.
3. **Given** custom widths in one table, **When** the page is reloaded or another table is opened, **Then** valid widths persist only for the intended table and malformed or obsolete browser data is ignored safely.
4. **Given** custom widths, **When** the operator activates Reset column widths, **Then** that table returns to its reviewed defaults and the stored override is removed.
5. **Given** a long value, **When** it cannot fit at the selected width, **Then** truncation is visibly indicated and the complete value remains available by keyboard and pointer without obscuring mutation controls.

---

### User Story 4 - Read Financial Direction at a Glance (Priority: P2)

As the local operator, I can distinguish gains, losses, unchanged values, and unavailable values throughout Portfolio without relying on color alone.

**Why this priority**: Portfolio currently renders directional results in the same white text, unlike Watchlist, which slows comparison and reduces consistency.

**Independent Test**: Display positive, negative, zero, and unavailable position and aggregate results in light and dark themes and verify each uses consistent text, icon, and color semantics.

**Acceptance Scenarios**:

1. **Given** positive, negative, or zero unrealized, realized, or daily movement, **When** Portfolio renders it, **Then** it shows a consistent gain/loss/unchanged label or symbol plus accessible color.
2. **Given** a missing value, **When** Portfolio renders it, **Then** it remains explicitly unavailable and is not styled or interpreted as zero.
3. **Given** a financial amount used as a basis, price, quantity, or market value rather than a result, **When** it renders, **Then** it retains neutral styling.

---

### User Story 5 - Make Saved Settings Take Effect (Priority: P2)

As the local operator, saved base-currency and refresh-interval preferences take effect in the open workspace without requiring a manual reload.

**Why this priority**: Controls that successfully save but are never consumed create false confidence and make Settings functionally incomplete.

**Independent Test**: Change the base currency and both refresh intervals, save once, and verify the open Portfolio reprojects immediately while Watchlist and selected-asset refresh scheduling use the saved bounded intervals.

**Acceptance Scenarios**:

1. **Given** Portfolio is open with one base currency, **When** a different base currency is saved, **Then** the displayed converted aggregate is invalidated and reprojected in the new base currency without a document reload.
2. **Given** saved Watchlist and selected-asset refresh intervals, **When** their workspaces are mounted or the preferences change, **Then** subsequent automatic refresh scheduling uses those values within the existing visibility and reconnect rules.
3. **Given** a settings save fails or conflicts, **When** the operator remains in the workspace, **Then** unsaved values do not silently drive data refresh or currency presentation.
4. **Given** the import workflow adopted the saved timezone and the operator temporarily edited it, **When** the workflow is reset, **Then** the draft returns to the current saved timezone and future saved-timezone changes can be adopted again.

---

### User Story 6 - Use the Desktop Canvas Efficiently (Priority: P3)

As the local operator, I can reach primary actions and evidence without excessive empty chrome, unnecessary raw-data expansion, or avoidable nested scrolling.

**Why this priority**: The current left rail consumes space for two links, the research page permanently expands raw chart rows, and ledger/table layouts create more scrolling than their information requires.

**Independent Test**: At 1280 by 720 and a representative wider desktop, inspect Watchlist, Portfolio, a position ledger, research, import, backup/restore, and settings; primary content and actions remain reachable, aligned, keyboard accessible, and free of unintended clipping.

**Acceptance Scenarios**:

1. **Given** the persistent navigation contains only a small set of destinations, **When** the workspace renders, **Then** brand and destinations share the persistent top command area, eliminating the empty side rail and exposing useful direct destinations without crowding labels.
2. **Given** a research chart with raw source rows, **When** the page first opens, **Then** the interactive chart and evidence remain primary while raw tabular values are available from a collapsed disclosure.
3. **Given** a wide ledger or portfolio table, **When** the viewport cannot show every column, **Then** high-value identity/actions remain reachable, column widths can be adapted, and horizontal overflow is contained to the table rather than the whole page.
4. **Given** any primary desktop workflow, **When** it succeeds or fails, **Then** the app provides a visible or announced state and produces no unhandled browser console error or failed local request.

### Edge Cases

- A searched symbol already exists in the Watchlist or asset store.
- Search succeeds from cache while the provider becomes unavailable before the mutation.
- Quote or asset metadata changes between Watchlist load and reorder, while membership order does not.
- Reorder is activated rapidly more than once before the previous mutation completes.
- A stored width is missing, non-numeric, below minimum, above maximum, for an unknown column, or from an older schema version.
- A pinned column is resized and its sticky offset must remain correct.
- A value is a signed decimal with many digits, exactly zero, or unavailable.
- Browser storage is unavailable or throws; tables must remain fully usable with defaults.
- Provider enrichment proposes a native currency that conflicts with existing ledger history.
- The viewport is below the supported desktop minimum; the existing honest desktop requirement remains authoritative.

## Requirements

### Functional Requirements

- **FR-001**: The asset-add flow MUST submit the bounded original search query as lookup context and reuse the matching server-trusted search result or equivalent cached confirmation so a displayed candidate is not invalidated by a repeated provider search; the query MUST NOT be treated as canonical metadata, and when canonical currency is absent the server MAY perform one bounded quote confirmation through the fixed provider before persistence.
- **FR-002**: Adding an existing Watchlist asset MUST be idempotent and MUST NOT create a ledger event, position mutation, or duplicate membership.
- **FR-003**: Watchlist mutation concurrency MUST be versioned from membership/order state, excluding volatile quote, freshness, and unrelated metadata fields.
- **FR-004**: Reorder controls MUST operate only against manual order, prevent concurrent reorder submissions, announce success only after confirmation, and expose a recoverable conflict message.
- **FR-005**: A trusted resolution/enrichment action MUST update pending canonical asset metadata in place when the provider identity matches, while preserving the stable asset ID and financial history.
- **FR-006**: The UI MUST distinguish provider-confirmed names from pending or unavailable metadata and MUST NOT fabricate a name.
- **FR-007**: Watchlist, Portfolio, Ledger, import preview, and other shared data tables MUST support reviewed default widths; tables designated by the product as customizable MUST expose per-column resize controls and a reset action.
- **FR-008**: Custom column widths MUST persist per table in browser local storage under a versioned, namespaced preference, and invalid stored data MUST fail closed to reviewed defaults.
- **FR-009**: Column resizing MUST support pointer and keyboard input, enforce per-column bounds, announce the resulting width, and preserve reachable pinned identity/action columns.
- **FR-010**: Truncated table values MUST retain an accessible full-value affordance without causing whole-page overflow.
- **FR-011**: Portfolio directional result fields MUST use the same gain, loss, unchanged, and unavailable semantics across position rows, base totals, and native-currency subtotals; meaning MUST not depend on color alone.
- **FR-012**: Neutral amounts such as quantity, cost basis, price, and market value MUST remain visually distinct from directional results.
- **FR-013**: The desktop navigation MUST use the canvas proportionately by integrating the small destination set into the persistent top command area, removing the empty side rail, and providing direct access to the existing import workflow without adding a mobile layout.
- **FR-014**: Raw chart values MUST remain keyboard-accessible in a labelled table but MUST be collapsed by default behind a clear disclosure.
- **FR-015**: Table overflow MUST be contained to labelled table regions; the application shell and primary workspace MUST NOT acquire unintended horizontal scrolling at supported viewports.
- **FR-016**: The final acceptance pass MUST exercise Watchlist search/add/reorder/remove/refresh, research, Portfolio aggregation, ledger create/edit/delete validation, import, backup/restore preview, preferences/themes, navigation, loading/error states, and browser history using deterministic data where mutation safety requires isolation.
- **FR-017**: Saved Watchlist and selected-asset refresh intervals MUST drive the corresponding mounted refresh schedulers and continue to respect visibility, focus, reconnect, and lower-bound rules.
- **FR-018**: Saving a changed base currency MUST immediately invalidate and reproject any open Portfolio aggregate; a failed or conflicting save MUST NOT apply unsaved values to consumers.
- **FR-019**: Resetting the import workflow MUST restore the current saved timezone and clear any draft-only timezone override so later preference changes remain effective.

### Quality, Security & Resilience Requirements

- **QR-001**: Provider identity MUST continue to originate from the fixed server-side provider boundary; the client MUST NOT be trusted to supply canonical metadata or an arbitrary provider URL.
- **QR-002**: Asset enrichment MUST NOT change an authoritative native currency when ledger history makes that change unsafe, and MUST NOT alter any ledger event or projected financial result.
- **QR-003**: Browser preferences MUST contain presentation values only—no portfolio values, notes, provider payloads, or mutation authority—and MUST remain optional when storage is unavailable.
- **QR-004**: Financial sign presentation MUST inspect validated decimal strings without converting authoritative results through JavaScript numbers.
- **QR-005**: Primary controls, resize handles, disclosures, dialogs, and tables MUST remain keyboard operable with visible focus and adequate light/dark contrast at 1280 by 720 or larger.
- **QR-006**: Deterministic tests MUST remain offline and isolated from the operator database; live Yahoo behavior is observation-only and MUST NOT be required for completion.
- **QR-007**: The change MUST add no paid service, cloud dependency, brokerage behavior, mobile/PWA behavior, dependency version, schema migration, or weakened same-origin/provider-host boundary.

### Out of Scope

- Changing accounting formulas, ledger event semantics, import atomicity, backup formats, or stored financial values.
- Adding brokerage connectivity, trade execution, alerts, recommendations, financial advice, authentication, hosted deployment, or cloud persistence.
- Claiming mobile or tablet support, adding responsive mobile navigation, or adding PWA/offline-shell capabilities.
- Hiding provider unavailability, inventing company names, or treating stale/cached values as live.
- Redesigning every secondary visual solely for aesthetic consistency when it does not improve a requested workflow or safe verification.
- Deleting unrelated historical feature evidence or overwriting pre-existing user-authored worktree changes.

### Requirement Traceability

| Requirement                   | User Story / Scenario | Success Criterion | Planned Evidence                                                                           |
| ----------------------------- | --------------------- | ----------------- | ------------------------------------------------------------------------------------------ |
| FR-001–FR-006, QR-001–QR-002  | US1–US2               | SC-001–SC-003     | Service/API/repository regression tests plus Watchlist acceptance flow                     |
| FR-007–FR-010, QR-003, QR-005 | US3                   | SC-004–SC-006     | Component tests for stored-width parsing and Playwright pointer/keyboard/reload acceptance |
| FR-011–FR-012, QR-004         | US4                   | SC-007            | Decimal-direction unit/component evidence plus Portfolio acceptance inspection             |
| FR-013–FR-015                 | US6 / Scenarios 1–3   | SC-008–SC-009     | Supported-viewport layout and overflow acceptance inspection                               |
| FR-016, QR-005–QR-007         | US6 / Scenario 4      | SC-010            | Non-duplicative deterministic gates and Playwright acceptance matrix                       |
| FR-017–FR-019                 | US5                   | SC-011            | Refresh-scheduler/import-state component evidence plus settings/Portfolio acceptance flow  |

### Key Entities

- **Watchlist version**: A concurrency identity derived only from ordered membership state used to reject genuine conflicting mutations.
- **Asset metadata state**: The canonical asset identity plus provider-confirmed or pending name, exchange, type, currency, and provenance; it never replaces ledger authority.
- **Table layout preference**: A versioned map of bounded column identifiers to pixel widths scoped to one table and one browser profile.
- **Directional result presentation**: A non-color-only view of a validated decimal as gain, loss, unchanged, or unavailable.

## Success Criteria

### Measurable Outcomes

- **SC-001**: After a supported candidate is visible, adding it completes in one operator action without repeating provider search in 100% of deterministic acceptance runs; a partial candidate performs at most one bounded quote confirmation before persistence.
- **SC-002**: Up, down, and removal actions succeed after quote/freshness changes in 100% of deterministic runs, while a real concurrent membership/order change is rejected.
- **SC-003**: Every provider-confirmed pending asset in the deterministic enrichment scenario displays its confirmed name after refresh; unavailable-provider scenarios display an explicit pending/unavailable state and preserve all financial results.
- **SC-004**: The operator can resize every designated table column by pointer and keyboard, with widths remaining within reviewed bounds in 100% of acceptance attempts.
- **SC-005**: Valid custom widths persist across reload and route changes, remain isolated per table, and reset to defaults in 100% of deterministic storage scenarios.
- **SC-006**: At 1280 by 720, identity and mutation controls remain reachable and no page-level horizontal scrollbar appears on Watchlist, Portfolio, ledger, research, import, or settings.
- **SC-007**: Positive, negative, zero, and unavailable Portfolio result fixtures are correctly distinguishable without color alone in every position, aggregate, and native-subtotal surface under test.
- **SC-008**: Raw chart values consume no expanded vertical space on initial research load and become reachable with one labelled disclosure action.
- **SC-009**: Primary workspace content gains the existing 216 CSS-pixel side-rail width while retaining complete brand and navigation labels at the minimum supported viewport.
- **SC-010**: Every workflow named in FR-016 completes its applicable happy-path and critical error-state check with no unhandled console errors, uncaught page errors, or unexplained failed local requests; any unavailable external-provider observation is labelled separately.
- **SC-011**: In 100% of deterministic settings scenarios, each successful preference save updates all affected mounted consumers once, while failed/conflicting saves update none.

## Assumptions

- The supported operator is one local desktop user at 1280 by 720 CSS pixels or larger.
- Existing uncommitted worktree edits are user-authored and must be preserved and integrated rather than discarded.
- Browser-local presentation preferences are acceptable for column widths; they are not portable backup data and need not synchronize across browsers.
- The existing theme preference key and stable stored-data identifiers remain unchanged.
- The deterministic fixture provider is authoritative for automated acceptance; a live-provider smoke may explain environment-specific behavior but cannot gate correctness.
- No schema or dependency change is required; metadata enrichment uses existing asset fields and repository boundaries.
