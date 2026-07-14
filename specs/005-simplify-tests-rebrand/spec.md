# Feature Specification: Lean Tests and RazTrader Desk Rebrand

**Feature Branch**: `005-simplify-tests-rebrand`

**Created**: 2026-07-14

**Status**: Implemented and verified

**Input**: User description: "Simplify the automated tests to focus on big and important features, rename the app to RazTrader Desk, then commit and push the complete application to raffertyuy/RazTrader-Desk.git."

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Maintain a Lean Safety-Focused Test Portfolio (Priority: P1)

As the application maintainer, I can change important product behavior without maintaining a large matrix of low-value, overlapping tests, while the financial, data, and security rules that could harm the user remain protected.

**Why this priority**: The current suite duplicates presentation behavior across many unit, browser, engine, viewport, and visual checks. Reducing that burden is the user's primary request, but essential financial and private-data safeguards cannot be traded away.

**Independent Test**: Review the resulting automated-test inventory and run the normal verification flow. The inventory is substantially smaller, the normal flow passes, and each protected invariant group still has deterministic evidence.

**Acceptance Scenarios**:

1. **Given** overlapping presentation, layout, visual, cross-engine, navigation, and component-behavior tests, **When** the suite is simplified, **Then** redundant cases and their obsolete support artifacts are removed.
2. **Given** accounting, ledger projection, currency aggregation, import, backup/restore, migration, provider-trust, and request-security rules, **When** the suite is simplified, **Then** each rule group retains deterministic automated evidence at its smallest useful layer.
3. **Given** the primary desktop workflows, **When** browser coverage is simplified, **Then** one primary desktop engine still exercises concise watchlist, ledger, import, restore, multi-currency, provider-outage, and runtime-security journeys.

---

### User Story 2 - Use the RazTrader Desk Product Name (Priority: P2)

As the local operator, I see the application identified consistently as "RazTrader Desk" in the browser, workspace, startup guidance, and current documentation.

**Why this priority**: A single product identity avoids confusion and aligns the application with its destination repository.

**Independent Test**: Inspect every active user-facing branding surface and start the built application. Each surface uses the exact new display name, while stored data and portable files remain compatible.

**Acceptance Scenarios**:

1. **Given** an active user-facing surface that names the product, **When** the rename is complete, **Then** it displays "RazTrader Desk".
2. **Given** existing local databases, backups, AI-context documents, browser state, or legacy PWA cleanup state, **When** the renamed application runs, **Then** those stable identifiers remain compatible and no user data appears lost.
3. **Given** completed historical feature evidence, **When** current branding is reconciled, **Then** historical records remain unchanged except where a current link or status must identify the active feature.

---

### Edge Cases

- A detailed test is the only automated evidence for a protected financial, import, restore, migration, provider-trust, or security invariant; it is retained or replaced before deletion.
- Removing presentation tests lowers automatic coverage for visual layout, multiple browser engines, keyboard/focus detail, themes, navigation history, and uncommon component states; that residual manual-test risk is documented rather than hidden.
- An old product identifier is part of a serialized data contract, local database filename, browser-storage key, cache/worker cleanup namespace, or exact legacy installed-app name; it remains unchanged for compatibility.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The automated portfolio MUST remove low-value duplication across component behavior, visual snapshots, layout matrices, browser engines, navigation history, performance smoke, and exhaustive parameter combinations.
- **FR-002**: The automated portfolio MUST retain deterministic evidence for accounting, ordered ledger projection and validation, decimal/currency aggregation, import integrity, backup/restore integrity, database migrations and constraints, provider normalization/trust, and mutation/input security.
- **FR-003**: Browser automation MUST retain concise primary-engine journeys for watchlist, asset research, ledger, multi-currency aggregation, bulk import, backup/restore, provider outage, and runtime security.
- **FR-004**: The normal verification flow MUST continue to include formatting, linting, strict type validation, the retained deterministic tests, and a production build without duplicating the same underlying gate.
- **FR-005**: Test configuration, commands, helpers, snapshots, and current testing guidance MUST remove references to deleted suites and unsupported visual or multi-engine matrices.
- **FR-006**: All active user-facing product-name surfaces MUST use the exact display name `RazTrader Desk`.
- **FR-007**: Current package metadata MUST use the private project identifier `raztrader-desk`.
- **FR-008**: Existing database filenames, backup and AI-context schema identifiers, browser-storage keys, process singletons, backup filenames, and legacy worker/cache cleanup identifiers MUST remain unchanged.
- **FR-009**: Current authoritative documentation and governance MUST use the new product name, while completed historical specifications and exact legacy compatibility references remain historical.

### Quality, Security & Resilience Requirements _(include applicable dimensions)_

- **QR-001**: Test deletion MUST NOT leave any protected financial, data-replacement, migration, provider-trust, or request-security invariant without deterministic automated evidence.
- **QR-002**: Retained normal and browser tests MUST remain deterministic, offline, and isolated from real portfolio data and the live Yahoo provider.
- **QR-003**: The lean portfolio MUST make its removed guarantees and resulting manual-regression risks explicit in current testing documentation.
- **QR-004**: The final feature state MUST be reproducibly buildable with the pinned runtime and lockfile and MUST contain no dependency-version change caused solely by this feature.

### Out of Scope _(mandatory)_

- Changing accounting, portfolio, import, restore, provider, runtime, API, or UI behavior beyond visible product naming.
- Renaming stored-data contracts, local database files, browser-storage keys, backup filenames, or legacy cleanup namespaces.
- Deleting the only regression for a constitution-protected invariant merely to reach a numeric suite target.
- Adding mobile support, hosted authentication, brokerage integration, or new user capability.
- Rewriting completed historical feature evidence to use current branding.
- Treating commit/push mechanics as application behavior; the separately authorized GitHub publishing workflow runs only after this feature is reconciled.

### Requirement Traceability _(mandatory)_

| Requirement           | User Story / Scenario | Success Criterion | Planned Evidence                                            |
| --------------------- | --------------------- | ----------------- | ----------------------------------------------------------- |
| FR-001, FR-005        | US1 / Scenario 1      | SC-001, SC-002    | Before/after inventory and configuration review             |
| FR-002, QR-001–QR-002 | US1 / Scenario 2      | SC-003, SC-004    | Protected-invariant mapping and retained deterministic gate |
| FR-003                | US1 / Scenario 3      | SC-002, SC-004    | Primary-engine and runtime browser acceptance               |
| FR-004                | US1 / all             | SC-004            | One non-duplicative normal verification run                 |
| FR-006–FR-007         | US2 / Scenario 1      | SC-005            | Active-brand scan plus built-application smoke              |
| FR-008–FR-009         | US2 / Scenarios 2-3   | SC-006            | Compatibility-identifier and historical-scope scan          |
| QR-003                | US1 / Edge Cases      | SC-001            | Current testing-risk documentation review                   |
| QR-004                | US1-US2               | SC-004            | Pinned-runtime verification and dependency diff review      |

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: The normal deterministic portfolio contains no more than 300 cases across no more than 60 test files, down from 642 cases across 92 files.
- **SC-002**: Production browser coverage contains no more than 14 primary-engine cases and no visual snapshot, multi-engine, multi-viewport, or dedicated performance matrix.
- **SC-003**: Every protected invariant group named in FR-002 maps to at least one retained automated test file, with no unowned deletion.
- **SC-004**: The final normal verification, retained development runtime flow, and retained production browser flow each pass once on the pinned runtime.
- **SC-005**: 100% of active user-facing product-name occurrences use `RazTrader Desk`, and current package metadata uses `raztrader-desk`.
- **SC-006**: 100% of enumerated compatibility identifiers and completed historical feature artifacts remain unchanged.

## Assumptions

- "Only focus on the big/important features" means retaining constitution-required financial, data, provider-trust, and security evidence plus one concise primary desktop browser journey per major workflow.
- Detailed tests remain acceptable when they are the smallest durable proof of a protected invariant; presentation duplication is the primary removal target.
- Automated Firefox, WebKit, viewport, visual, and exhaustive accessibility regression guarantees may become manual risks, but baseline desktop accessibility remains a product requirement.
- The explicitly requested GitHub commit/push is a delivery action performed after feature verification and reconciliation, using the complete intended initial import while excluding ignored/private artifacts.
