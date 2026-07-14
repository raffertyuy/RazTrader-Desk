# Feature Specification: Unified Market Workspaces

**Feature Branch**: `007-unify-market-workspaces`

**Created**: 2026-07-14

**Status**: Implemented; wider visual hierarchy review pending because the in-app Browser was unavailable

**Input**: User description: "Rethink Watchlist and Portfolio for a desktop-only app. Replace table-first, drill-in-and-back navigation with a dense master-detail experience inspired by information-rich financial terminals: a list or holdings context stays visible while the selected security's details appear beside it, multiple useful panels share one screen, empty space is minimized, and available screen real estate is maximized without copying another product."

## Clarifications

### Session 2026-07-14

- Q: What should the persistent left column contain while switching between Watchlist and Portfolio? → A: Always show both Portfolio and Watchlist sections.

## User Scenarios & Testing

### User Story 1 - Inspect a Watchlist Without Leaving It (Priority: P1)

As the local operator, I can keep both my Watchlist and Portfolio navigator visible while I inspect one asset at a time in a detailed research canvas, so comparing securities or crossing into a holding does not require repeated drill-in and back navigation.

**Why this priority**: The current table-to-detail-to-back loop is the central usability problem and makes routine scanning slower than a desktop financial workspace should be.

**Independent Test**: Open a non-empty Watchlist at a supported desktop viewport, verify that both Portfolio and Watchlist groups are visible, an asset is selected, and useful details are already present; then select several other rows with pointer and keyboard input. The unified navigator stays visible, the detail canvas changes in place, and no Back action is needed to choose another asset or position.

**Acceptance Scenarios**:

1. **Given** a Watchlist with at least one asset, **When** the workspace finishes loading, **Then** the unified Portfolio and Watchlist navigator plus a selected asset's identity, quote, market movement, provenance, chart, and available research evidence are visible in the same workspace without an extra selection step.
2. **Given** a selected asset, **When** the operator selects another Watchlist row, **Then** both navigator groups remain in place, the selected state is conveyed visually and accessibly, and the right canvas changes to that asset without a full-workspace detour.
3. **Given** a long Watchlist or Portfolio, **When** the operator scrolls the unified navigator or the selected detail independently, **Then** the other region retains its context and the primary workspace does not acquire whole-page horizontal overflow.
4. **Given** a selected Watchlist asset, **When** the operator refreshes, reorders, removes, or adds an item, **Then** those existing actions remain available without turning the detail canvas into a separate page or losing a still-valid selection.
5. **Given** an empty Watchlist, **When** the workspace opens, **Then** its navigator group presents a compact asset-search action while the Portfolio group and a useful overview or truthful empty detail remain available rather than leaving a blank panel or fabricating market content.
6. **Given** a valid researched asset that is not a Watchlist member, **When** it is opened from search, a direct link, or a removal action, **Then** its research remains visible, neither navigator group falsely marks it as selected, and an explicit Add to Watchlist action is available.

---

### User Story 2 - Move Between Portfolio Overview and Positions In Place (Priority: P1)

As the local operator, I can keep my portfolio holdings and Watchlist visible while switching the main canvas between the aggregate overview, an individual position, and asset research, so I retain market context while reviewing or maintaining a ledger.

**Why this priority**: Position detail currently replaces the Portfolio entirely and requires Back navigation, obscuring the relationship between one holding and the whole portfolio.

**Independent Test**: Open a portfolio with multiple positions, move from the overview to two positions, select a Watchlist-only asset, and return to the overview. Verify that both navigator groups remain visible, selection is unambiguous, aggregate and native-currency authority remain truthful, and ledger/planning actions work in the selected-position canvas.

**Acceptance Scenarios**:

1. **Given** a projected portfolio, **When** the Portfolio opens, **Then** the Portfolio navigator group shows an Overview choice plus compact current-position rows, the Watchlist group remains visible, and the main canvas presents aggregate value, directional results, native-currency subtotals, conversion provenance, and the detailed holdings comparison.
2. **Given** the Portfolio overview, **When** the operator selects a position, **Then** the unified navigator stays visible and the main canvas shows that position's identity, native metrics, market context, ledger audit, thesis, targets, and available provider research without a Back-to-Portfolio control.
3. **Given** a selected position, **When** the operator chooses Overview or another position, **Then** only the main canvas context changes and any completed mutation is reflected in both the compact holding row and the relevant aggregate view.
4. **Given** an empty portfolio, incomplete currency conversion, unavailable quote, or provider outage, **When** the workspace renders, **Then** its master and detail regions show useful local data and explicit empty, incomplete, stale, cached, or unavailable states without converting absence into zero.
5. **Given** a destructive ledger or data-management action, **When** confirmation, cancellation, or validation occurs, **Then** the existing safety semantics, draft protection, focus return, and full-ledger reprojection remain intact inside the master-detail workspace.

---

### User Story 3 - Use a Dense but Legible Desktop Canvas (Priority: P2)

As the local operator, I can see the highest-value market, portfolio, and provenance information at once in a clear visual hierarchy, with less empty chrome and fewer nested navigation steps.

**Why this priority**: A dense screen is useful only if it improves scanning and keeps actions and evidence discoverable; indiscriminate panels would add noise rather than value.

**Independent Test**: Inspect Watchlist, Portfolio overview, and selected-position states at 1280 by 720 and at a wider desktop viewport in light and dark themes. Verify the intended simultaneous information, contained scrolling, readable hierarchy, keyboard operation, and absence of decorative or unexplained empty regions.

**Acceptance Scenarios**:

1. **Given** a 1280 by 720 viewport, **When** a primary market workspace renders with representative data, **Then** the persistent command area, both unified navigator groups, primary identity and metrics, and at least one substantive analysis or audit panel are simultaneously visible.
2. **Given** a wider viewport, **When** extra width or height is available, **Then** substantive panels expand or arrange into additional columns before margins or decorative whitespace grows.
3. **Given** a panel whose data is loading, empty, stale, unavailable, or failed, **When** it renders, **Then** the panel occupies only useful space and exposes a concise state or recovery action rather than an unexplained blank rectangle.
4. **Given** dense financial information, **When** gains, losses, unchanged values, unavailable values, user-authored content, calculated values, and provider-sourced content appear together, **Then** each remains distinguishable without relying only on color.

---

### User Story 4 - Preserve Selection, History, and Keyboard Flow (Priority: P2)

As the local operator, I can open a specific asset or position directly, use browser history meaningfully, and move through the master-detail workspace by keyboard without losing my place.

**Why this priority**: Persistent panes must not sacrifice direct links, browser navigation, focus clarity, or safe recovery when a selected record disappears.

**Independent Test**: Directly open selected asset and position locations, use Back and Forward after several selections, operate master rows and menus by keyboard, remove the selected Watchlist item, and close the selected position through a valid ledger change. Verify deterministic selection fallback, useful focus placement, and no private draft data in navigation state.

**Acceptance Scenarios**:

1. **Given** a valid direct link to an asset or current position, **When** it opens, **Then** both navigator groups and the correct selected detail are restored together.
2. **Given** several selection changes across both navigator groups, **When** the operator uses browser Back or Forward, **Then** prior asset, position, or overview contexts are restored without hiding the unified navigator or creating a navigation loop.
3. **Given** keyboard focus in the unified navigator, **When** the operator moves among and activates rows, **Then** the focused and selected states remain distinct, visible, and announced, and focus does not jump unpredictably into refreshed detail content.
4. **Given** a selected asset becomes unresolvable or a selected position closes or becomes inaccessible, **When** the change completes or a direct link resolves, **Then** the workspace chooses the nearest valid context or Portfolio Overview, announces the change, and does not reveal a raw identifier or private failure detail.
5. **Given** an editor contains unsaved changes, **When** the operator selects another navigator item, **Then** the established dirty-navigation protection is honored and the draft is neither discarded nor carried into the new context silently.

### Edge Cases

- The Watchlist has one item and that selected item is removed while its asset remains resolvable for research.
- A selected Watchlist asset is also a portfolio position, or the same symbol appears in both contexts.
- Manual Watchlist order changes while a non-manual display order is active.
- Watchlist or portfolio data refreshes while selection changes rapidly.
- A deep-linked asset remains resolvable but is no longer a Watchlist member.
- A deep-linked position is closed by an edit or delete that reprojects its quantity to zero.
- A position mutation changes the compact row, native subtotal, and converted aggregate simultaneously.
- Asset metadata is pending, provider research is only partly available, or cached sections have different observation times.
- The master list is longer than the viewport and the selected detail has its own long ledger or research content.
- The viewport crosses below and then returns above the supported desktop minimum while a drawer or dirty editor is open.
- Browser history points to an item that was removed after the history entry was created.
- Text scaling, long company names, long native-currency amounts, or translated date/time formats require more room than reviewed defaults.

## Requirements

### Functional Requirements

- **FR-001**: All primary Watchlist, asset-research, Portfolio Overview, and current-position contexts MUST use one persistent market navigator that shows both compact Portfolio and Watchlist groups beside the active detail canvas.
- **FR-002**: A non-empty Watchlist MUST open with its first valid manual-order member selected and useful asset detail already populated; it MUST NOT begin as only a comparison table awaiting a click.
- **FR-003**: Selecting a Watchlist member MUST update the detail canvas in place while preserving both navigator groups, their scroll position, and existing add, reorder, remove, refresh, and sort capabilities.
- **FR-004**: The selected Watchlist detail MUST combine identity, current native quote and directional movement, complete market-data provenance, chart/technical context, key facts, and available research evidence with explicit per-region states.
- **FR-005**: The Portfolio navigator group MUST contain an Overview choice and compact current-position rows while the Watchlist group remains simultaneously available.
- **FR-006**: Portfolio Overview MUST combine converted aggregate results, authoritative native-currency subtotals, conversion provenance, and a detailed holdings comparison without requiring a separate position selection.
- **FR-007**: Selecting a current position MUST replace only the detail canvas and MUST combine native position metrics, market context, ordered ledger audit, thesis, targets, and available provider facts while both navigator groups remain available.
- **FR-008**: Compact Watchlist and position rows MUST expose a reviewed subset of identity, native value, directional movement, and availability/freshness information; omitted full provenance and financial detail MUST remain available in the detail canvas.
- **FR-009**: Master rows MUST convey selection, focus, gain/loss/unchanged state, and unavailable state without relying on color alone.
- **FR-010**: Workspace selection MUST be represented by a shareable, reload-safe location containing only a portable public asset identifier and presentation context; no notes, drafts, private financial values, mutation authority, or provider payload may enter navigation state.
- **FR-011**: Direct links and browser Back/Forward MUST restore the unified navigator plus the selected asset research, current position, or Portfolio Overview without a redirect loop.
- **FR-012**: When a selected item becomes invalid, the workspace MUST choose a deterministic valid fallback, announce the context change, and preserve completed mutations.
- **FR-013**: The unified navigator and detail canvas MUST have independently contained vertical overflow when needed, while the application shell MUST remain free of unintended horizontal or double-page scrolling at supported viewports.
- **FR-014**: At wider supported viewports, available space MUST be assigned first to substantive charts, tables, facts, provenance, planning, and audit panels rather than decorative margins or empty cards.
- **FR-015**: Empty, loading, partial, stale, cached, unavailable, error, and provider-offline states MUST remain explicit in both compact rows and detail panels, and no region may fabricate values merely to fill space.
- **FR-016**: Existing Watchlist membership semantics, position ledger mutations, import, backup/restore, settings, asset search, and data refresh behavior MUST remain reachable with their current safety and concurrency protections.
- **FR-017**: Primary selection, row actions, disclosures, tabs or equivalent section controls, tables, drawers, and dialogs MUST remain keyboard operable with visible focus and appropriate focus return.
- **FR-018**: The workspace MUST preserve supported light, dark, and system themes and the existing honest below-minimum desktop notice.
- **FR-019**: Every navigator selection that changes context MUST pass through the established dirty-navigation protection so unsaved ledger, thesis, target, import, settings, or other protected drafts are not silently discarded.
- **FR-020**: A valid asset that is not currently a Watchlist member MUST remain researchable in the detail canvas with an explicit membership state and Add to Watchlist action, without falsely selecting another navigator row.

### Quality, Security & Resilience Requirements

- **QR-001**: Authoritative quantities, prices, bases, rates, results, and ledger projections MUST continue to come from existing validated application/domain results; the layout MUST NOT recompute authoritative financial values from display numbers.
- **QR-002**: Native-currency subtotals MUST remain authoritative, and combined portfolio values MUST remain explicitly incomplete when sourced conversion evidence is missing.
- **QR-003**: Provider access MUST remain server-only behind the fixed provider boundary, and every displayed market value or research region MUST preserve source time, retrieval/last-success time, session, freshness, and stale/offline provenance as applicable.
- **QR-004**: The dense layout MUST meet desktop keyboard and contrast requirements in light and dark themes, use semantic headings and labelled regions, and keep selection meaning independent of color.
- **QR-005**: At 1280 by 720 and larger, the shell MUST have no unintended horizontal overflow, no clipped primary mutation control, and no unexplained empty region when representative data or an explicit state is available.
- **QR-006**: Selection changes MUST retain the previously useful canvas while new detail loads or present an explicit bounded loading state; rapid selection MUST not display stale detail under the wrong selected identity.
- **QR-007**: Normal verification MUST remain deterministic, offline, and isolated from operator data; no live-provider response is required for acceptance.
- **QR-008**: The feature MUST add no paid or cloud service, brokerage behavior, mobile/tablet/PWA surface, schema migration, backup/import contract change, authentication boundary, or dependency-version change.

### Out of Scope

- Copying Google Finance, Bloomberg, Reuters, or another product's visual identity, proprietary content, terminology, or interaction details.
- Adding news, fundamentals, recommendations, benchmarks, alerts, or market data that the current trusted application contracts do not already provide.
- Changing accounting formulas, ledger ordering or event semantics, position identity, imports, backups, stored financial values, provider trust, or same-origin protection.
- Adding brokerage connectivity, trade entry, order simulation, financial advice, authentication, hosted deployment, cloud persistence, or paid market data.
- Supporting mobile, tablet, touch-first navigation, installability, an offline shell, or a layout below the existing desktop minimum.
- Persisting sensitive selection context or duplicating the local ledger/portfolio in browser storage.
- Redesigning import, backup/restore, or settings as full master-detail workspaces beyond the integration needed to keep their existing entry points usable.

### Requirement Traceability

| Requirement                                  | User Story / Scenario | Success Criterion | Planned Evidence                                                            |
| -------------------------------------------- | --------------------- | ----------------- | --------------------------------------------------------------------------- |
| FR-001–FR-004, FR-008–FR-009, FR-015, FR-020 | US1                   | SC-001–SC-003     | Unified-navigator, Watchlist, and supported-viewport browser acceptance     |
| FR-005–FR-008, FR-012, QR-001–QR-003         | US2                   | SC-004–SC-006     | Unified-navigator, Portfolio/position, and ledger browser acceptance        |
| FR-013–FR-015, FR-017–FR-018, QR-004–QR-005  | US3                   | SC-007–SC-009     | Layout, accessibility, theme, and overflow browser evidence                 |
| FR-010–FR-012, FR-017, FR-019, QR-006        | US4                   | SC-010–SC-011     | Route, history, focus, dirty-draft, and rapid-selection regression evidence |
| FR-016, QR-007–QR-008                        | All stories           | SC-012            | Entry-point/safety regressions, deterministic gates, and final review       |

### Key Entities

- **Workspace context**: The active selected asset, current position, or Portfolio Overview shown beside the always-present unified navigator; it contains no private draft or mutation data.
- **Unified market navigator**: The persistent left region containing both Portfolio and Watchlist groups, their compact rows, active selection, membership state, and bounded actions.
- **Master row**: A compact view of one Watchlist member or current position using existing identity, native values, directional state, and concise availability evidence.
- **Detail canvas**: The information-rich right-hand region that composes existing market, portfolio, ledger, planning, and provenance evidence for the active context.
- **Selection fallback**: The deterministic next valid context chosen when a selected item disappears or cannot be resolved.

## Success Criteria

### Measurable Outcomes

- **SC-001**: In 100% of deterministic non-empty Watchlist acceptance runs, initial load displays both the member navigator and a valid asset's substantive detail without requiring an asset click.
- **SC-002**: An operator can inspect three Watchlist assets in sequence, then open one portfolio position, with four selection actions and zero Back actions while both navigator groups remain visible throughout.
- **SC-003**: At 1280 by 720, Watchlist simultaneously exposes the selected identity, native quote/direction, provenance state, chart or explicit chart state, and at least six compact rows when six exist, with no whole-shell horizontal overflow.
- **SC-004**: An operator can move from Portfolio Overview to two positions, one Watchlist-only asset, and back to Overview with four selection actions and zero Back actions while both navigator groups remain visible.
- **SC-005**: At 1280 by 720, Portfolio exposes its holdings context plus aggregate or selected-position headline metrics and at least one substantive comparison, market, planning, or audit panel without clipping a primary action.
- **SC-006**: In 100% of affected ledger mutation tests, a create, edit, delete, or snapshot still reprojects the full stable event sequence and refreshes every visible affected portfolio context without altering authoritative decimal strings.
- **SC-007**: At 1280 by 720 and a representative wider viewport, all primary market workspace width is used by substantive navigation or content before unused outer whitespace, and no unexplained blank panel remains.
- **SC-008**: Watchlist and Portfolio master selection, context switching, and all existing primary mutations are completable by keyboard with visible focus in every deterministic acceptance run.
- **SC-009**: Positive, negative, unchanged, unavailable, stale/cached, calculated, provider-sourced, and user-authored states remain distinguishable without color alone in both supported themes.
- **SC-010**: Direct reload and browser Back/Forward restore the expected master-detail context in 100% of route-history acceptance cases without a loop or raw-identifier error disclosure.
- **SC-011**: In rapid-selection acceptance, the selected identity and detail payload never disagree, and invalidated selection falls back and announces the change in every run.
- **SC-012**: The feature completes with no new dependency, schema, external-service, security-boundary, financial-calculation, or operator-data requirement.

## Assumptions

- Watchlist and Portfolio remain addressable primary contexts, but their four primary states—Portfolio Overview, current position, Watchlist asset, and non-member asset research—share one content-bearing market navigator that always shows both Portfolio and Watchlist groups.
- A non-empty Watchlist selects its first valid manual-order member on entry unless a valid asset selection is already present in the location; the automatic entry selection replaces rather than adds a redundant browser-history step.
- Portfolio opens on Overview by default; selecting a position changes only the detail canvas, and Overview remains an explicit first item in the Portfolio navigator group.
- Existing trusted quote, chart, research, portfolio, ledger, thesis, target, and provenance contracts provide the content for the redesign. Missing content produces an honest compact state rather than a new data integration.
- Compact navigator rows do not add per-row historical chart requests or decorative sparklines; only the active detail canvas loads chart series through the existing trusted research flow.
- Compact master rows favor comparison and selection; detailed mutations that cannot remain clear at compact width may use labelled menus or the detail canvas as long as they remain keyboard accessible.
- Import, backup/restore, settings, and asset search remain focused overlays or dedicated workflows reached from the unified workspace; their data and safety contracts do not change.
- The supported minimum remains 1280 by 720 CSS pixels, with denser multi-column arrangements at wider viewports and no mobile adaptation.
