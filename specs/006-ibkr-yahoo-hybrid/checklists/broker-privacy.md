# Broker Privacy Requirements Checklist: IBKR and Yahoo Hybrid Market Data

**Purpose**: Review whether the broker-session, privacy, and local-verification requirements are
complete and internally consistent before an authenticated local-Gateway observation.
**Created**: 2026-07-19
**Feature**: [spec.md](../spec.md)

**Note**: This checklist evaluates the written requirements, not the implementation.

## Requirement Completeness

- [x] CHK001 Are the permitted broker capabilities and prohibited account/trading capabilities enumerated for the first milestone? [Completeness, Spec §Clarifications, FR-015, Out of Scope]
- [x] CHK002 Are fallback requirements defined for gateway absence, login failure, entitlement failure, dual-provider failure, and stale data? [Completeness, Spec §US1, FR-003, FR-012, QR-005]
- [x] CHK003 Are the operator prerequisites for an authenticated local-Gateway smoke documented
      separately from deterministic completion? [Completeness, Spec §US2 Independent Test, FR-014,
      SC-009, Assumptions]
- [x] CHK004 Are LAN-mode requirements explicit about whether broker connectivity is permitted while the application is exposed beyond loopback? [Coverage, Spec §Out of Scope]

## Requirement Clarity

- [x] CHK005 Does QR-002 distinguish receiving a raw account identifier transiently from persisting, logging, returning, or exporting one, or explicitly prohibit all five with a vendor-compatible alternative? [Ambiguity, Spec §QR-002]
- [x] CHK006 Is “read-only” constrained by an endpoint/capability allowlist rather than inferred only from HTTP method names? [Clarity, Spec §FR-006, QR-003, SC-003]
- [x] CHK007 Are the accepted meanings of “live,” “delayed,” “frozen,” “stale,” and “unavailable” traceable to measurable provenance outcomes? [Clarity, Spec §US2, SC-005, QR-005]

## Requirement Consistency

- [x] CHK008 Is the plan’s prohibition on all account endpoints consistent with the Client Portal API prerequisite for market-data snapshots, or is a reviewed exception/alternative explicitly defined? [Conflict, Plan §IBKR gateway client, Spec §QR-002]
- [x] CHK009 Are strict `ibkr` behavior, hybrid fallback behavior, and Yahoo-only research behavior consistent across the clarifications, functional requirements, and success criteria? [Consistency, Spec §Clarifications, FR-002–FR-003, SC-001–SC-002]
- [x] CHK010 Are local-first startup and optional live validation consistently separated so an unavailable broker can never block normal use or deterministic completion? [Consistency, Spec §US1, QR-001, FR-013–FR-014, SC-009]

## Acceptance Criteria Quality

- [x] CHK011 Can provider identity, fallback reason, stale provenance, pacing, concurrency, and response bounds each be objectively measured? [Measurability, Spec §SC-002, SC-005–SC-008]
- [x] CHK012 Does the specification define an objectively reviewable live-smoke success condition that remains valid when entitlements legitimately produce delayed or unavailable data? [Gap, Spec §US2 Independent Test, SC-005, SC-013, Assumptions]

## Dependencies & Assumptions

- [x] CHK013 Are the local Gateway, Java, interactive login, two-factor authentication, acknowledgement, and subscription assumptions identified without making them normal runtime dependencies? [Dependency, Spec §Assumptions, QR-001, QR-008]
- [x] CHK014 Is the vendor bootstrap/session dependency documented with its privacy impact and a named decision owner before live validation is authorized? [Dependency, Spec §Local verification 2026-07-19, Plan §Product-owner decision]

## Identifier Quarantine and Local Ownership

- [x] CHK015 Are the exact method/path pairs and discard-only response semantics specified for
      both market-data preflight and keepalive, with no generic account operation? [Clarity, Spec
      §FR-004, FR-007, QR-002; Contract §Fixed upstream operations]
- [x] CHK016 Are sibling account, position, balance, portfolio, execution, Flex, and trading
      endpoint families explicitly default-denied? [Completeness, Spec §FR-015, Out of Scope; Contract
      §Default-denied families]
- [x] CHK017 Are local watchlist membership, ordering, ledger events, and portfolio quantities
      explicitly protected from broker-driven creation, removal, reconciliation, or mutation?
      [Consistency, Spec §FR-015–FR-016, SC-012]
- [x] CHK018 Is identifier non-propagation defined across application services, diagnostics,
      errors, cache, SQLite, logs, backups, exports, browser responses, and AI context? [Coverage, Spec
      §QR-002, SC-004; Contract §Application-facing contract]
- [x] CHK019 Is live-observation success measurable without requiring every instrument to have a
      paid entitlement and without permitting fixture output to appear live? [Acceptance Criteria,
      Spec §SC-005, SC-009, SC-013]
- [x] CHK020 Is the local-network boundary explicit for both RazTrader and the separately operated
      Gateway, including no LAN/public broker reads? [Coverage, Spec §Edge Cases, Out of Scope, QR-003]
- [x] CHK021 Is authentication status quarantined to allowlisted booleans with locally authored
      messages while MAC/server metadata, arbitrary text, and unknown fields are discarded? [Privacy,
      Spec §QR-002; Contract §Fixed upstream operations]
- [x] CHK022 Are response-size, timeout, pacing, keepalive cadence, bootstrap lifetime, and retry
      bounds objectively measurable? [Measurability, Contract §Measurable transport limits]
- [x] CHK023 Is exact automatic binding limited to one uniquely discovered and independently
      detail-verified contract, with ambiguous/mismatched results left unbound? [Clarity, Spec §FR-010]
- [x] CHK024 Does deterministic evidence snapshot watchlist, ledger, portfolio projection, and
      accounting state before and after broker market-data refresh? [Coverage, Spec §FR-016, SC-012;
      Tasks §T056]
- [x] CHK025 Must live observation stop unless the separate Gateway listener is loopback-only, its
      own IP allowlist contains only loopback, or it is protected by an inbound port-5000 firewall
      block? [Operational Security, Quickstart §Preconditions; Tasks §T054]

## Notes

- All requirement-quality items are resolved for authenticated market-data implementation. This
  checklist does not replace deterministic endpoint, non-mutation, privacy, and live-observation
  evidence.
