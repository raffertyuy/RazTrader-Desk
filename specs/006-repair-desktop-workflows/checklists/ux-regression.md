# UX Requirements Checklist: Reliable Desktop Workflows and Table UX

**Purpose**: Review whether the feature requirements are complete, unambiguous, measurable, and safe enough for implementation and release review
**Created**: 2026-07-14
**Feature**: [spec.md](../spec.md)

**Note**: This checklist validates the written requirements, not the implementation.

## Requirement Completeness

- [x] CHK001 Are requirements defined for add, idempotent duplicate add, reorder in both directions, removal, refresh, and genuine concurrency conflict? [Completeness, Spec §US1, FR-001–FR-004]
- [x] CHK002 Are both new-asset resolution and existing pending-asset enrichment requirements documented without changing financial history? [Completeness, Spec §US2, FR-005–FR-006]
- [x] CHK003 Are default, custom, persisted, invalid-storage, per-table isolation, per-column reset, and whole-table reset states all specified? [Completeness, Spec §US3, FR-007–FR-010]
- [x] CHK004 Are directional requirements defined for position rows, aggregate totals, native subtotals, and neutral/non-result amounts? [Completeness, Spec §US4, FR-011–FR-012]
- [x] CHK005 Are every saved preference consumer and the import-timezone reset lifecycle explicitly covered? [Completeness, Spec §US5, FR-017–FR-019]
- [x] CHK006 Are requirements present for navigation, ledger width, research raw data, table overflow, and full workflow acceptance? [Completeness, Spec §US6, FR-013–FR-016]

## Requirement Clarity

- [x] CHK007 Is the distinction between reusing trusted search results and performing at most one quote confirmation explicit? [Clarity, Spec §US1 Scenario 1, FR-001, SC-001]
- [x] CHK008 Is “membership/order state” defined tightly enough to exclude quote age, provenance, and unrelated asset metadata from concurrency? [Clarity, Spec §FR-003, Edge Cases, Data Model §Watchlist Membership Revision]
- [x] CHK009 Are “pending,” “unavailable,” and “provider-confirmed” metadata states distinguished without implying fabricated identity? [Clarity, Spec §US2, FR-006]
- [x] CHK010 Are table resize bounds, input methods, persistence scope, reset behavior, and invalid-data fallback described with objective criteria? [Clarity, Spec §US3, FR-007–FR-010, Contract §Table Layout]
- [x] CHK011 Is page-level overflow distinguished from permitted labelled inner-table overflow? [Clarity, Spec §FR-015, SC-006]
- [x] CHK012 Are gain, loss, unchanged, unavailable, and neutral states defined without relying on vague color descriptions? [Clarity, Spec §US4, Data Model §Directional Result Presentation]

## Requirement Consistency

- [x] CHK013 Do asset enrichment requirements remain consistent with fixed provider hosts, server-only trust, offline import, and repository currency protection? [Consistency, Spec §FR-005–FR-006, QR-001–QR-002]
- [x] CHK014 Does localStorage persistence remain consistent with the prohibition on Cache Storage and portable private-data leakage? [Consistency, Spec §FR-008, QR-003, Out of Scope]
- [x] CHK015 Do top-integrated navigation requirements remain consistent with persistent desktop chrome and the explicit exclusion of mobile layouts? [Consistency, Spec §FR-013, QR-005, QR-007]
- [x] CHK016 Do Portfolio direction requirements consistently reserve directional styling for results rather than prices, quantities, bases, or market values? [Consistency, Spec §FR-011–FR-012]
- [x] CHK017 Do settings success/failure requirements consistently separate persisted authority from draft and conflict states? [Consistency, Spec §US5, FR-017–FR-019]

## Acceptance Criteria Quality

- [x] CHK018 Can the no-repeat-search and at-most-one-quote rule be objectively measured in deterministic acceptance? [Measurability, Spec §SC-001]
- [x] CHK019 Can stable reorder behavior and genuine conflict rejection be measured independently? [Measurability, Spec §SC-002]
- [x] CHK020 Are metadata outcomes measurable for both provider-confirmed and provider-unavailable scenarios? [Measurability, Spec §SC-003]
- [x] CHK021 Are resize, persistence, isolation, reset, and exact 1280×720 layout outcomes quantified? [Measurability, Spec §SC-004–SC-006]
- [x] CHK022 Are non-color financial semantics and collapsed research evidence objectively observable? [Measurability, Spec §SC-007–SC-008]
- [x] CHK023 Is recovered canvas width quantified against the existing 216px rail? [Measurability, Spec §SC-009]
- [x] CHK024 Are browser console, page error, failed local request, external-provider exception, and settings-consumer completion signals explicitly separated? [Measurability, Spec §SC-010–SC-011]

## Scenario and Recovery Coverage

- [x] CHK025 Are primary, alternate, exception, and recovery requirements defined for partial candidates, unavailable providers, and unsafe currency changes? [Coverage, Spec §US1–US2, Edge Cases]
- [x] CHK026 Are rapid repeated reorder and real stale-membership scenarios addressed without false success or silent replay? [Coverage, Spec §FR-004, Edge Cases]
- [x] CHK027 Are storage unavailable, malformed, obsolete, unknown-column, below-minimum, and above-maximum cases addressed? [Coverage, Spec §US3, Edge Cases]
- [x] CHK028 Are long values, pinned-column geometry, and complete-value accessibility covered together? [Coverage, Spec §FR-009–FR-010, Edge Cases]
- [x] CHK029 Are successful, failed, and conflicting preference saves plus import reset/adoption scenarios all documented? [Coverage, Spec §US5]
- [x] CHK030 Are loading, empty, stale, cached, unavailable, destructive-confirmation, dirty-navigation, and browser-history classes included in final acceptance scope? [Coverage, Spec §FR-016, QR-005–QR-006]

## Non-Functional Requirements

- [x] CHK031 Are keyboard semantics, visible focus, announcements, light/dark contrast, and non-color financial meaning required for every new interaction? [Accessibility, Spec §FR-009, FR-011, QR-005]
- [x] CHK032 Are provider-trust, same-origin, bounded-input, local privacy, and presentation-only storage boundaries explicit? [Security, Spec §QR-001–QR-003, QR-007]
- [x] CHK033 Are deterministic offline isolation and the non-gating status of live Yahoo observations documented? [Reliability, Spec §QR-006, Assumptions]
- [x] CHK034 Are performance expectations tied to resize/network behavior and overflow rather than an undefined “fast” or “smooth” claim? [Clarity, Plan §Technical Context]

## Dependencies and Assumptions

- [x] CHK035 Is the single local desktop operator, 1280×720 minimum, and absence of mobile support explicit? [Assumption, Spec §Assumptions, Out of Scope]
- [x] CHK036 Are existing SQLite fields, repository protections, SWR resource sharing, and local browser storage identified as sufficient without a schema or dependency change? [Dependency, Plan §Technical Context, Data Model]
- [x] CHK037 Is preservation of pre-existing worktree changes and the user-started process documented as a delivery constraint rather than a product requirement? [Assumption, Spec §Assumptions, Plan §Constraints]
- [x] CHK038 Are fixture-backed acceptance and operator-data isolation distinguished from optional live-provider observation? [Dependency, Spec §QR-006, Quickstart §Safety Setup]

## Notes

- All 38 requirement-quality checks passed after adding explicit settings-consumer and import-timezone reset requirements. No unresolved ambiguity or conflict remains for task generation.
