# UX Requirements Checklist: Unified Market Workspaces

**Purpose**: Review whether the dense desktop workspace requirements are complete, unambiguous, measurable, internally consistent, and safe enough for implementation and peer review
**Created**: 2026-07-14
**Feature**: [spec.md](../spec.md)

**Note**: This checklist validates the written requirements, not the implementation.

## Workspace Hierarchy Completeness

- [x] CHK001 Are requirements explicit that both Portfolio and Watchlist groups remain present for every primary market context, including direct-linked research and positions? [Completeness, Spec §Clarifications, FR-001]
- [x] CHK002 Are all four right-canvas contexts—Portfolio Overview, current position, member research, and non-member research—defined with distinct current-selection semantics? [Completeness, Spec §FR-001–FR-007, FR-020]
- [x] CHK003 Are requirements present for the dedicated Import workflow to remain outside the unified frame without losing its existing entry point? [Scope, Spec §FR-016, Out of Scope, Contract §Route-to-context mapping]
- [x] CHK004 Is the information priority defined for each right canvas rather than using the vague goal of a merely “busy” screen? [Clarity, Spec §US1–US3, Contract §Asset research canvas, §Portfolio Overview canvas, §Current position canvas]
- [x] CHK005 Are requirements explicit that substantive panels receive wider-screen space before decorative margins or empty cards? [Completeness, Spec §FR-014, SC-007]

## Navigation and Selection Clarity

- [x] CHK006 Is the bare Watchlist default defined as the first valid manual-order member, including replace-history behavior and the empty-list exception? [Clarity, Spec §FR-002, Assumptions, Contract §Route-to-context mapping]
- [x] CHK007 Is Portfolio Overview defined as the persistent portfolio default and an explicit selectable navigator item? [Clarity, Spec §FR-005–FR-006, Assumptions]
- [x] CHK008 Are duplicate-asset semantics unambiguous when the same asset is both a position and a Watchlist member? [Edge Case, Spec §Edge Cases, Contract §Navigator structure]
- [x] CHK009 Are non-member research, selected-member removal, re-addition, unresolvable assets, and closed positions distinguished as separate transitions? [Coverage, Spec §US1 Scenario 6, US4 Scenario 4, FR-012, FR-020, Data Model §State Transitions]
- [x] CHK010 Are link/current state, keyboard focus, browser history, direct-link, reload, and modified-link expectations mutually consistent? [Consistency, Spec §FR-010–FR-011, FR-017, Contract §History and dirty drafts]
- [x] CHK011 Are dirty-draft requirements defined for navigator links, Back/Forward, and programmatic research transitions across ledger, thesis, and target editing? [Coverage, Spec §US4 Scenario 5, FR-019, Contract §History and dirty drafts]

## Density and Scroll Requirements

- [x] CHK012 Is the supported 1280×720 geometry quantified with a reviewed navigator width, fixed gap, remaining detail width, and whole-shell overflow boundary? [Measurability, Spec §SC-003, SC-005, QR-005, Contract §Supported frame geometry]
- [x] CHK013 Are independent vertical-scroll ownership and minimum visibility requirements defined for both navigator groups and the detail canvas? [Clarity, Spec §FR-013, Contract §Navigator vertical allocation]
- [x] CHK014 Is permitted contained table overflow clearly distinguished from prohibited shell or double-page overflow? [Consistency, Spec §FR-013–FR-014, QR-005, Contract §Overflow acceptance]
- [x] CHK015 Are compact row content priorities specified separately for Overview, positions, and Watchlist assets without requiring unavailable data? [Completeness, Spec §FR-008, Data Model §Navigator Row]
- [x] CHK016 Are long names, long values, tabular numerals, truncation, and full-value access covered for the compact width? [Coverage, Spec §Edge Cases, Contract §Compact row hierarchy]
- [x] CHK017 Are minimum-view and wider-view success criteria objective enough to identify wasted outer space, clipped controls, or unexplained blank panels? [Acceptance Criteria, Spec §SC-003, SC-005, SC-007]
- [x] CHK018 Is the deliberate exclusion of a resizable navigator, per-row sparklines, portfolio-history charts, and unsupported derived allocation/ranking data documented consistently? [Scope, Spec §Out of Scope, Assumptions, Research §Decisions 3–4, 7]

## Accessibility and Interaction Coverage

- [x] CHK019 Are semantic navigation groups, current-location state, visible focus, and their distinct visual meanings all specified? [Accessibility, Spec §FR-009, FR-017, QR-004, Contract §Navigator structure]
- [x] CHK020 Are requirements complete for pointer, keyboard, browser-history, and focus-return behavior without assuming color or hover availability? [Coverage, Spec §US4, FR-017, QR-004]
- [x] CHK021 Are accessible names and announcements specified for move, remove, refresh, loading, conflict, membership, and fallback states? [Completeness, Spec §FR-003, FR-009, FR-012, FR-015, Contract §Keyboard acceptance]
- [x] CHK022 Are chart keyboard interaction and tabular alternatives retained while the visual chart height changes? [Consistency, Spec §FR-004, QR-004, Contract §Asset research canvas]
- [x] CHK023 Are light, dark, system, reduced-motion, below-minimum, and visible-focus requirements preserved rather than implied by reuse? [Completeness, Spec §FR-018, QR-004, Contract §Explicit states and honesty]

## Financial and Provenance Honesty

- [x] CHK024 Are compact financial values explicitly limited to existing server-projected decimal fields, with no browser-computed weights, cross-currency ranks, or missing-value zeros? [Consistency, Spec §QR-001–QR-002, Research §Decision 4]
- [x] CHK025 Are native-currency authority, converted aggregate completeness, FX pair/direction/time/freshness, and missing-conversion behavior retained in the narrowed Overview? [Completeness, Spec §US2 Scenario 1, FR-006, QR-002–QR-003]
- [x] CHK026 Are fresh, cached, stale, unavailable, fixture, session, source-time, and last-success evidence allocated clearly between compact rows and full detail? [Clarity, Spec §FR-008, FR-015, QR-003, Contract §Compact row hierarchy]
- [x] CHK027 Are user-authored, calculated, and provider-sourced position panels required to remain visually distinguishable? [Consistency, Spec §US3 Scenario 4, Contract §Current position canvas]

## Exception, Recovery, and Completion Quality

- [x] CHK028 Are loading, partial, empty, stale, cached, unavailable, incomplete, not-applicable, recoverable-error, and blocking-error classes addressed without blank or fabricated panels? [Coverage, Spec §FR-015, QR-006, Contract §Explicit states and honesty]
- [x] CHK029 Are rapid-selection and late-response requirements measurable through route/payload identity agreement rather than a vague “smooth transition” claim? [Measurability, Spec §QR-006, SC-011, Data Model §Detail Resource Adoption]
- [x] CHK030 Are cache-coordination requirements complete for Watchlist refresh, research refresh, ledger mutation, import, and restore without defining a new combined data authority? [Dependency, Spec §FR-016, Research §Decision 5, Contract §Resource coordination]
- [x] CHK031 Are existing API, schema, provider, financial, dependency, mobile/PWA, import, backup, and authentication boundaries explicitly excluded and consistent across spec and plan? [Consistency, Spec §QR-008, Out of Scope, Plan §Constitution Check]
- [x] CHK032 Are acceptance requirements traceable to focused component evidence, retained 1280×720 browser journeys, a distinct wider visual review, and non-duplicative completion gates? [Traceability, Spec §Requirement Traceability, Plan §Verification Strategy, Quickstart]

## Notes

- All 32 requirement-quality checks passed at standard depth for peer/PR review. The checklist emphasizes the user's explicit dual-list density requirement, route/history/focus correctness, financial/provenance honesty, degraded states, and measurable minimum/wide desktop outcomes.
