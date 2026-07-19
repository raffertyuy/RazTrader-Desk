# Broker Privacy Requirements Checklist: IBKR and Yahoo Hybrid Market Data

**Purpose**: Review whether the broker-session, privacy, and local-verification requirements are complete and internally consistent before live paper-account validation.
**Created**: 2026-07-19
**Feature**: [spec.md](../spec.md)

**Note**: This checklist evaluates the written requirements, not the implementation.

## Requirement Completeness

- [x] CHK001 Are the permitted broker capabilities and prohibited account/trading capabilities enumerated for the first milestone? [Completeness, Spec §Clarifications, FR-015, Out of Scope]
- [x] CHK002 Are fallback requirements defined for gateway absence, login failure, entitlement failure, dual-provider failure, and stale data? [Completeness, Spec §US1, FR-003, FR-012, QR-005]
- [x] CHK003 Are the operator prerequisites for a live paper-account smoke documented separately from deterministic completion? [Completeness, Spec §US2 Independent Test, FR-014, SC-009, Assumptions]
- [x] CHK004 Are LAN-mode requirements explicit about whether broker connectivity is permitted while the application is exposed beyond loopback? [Coverage, Spec §Out of Scope]

## Requirement Clarity

- [ ] CHK005 Does QR-002 distinguish receiving a raw account identifier transiently from persisting, logging, returning, or exporting one, or explicitly prohibit all five with a vendor-compatible alternative? [Ambiguity, Spec §QR-002]
- [x] CHK006 Is “read-only” constrained by an endpoint/capability allowlist rather than inferred only from HTTP method names? [Clarity, Spec §FR-006, QR-003, SC-003]
- [x] CHK007 Are the accepted meanings of “live,” “delayed,” “frozen,” “stale,” and “unavailable” traceable to measurable provenance outcomes? [Clarity, Spec §US2, SC-005, QR-005]

## Requirement Consistency

- [ ] CHK008 Is the plan’s prohibition on all account endpoints consistent with the Client Portal API prerequisite for market-data snapshots, or is a reviewed exception/alternative explicitly defined? [Conflict, Plan §IBKR gateway client, Spec §QR-002]
- [x] CHK009 Are strict `ibkr` behavior, hybrid fallback behavior, and Yahoo-only research behavior consistent across the clarifications, functional requirements, and success criteria? [Consistency, Spec §Clarifications, FR-002–FR-003, SC-001–SC-002]
- [x] CHK010 Are local-first startup and optional live validation consistently separated so an unavailable broker can never block normal use or deterministic completion? [Consistency, Spec §US1, QR-001, FR-013–FR-014, SC-009]

## Acceptance Criteria Quality

- [x] CHK011 Can provider identity, fallback reason, stale provenance, pacing, concurrency, and response bounds each be objectively measured? [Measurability, Spec §SC-002, SC-005–SC-008]
- [ ] CHK012 Does the specification define an objectively reviewable live-smoke success condition that remains valid when entitlements legitimately produce delayed or unavailable data? [Gap, Spec §US2 Independent Test, SC-005, Assumptions]

## Dependencies & Assumptions

- [x] CHK013 Are the local Gateway, Java, interactive login, two-factor authentication, acknowledgement, and subscription assumptions identified without making them normal runtime dependencies? [Dependency, Spec §Assumptions, QR-001, QR-008]
- [x] CHK014 Is the vendor bootstrap/session dependency documented with its privacy impact and a named decision owner before live validation is authorized? [Dependency, Spec §Local verification 2026-07-19, Plan §Current implementation hold]

## Notes

- Unchecked items require a specification/governance decision before authenticated market-data validation. They do not block deterministic hybrid fallback or local application startup evidence.
