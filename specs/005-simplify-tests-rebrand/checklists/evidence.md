# Requirements Quality Checklist: Lean Evidence and Compatible Branding

**Purpose**: Validate that test-pruning, branding, and compatibility requirements are complete and reviewable
**Created**: 2026-07-14
**Feature**: [spec.md](../spec.md)

## Requirement Completeness

- [x] CHK001 Are all financial, data-replacement, migration, provider-trust, and request-security groups that require retained evidence enumerated? [Completeness, Spec §FR-002]
- [x] CHK002 Are the removable presentation, visual, engine, viewport, navigation, and performance categories explicitly bounded? [Completeness, Spec §FR-001]
- [x] CHK003 Are the retained major browser journeys enumerated rather than described only as "core" or "important"? [Completeness, Spec §FR-003]
- [x] CHK004 Are configuration, command, helper, snapshot, and documentation cleanup requirements included alongside test-file deletion? [Completeness, Spec §FR-005]
- [x] CHK005 Are current display-name surfaces and package identity both covered by the rename requirements? [Completeness, Spec §FR-006–FR-007]
- [x] CHK006 Are compatibility-sensitive identifiers and historical/legacy exceptions enumerated? [Completeness, Spec §FR-008–FR-009]
- [x] CHK007 Is the post-feature publication boundary explicit enough to prevent feature artifacts from claiming their own commit hash or push state? [Completeness, Spec §Out of Scope]

## Requirement Clarity

- [x] CHK008 Is the phrase "big/important features" converted into an objective protected-invariant and major-journey boundary? [Clarity, Spec §Assumptions]
- [x] CHK009 Is the exact display spelling `RazTrader Desk` distinguished from the package identifier `raztrader-desk`? [Clarity, Spec §FR-006–FR-007]
- [x] CHK010 Is test simplification distinguished from weakening production behavior or changing dependencies? [Clarity, Spec §Out of Scope]
- [x] CHK011 Is external publication clearly distinguished from test/rebrand application behavior? [Clarity, Spec §Out of Scope]

## Consistency and Risk

- [x] CHK012 Do numeric suite limits remain subordinate to the requirement that every protected invariant keep an owner? [Consistency, Spec §SC-001–SC-003]
- [x] CHK013 Does reduced browser breadth remain consistent with the unchanged desktop accessibility requirement through an explicit residual-risk statement? [Consistency, Spec §Edge Cases, Assumptions]
- [x] CHK014 Does the visible rename remain consistent with unchanged data portability and legacy cleanup contracts? [Consistency, Spec §FR-006–FR-009]
- [x] CHK015 Does the requirement set avoid self-referential final-commit or post-push evidence while preserving a clear publication handoff? [Consistency, Spec §Out of Scope]

## Acceptance Criteria Quality

- [x] CHK016 Can deterministic file/case reduction be measured against a recorded baseline and hard maximum? [Measurability, Spec §SC-001]
- [x] CHK017 Can browser-project, case, and visual-snapshot reduction be measured independently? [Measurability, Spec §SC-002]
- [x] CHK018 Can active branding and compatibility preservation be assessed through separate exact-literal inventories? [Measurability, Spec §SC-005–SC-006]
- [x] CHK019 Can dependency stability be assessed independently from the test-deletion and rebrand outcomes? [Measurability, Spec §QR-004]
- [x] CHK020 Can feature completion be established before the external publishing workflow begins? [Measurability, Spec §SC-004–SC-006]

## Notes

- Standard-depth reviewer checklist; all 20 requirement-quality items pass before task generation.
