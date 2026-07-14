# Desktop UX Requirements Checklist: Desktop Investor Workspace Redesign

**Purpose**: Formal reviewer gate for the completeness, clarity, consistency, and measurability
of the desktop-only redesign requirements

**Created**: 2026-07-14

**Feature**: [spec.md](../spec.md)

**Note**: This checklist evaluates requirements writing, not implementation behavior.

## Requirement Completeness

- [x] CHK001 Are the supported and unsupported viewport boundaries explicitly defined, including the below-minimum outcome? [Completeness, Spec §FR-002–FR-003]
- [x] CHK002 Are all persistent shell regions and their responsibilities documented without adding an unstated primary destination? [Completeness, Spec §FR-004–FR-005]
- [x] CHK003 Are addressable selection, reload, direct-link, Back, and Forward requirements defined together with mutation-safety constraints? [Completeness, Spec §FR-006–FR-007]
- [x] CHK004 Are requirements present for both minimum-width overflow and intentional use of wider displays? [Completeness, Spec §FR-008, §SC-001]
- [x] CHK005 Are every required Watchlist comparison field and management action specified? [Completeness, Spec §FR-009–FR-010]
- [x] CHK006 Are every required asset-research region, control family, text alternative, and degraded state specified? [Completeness, Spec §FR-012–FR-014]
- [x] CHK007 Are portfolio summary authority, FX completeness, position comparison fields, ledger audit, planning, and analyst distinction all documented? [Completeness, Spec §FR-015–FR-021]
- [x] CHK008 Are source, preview, confirmation, result, drift, rollback, and provenance requirements complete for the dedicated import workspace? [Completeness, Spec §FR-022–FR-024]
- [x] CHK009 Are backup/restore, preferences, and read-only AI-context surfaces included in redesign and regression scope? [Completeness, Spec §FR-025–FR-027]
- [x] CHK010 Are the complete PWA removal surface and legacy migration boundary specified, including features that must no longer exist? [Completeness, Spec §FR-032–FR-034]

## Requirement Clarity

- [x] CHK011 Is “desktop-only” quantified rather than left as a subjective styling direction? [Clarity, Spec §FR-002–FR-003]
- [x] CHK012 Is “from scratch” bounded to presentation and interaction architecture without implying replacement of domain or data contracts? [Clarity, Spec §FR-001, §FR-019, §Out of Scope]
- [x] CHK013 Is the permitted difference between page-level overflow and labeled inner-grid scrolling unambiguous? [Clarity, Spec §FR-008, §Assumptions]
- [x] CHK014 Are “dense” Watchlist and Portfolio layouts quantified by simultaneous row visibility at a named viewport and zoom? [Clarity, Spec §FR-011, §FR-016]
- [x] CHK015 Is native-currency authority clearly distinguished from the visual prominence of converted totals? [Clarity, Spec §FR-015, §SC-007]
- [x] CHK016 Is the presentation’s prohibition on authoritative financial arithmetic and editable balances explicit? [Clarity, Spec §FR-019–FR-020]
- [x] CHK017 Is provider-offline behavior distinguished from browser/server-unreachable behavior after offline-shell removal? [Clarity, Spec §FR-031–FR-032, §Assumptions]
- [x] CHK018 Is the legacy worker/cache cleanup target narrow enough to prevent interpretation as broad origin-storage deletion? [Clarity, Spec §FR-033, §QR-007]

## Requirement Consistency

- [x] CHK019 Do persistent navigation and dedicated import requirements preserve Watchlist/Portfolio as the only primary destinations? [Consistency, Spec §FR-004–FR-005, §FR-022]
- [x] CHK020 Do desktop density requirements remain consistent with keyboard, screen-reader, contrast, and focus requirements? [Consistency, Spec §FR-009–FR-018, §FR-028–FR-029]
- [x] CHK021 Are light, dark, and system theme requirements consistent across visual, accessibility, chart, and comparison evidence? [Consistency, Spec §FR-029, §QR-002, §QR-004]
- [x] CHK022 Are provider provenance and missing-data requirements consistent across Watchlist, research, Portfolio, outage, and success criteria? [Consistency, Spec §FR-009, §FR-014–FR-016, §FR-030–FR-031]
- [x] CHK023 Do PWA-removal requirements preserve local-first SQLite/provider fallback without retaining browser-cache fallback? [Consistency, Spec §FR-031–FR-034]
- [x] CHK024 Are preserved financial/import/backup behaviors consistent with the explicit no-new-product-scope boundary? [Consistency, Spec §FR-019–FR-027, §FR-035, §Out of Scope]

## Acceptance Criteria Quality

- [x] CHK025 Can viewport support and overflow be objectively evaluated at every named size? [Measurability, Spec §QR-001, §SC-001]
- [x] CHK026 Can information density be objectively evaluated without relying on subjective visual taste? [Measurability, Spec §SC-002]
- [x] CHK027 Can history restoration be evaluated for valid, invalid, deleted, and mutation-bearing contexts? [Measurability, Spec §US1, §Edge Cases, §SC-003]
- [x] CHK028 Can asset research completeness and unavailable/not-applicable outcomes be evaluated from deterministic data? [Measurability, Spec §SC-004]
- [x] CHK029 Are accounting, mixed-currency, and import preservation criteria exact enough to detect a behavioral regression? [Measurability, Spec §SC-005, §SC-007–SC-008]
- [x] CHK030 Can accessibility success be evaluated across action classes, themes, and supported browser engines? [Measurability, Spec §QR-004–QR-005, §SC-006]
- [x] CHK031 Can absence and cleanup of PWA state be measured while proving unrelated state survives? [Measurability, Spec §SC-010]
- [x] CHK032 Are responsiveness and initial-usability performance targets quantified for the supported local scale? [Measurability, Spec §QR-003, §SC-012]

## Scenario and Edge-Case Coverage

- [x] CHK033 Are empty, loading, partial, error, stale, unavailable, and not-applicable states covered for every asynchronous desktop region? [Coverage, Spec §US2, §FR-014, §FR-030]
- [x] CHK034 Are long values, large row/event/import counts, and constrained table space addressed without reviving mobile card reflow? [Coverage, Spec §Edge Cases, §FR-003, §FR-008]
- [x] CHK035 Are unsaved navigation, version conflict, oversell, reset, delete, restore, preview drift, and rollback recovery cases represented? [Coverage, Spec §US3–US4, §Edge Cases]
- [x] CHK036 Are below-minimum transitions while an overlay or import workflow is open addressed? [Coverage, Spec §Edge Cases]
- [x] CHK037 Are legacy workers in active, waiting, redundant, unavailable-API, and mixed unrelated-state conditions acknowledged? [Coverage, Spec §Edge Cases, §QR-007]
- [x] CHK038 Is the inability to remove operating-system PWA shortcuts bounded as an explicit non-goal with user guidance? [Coverage, Spec §Edge Cases, §Out of Scope]

## Non-Functional Requirements

- [x] CHK039 Are semantic naming, logical focus, focus return, AA contrast, reduced motion, and non-color status requirements complete for desktop controls? [Accessibility, Spec §FR-028–FR-029, §QR-004–QR-005]
- [x] CHK040 Are cross-browser functional coverage and deterministic primary-screen visual comparison requirements explicit? [Quality, Spec §QR-001–QR-002]
- [x] CHK041 Are client-boundary security requirements retained despite the presentation rewrite? [Security, Spec §QR-006, §FR-035]
- [x] CHK042 Are legacy cleanup idempotency, scoping, API-unavailable behavior, and private-storage exclusions specified? [Security, Spec §QR-007]
- [x] CHK043 Are deterministic provider fixtures, full source/browser/build/security gates, and optional live observation clearly separated? [Quality, Spec §QR-008–QR-009]
- [x] CHK044 Are documentation synchronization and preservation of historical `001` evidence both required? [Documentation, Spec §QR-010]

## Dependencies & Assumptions

- [x] CHK045 Is the target user’s desktop equipment and minimum viewport assumption documented without weakening assistive-technology support? [Assumption, Spec §Assumptions]
- [x] CHK046 Is the utilitarian research-workstation visual direction concrete enough for planning while remaining subordinate to measurable behavior? [Assumption, Spec §Assumptions]
- [x] CHK047 Is the decision not to add a dashboard explicit and consistent with preserving two primary destinations? [Assumption, Spec §Assumptions]
- [x] CHK048 Is the assumption that existing domain/API/data contracts are sufficient stated and bounded? [Dependency, Spec §Assumptions, §Out of Scope]
- [x] CHK049 Is the one-release nature of legacy cleanup documented as an assumption requiring a future scoped removal? [Assumption, Spec §Assumptions]

## Notes

- All 49 desktop-UX requirements-quality checks passed on 2026-07-14.
- CHK027, CHK032, CHK033, CHK035–CHK037, and CHK042 were re-reviewed after the specification
  made invalid-route replacement, measurable interaction latency, all-region async states,
  dirty/conflict recovery, viewport transitions, and exact legacy-worker matching normative;
  [the interaction contract](../contracts/desktop-workspace.md) records the implementation-level
  evidence boundary.
- Depth: formal release gate. Audience: feature author and reviewer before planning.
- Focus: desktop information architecture and density, accessibility, preserved financial/data
  behavior, degraded provider operation, and bounded PWA retirement.
- This checklist does not test implementation. Passing evidence for code and browser behavior
  belongs in tasks, automated suites, visual review, and final verification.
