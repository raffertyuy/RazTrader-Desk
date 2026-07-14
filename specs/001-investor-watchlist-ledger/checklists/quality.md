# Cross-Domain Requirements Quality Checklist: Investor Trading Watchlist and Portfolio Ledger

**Purpose**: Formal pre-plan review of accounting, import, market-data, security, resilience,
accessibility, portability, and documentation requirements

**Created**: 2026-07-13

**Feature**: [spec.md](../spec.md)

**Audience/Timing**: Author and reviewer at the requirements gate before planning

## Requirement Completeness

- [x] CHK001 Are the allowed product capabilities and explicit non-goals defined, including
      brokerage, advice, cloud, paid-data, and unsupported asset/accounting scope? [Completeness,
      Spec §FR-001–FR-003, §Out of Scope]
- [x] CHK002 Are all first-class user journeys represented with independently testable value,
      priority, and acceptance scenarios? [Completeness, Spec §User Scenarios & Testing]
- [x] CHK003 Are supported asset classes, identity metadata, aliases, ambiguity handling, and
      canonical uniqueness requirements specified together? [Completeness, Spec §FR-007–FR-011]
- [x] CHK004 Are market-data capabilities, source limitations, timestamps, session labels,
      missing values, refresh, caching, and failure behavior all documented? [Completeness, Spec
      §FR-013–FR-020]
- [x] CHK005 Are chart interactions, ranges, indicators, sufficient-history rules, metrics,
      dividends, targets, earnings, and news requirements complete? [Completeness, Spec §FR-021–FR-027]
- [x] CHK006 Are the event fields, operations, ordering, recomputation, fees, snapshots,
      oversells, and current-position projections all covered? [Completeness, Spec §FR-029–FR-040]
- [x] CHK007 Are CSV schema, parser behavior, field semantics, limits, preview, offline
      enrichment, transactionality, modes, provenance, fixture, and re-import requirements all
      defined? [Completeness, Spec §FR-041–FR-056, §QR-005]
- [x] CHK008 Are native/base-currency, direct/inverse FX, stale/missing-rate, and incomplete
      aggregate requirements defined without historical-FX ambiguity? [Completeness, Spec
      §FR-057–FR-059, §Assumptions]
- [x] CHK009 Are backup scope, versioning, limits, replacement confirmation, validation,
      rollback, and local AI read-only context requirements defined? [Completeness, Spec
      §FR-063–FR-067, §QR-005]

## Requirement Clarity

- [x] CHK010 Is weighted-average inventory behavior stated clearly enough to distinguish buys,
      sells, snapshots, fees, realized results, and unrealized results? [Clarity, Spec §FR-032–FR-039]
- [x] CHK011 Is `current position` unambiguously defined for safe import, including closed
      historical positions? [Clarity, Spec §FR-051]
- [x] CHK012 Are accepted import dates, timezone interpretation, common blank-date timestamp,
      and UTC normalization explicit? [Clarity, Spec §FR-045, §Assumptions]
- [x] CHK013 Are provider freshness terms tied to source/retrieval timestamps and distinct
      delayed, cached, stale, unavailable, and not-applicable states? [Clarity, Spec §FR-020]
- [x] CHK014 Is extended-session comparison separated from regular daily change and are
      Singapore and forex exceptions explicit? [Clarity, Spec §FR-014–FR-015]
- [x] CHK015 Is the safe rich-text boundary clear enough to distinguish allowed Markdown from
      executable raw HTML and unsafe URLs? [Clarity, Spec §FR-060, §QR-006, §Assumptions]
- [x] CHK016 Is offline scope explicit about the running local server and the prohibition on
      service-worker caching of sensitive portfolio responses? [Clarity, Spec §FR-069, §Assumptions]
- [x] CHK017 Are restore semantics clearly replacement-based rather than an implicit merge?
      [Clarity, Spec §FR-064–FR-065, §Assumptions]

## Requirement Consistency

- [x] CHK018 Do sample-import counts and basis amounts agree across stories, functional
      requirements, success criteria, and traceability? [Consistency, Spec §US4, §FR-053–FR-056,
      §SC-007–SC-008]
- [x] CHK019 Do snapshot/reset statements consistently preserve history and actual realized
      results while avoiding artificial trades and cash flows? [Consistency, Spec §US3, §FR-031–FR-039]
- [x] CHK020 Are watchlist idempotency and portfolio-history preservation consistent across
      manual creation, import, aliases, and removal? [Consistency, Spec §US1, §FR-011–FR-012,
      §FR-040, §FR-054]
- [x] CHK021 Are local-only operation, optional provider access, offline behavior, optional LAN
      mode, and future-hosting exclusions mutually consistent? [Consistency, Spec §FR-002,
      §FR-019, §FR-069–FR-071, §Assumptions]
- [x] CHK022 Are user-entered, provider-sourced, calculated, analyst, personal-target, and AI
      content classifications used consistently? [Consistency, Spec §FR-020, §FR-025–FR-027,
      §FR-060–FR-067]
- [x] CHK023 Are input limits and maximum-scale performance criteria consistent for CSV and
      JSON workflows? [Consistency, Spec §QR-005, §SC-017]

## Acceptance Criteria Quality

- [x] CHK024 Can the required accounting sequence be measured at every named quantity, basis,
      average, realized result, and unrealized result? [Measurability, Spec §US3, §SC-005]
- [x] CHK025 Can exact sample import, safe re-import, reset import, and invalid-row rollback be
      objectively evaluated without live provider access? [Measurability, Spec §US4, §SC-007–SC-008]
- [x] CHK026 Can no-mixed-currency behavior be objectively evaluated for valid, inverse, stale,
      and missing FX data? [Measurability, Spec §US5, §FR-058–FR-059, §SC-009]
- [x] CHK027 Are refresh ceilings, hidden-page behavior, input scale, preview time, confirmation
      time, and fresh-setup time quantified? [Measurability, Spec §QR-009–QR-010, §SC-017]
- [x] CHK028 Are mobile viewport, overflow, keyboard, focus, contrast, touch, themes, and offline
      shell outcomes objectively reviewable? [Measurability, Spec §US8, §QR-007–QR-008, §SC-013]
- [x] CHK029 Are final quality and security completion signals explicit about required test
      layers, build, documentation, and unresolved severity? [Acceptance Criteria, Spec
      §QR-011–QR-014, §SC-014–SC-016]

## Scenario and Edge-Case Coverage

- [x] CHK030 Are primary, alternate, exception, recovery, and degraded flows covered for each
      state-changing workflow? [Coverage, Spec §US3–US7, §Edge Cases]
- [x] CHK031 Are provider timeout, throttle, partial data, response age, duplicate requests,
      outage, cache fallback, and recovery requirements represented? [Coverage, Spec §FR-017–FR-020,
      §Edge Cases]
- [x] CHK032 Are invalid, duplicate, same-time, backdated, and overselling ledger sequences
      addressed with atomic failure and deterministic recomputation? [Coverage, Spec §FR-032–FR-039,
      §Edge Cases]
- [x] CHK033 Are BOM, quoted commas/newlines, line endings, headers, formulas, excessive input,
      duplicates, invalid dates, and unavailable enrichment covered for CSV? [Coverage, Spec
      §FR-041–FR-056, §Edge Cases]
- [x] CHK034 Are database absence, locking, corruption, migration, backup interruption,
      incompatible version, and non-empty restore cases acknowledged? [Coverage, Spec §Edge Cases,
      §FR-063–FR-065]
- [x] CHK035 Are service-worker update timing, offline shell, cached fallback, and sensitive
      response exclusions addressed? [Coverage, Spec §US8, §FR-068–FR-069, §Edge Cases]

## Non-Functional Requirements

- [x] CHK036 Are validation, parameterization, sanitization, URL allowlisting, origin checks,
      safe errors, secret handling, and version-control exclusions specified? [Security, Spec
      §QR-003–QR-006, §QR-013]
- [x] CHK037 Is the single-user threat boundary explicit about OS-level file protection,
      absent application login, optional unauthenticated LAN access, and future hosted controls?
      [Security, Assumption, Spec §FR-070–FR-071, §Assumptions]
- [x] CHK038 Are decimal precision, display rounding, stable ordering, transactions, and
      deterministic fixtures specified as integrity/reliability requirements? [Reliability, Spec
      §FR-029–FR-039, §QR-001–QR-002]
- [x] CHK039 Are accessibility requirements broad enough to cover semantic naming, keyboard,
      focus, contrast, non-color status, touch targets, responsive dialogs, and charts? [Accessibility,
      Spec §US8, §QR-007–QR-008]
- [x] CHK040 Are documentation audiences, exact command verification, local data, Yahoo/PWA/LAN
      limitations, regression evidence, and future-hosting boundaries defined? [Documentation,
      Spec §QR-010, §QR-014, §FR-070–FR-071, §SC-014]

## Dependencies & Assumptions

- [x] CHK041 Is the unofficial zero-cost provider dependency documented together with missing,
      delayed, rate-limited, and changing-data behavior? [Dependency, Spec §FR-016–FR-020]
- [x] CHK042 Are assumptions for local trust, retention, timezone, fees, restore, adjusted
      history, Markdown, limits, serialization, and future hosting explicit and non-conflicting?
      [Assumption, Spec §Assumptions]
- [x] CHK043 Are jurisdiction-specific compliance, certification, tax, and retention claims
      explicitly bounded? [Assumption, Spec §Out of Scope, §Assumptions]

## Notes

- All 43 requirements-quality checks passed after the 2026-07-13 clarification audit.
- This checklist evaluates the written requirements only; implementation evidence belongs to
  tasks, automated tests, browser regression, and the final reconciliation.
- Checklist depth: formal release gate. Focus: accounting/import integrity, market-data
  resilience, security/privacy, accessible PWA UX, portability, and documentation.
