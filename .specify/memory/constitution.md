<!--
Sync Impact Report
- Version change: 3.0.0 -> 3.0.1
- Project identity: Raz Trader Watchlist -> RazTrader Desk
- Modified principles: none (non-semantic product naming amendment only)
- Added sections: none; micro, focused, and full delivery profiles are defined in the existing
  workflow section.
- Removed requirements: none.
- Templates:
  - ✅ .specify/templates/plan-template.md (reviewed; no naming dependency)
  - ✅ .specify/templates/spec-template.md (reviewed; no naming dependency)
  - ✅ .specify/templates/tasks-template.md (reviewed; no naming dependency)
- Runtime guidance reviewed:
  - ✅ AGENTS.md, README.md, and current docs are reconciled by feature 005
  - ✅ docs/initial_agents.md (explicitly labeled historical, not current guidance)
  - ✅ .specify/extensions.yml (optional broad-worktree auto-commit hooks disabled)
  - ✅ .specify/workflows/speckit/workflow.yml (documented as an unused vendor example)
  - ✅ .specify/scripts/powershell/setup-plan.ps1 (reruns preserve an existing plan)
- Active feature impact:
  - ✅ specs/005-simplify-tests-rebrand reconciles current branding and test policy.
  - ✅ specs/001 through specs/004 remain historical evidence.
- Deferred items: none.
-->

# RazTrader Desk Constitution

## Core Principles

### I. Accounting Correctness and Data Integrity

Portfolio quantities, cost basis, realized profit or loss, unrealized profit or loss,
currency conversion, and snapshots MUST be computed deterministically from validated,
ordered ledger events using decimal-safe arithmetic. Weighted-average accounting and
snapshot semantics MUST have one domain-layer implementation and MUST NOT be duplicated
in UI, persistence, or provider code. A snapshot establishes inventory without creating a
trade, cash flow, or realized result; historical records remain auditable. Currency totals
MUST NOT combine unlike currencies without a sourced conversion rate and timestamp.

Rationale: incorrect or ambiguous financial calculations can lead the user to make harmful
decisions even though the product is informational only.

### II. Local-First, Zero-Cost Operation

The complete application MUST run for one user on a local machine with SQLite and no paid
service, cloud account, brokerage connection, or external authentication. Yahoo Finance is
an unofficial, zero-cost market-data source and MUST remain optional to startup: cached and
user-entered data MUST remain useful when it is delayed, unavailable, or rate-limited.
Cloudflare, Supabase, OAuth, and other hosted infrastructure MAY be documented as future
options but MUST NOT become local runtime requirements. The application MUST NOT execute,
submit, or simulate brokerage orders.

Rationale: the product's defining operating model is private, inexpensive, and useful
without reliable third-party connectivity.

### III. Explicit Architectural Boundaries

Market-provider access, provider normalization, caching, persistence, portfolio accounting,
bulk-import validation, currency conversion, application services, transport handlers, and
UI rendering MUST remain separate concerns with typed contracts. Provider calls MUST execute
server-side behind a `MarketDataProvider` boundary. Persistence MUST be accessed through a
repository interface so domain logic is not coupled to SQLite. Provider response shapes and
database records MUST NOT leak into domain calculations or client components. Portable IDs,
UTC timestamps, migrations, and versioned data contracts are required.

Rationale: explicit boundaries keep accounting testable, make unreliable integrations
replaceable, and preserve a credible path from local SQLite to future hosted persistence.

### IV. Security and Privacy by Default

All external, user-entered, CSV, JSON, and route input MUST be validated with explicit size,
row, column, and field limits. SQL MUST be parameterized. Rich notes, news, links, and third-
party content MUST be sanitized or rendered as text, and outbound links MUST use safe schemes
and isolation attributes. Server-side requests MUST be built from validated symbols and an
allowlist of known provider hosts; arbitrary URL fetching is forbidden. State-changing HTTP
requests MUST enforce same-origin protections. Secrets, local paths, stack traces, portfolio
notes, databases, caches, and browser artifacts MUST NOT be exposed, logged, or committed.
The application MUST NOT register or depend on a service worker, web-app manifest, browser
installation flow, background sync, or Cache Storage. A release that removes a previously
registered worker MUST safely unregister only the application's legacy worker and delete only
its namespaced public caches. LAN access MUST be opt-in and accompanied by an
unauthenticated-network warning.

Rationale: local-only operation reduces exposure but does not remove browser, import,
dependency, network, or accidental-disclosure risks.

### V. Risk-Proportionate, Evidence-Based Delivery

Delivery effort and verification MUST be proportional to semantic risk and affected boundaries.
Financial calculations, ledger projection, imports, migrations, backup/restore, provider trust,
and security or privacy boundaries MUST have deterministic automated regression evidence at the
appropriate unit, integration, contract, or end-to-end layer. A defect in durable logic SHOULD
begin with a test that reproduces the failure. Documentation, instruction, formatting, and trivial
declarative changes MAY use focused static checks or a direct smoke when no durable logic or
protected boundary changes.

Normal tests MUST use deterministic provider fixtures and MUST NOT require live Yahoo access.
During development, the smallest affected test set SHOULD run first. Full release evidence MUST
include formatting, linting, strict type checking, deterministic tests, a production build,
security review, and applicable browser regression, but the same suite or build MUST NOT be rerun
through overlapping commands solely for ceremony. A task is complete when the evidence required
by its selected delivery profile passes.

Rationale: financial and security failures need strong repeatable evidence, while indiscriminate
artifacts and duplicate test runs slow feedback without improving confidence.

### VI. Accessible, Honest, and Desktop-Optimized UX

Primary workflows MUST be designed as a dense desktop workspace for current desktop browsers
at a supported viewport of at least 1280 by 720 CSS pixels. Mobile, tablet, touch-first,
narrow-viewport reflow, and PWA installation are explicitly unsupported. The interface MUST
use desktop space intentionally with persistent navigation, information-rich tables and panels,
and clear master-detail relationships; it MUST NOT merely stretch a card-based mobile layout.
Primary workflows MUST remain keyboard accessible and usable in light, dark, and system themes
with persistent preference, visible focus, adequate contrast, and non-color-only financial
indicators. The UI MUST provide explicit loading, empty, error, provider-offline, stale, cached,
unavailable, and destructive-confirmation states. Market values MUST show source, timestamp,
session, and freshness; missing data MUST be shown as unavailable or not applicable rather than
fabricated or replaced with zero. User-authored, provider-sourced, calculated, and AI-generated
content MUST be visually distinguishable, and the product MUST display a financial-data and
AI-content disclaimer. Below the supported viewport, the product MUST present an honest desktop-
requirement notice rather than claim or approximate mobile usability.

Rationale: the product is a private analytical workstation. Desktop information density,
transparent provenance, and inclusive keyboard interaction are correctness requirements, while
mobile/PWA compromises would work against the intended workflow.

## Product and Technology Constraints

- The supported product scope includes US stocks and ETFs, Singapore-listed stocks and ETFs,
  and forex pairs; symbol ambiguity MUST be resolved through user-selectable search results.
- The baseline is a strict TypeScript web application using the Next.js App Router, React,
  accessible components, Tailwind CSS, SQLite with typed migrations, runtime validation, an
  RFC 4180-capable CSV parser, a capable open-source financial chart, Vitest, and Playwright,
  unless repository evidence establishes a compatible existing stack.
- Recurring market-data API cost MUST remain exactly zero. Yahoo limitations, delays,
  rate-limits, unofficial status, caching, and fallback behavior MUST be documented honestly.
- Position import MUST be atomic, previewed, provenance-tracked, safe to re-import, and based
  on `POSITION_SNAPSHOT` events rather than artificial buys or sells.
- The app MUST provide versioned, transactional JSON backup and restore plus a read-only,
  machine-readable local AI context that omits secrets and cannot mutate the ledger.
- The normal UI MUST target desktop browsers only. It MUST NOT ship PWA metadata, an offline
  shell, service-worker registration, background sync, or a mobile-specific layout. Provider-
  offline operation while the local server remains reachable MUST still preserve honest cached,
  stale, and unavailable states.
- Dependencies MUST be open source or freely usable for local operation and pinned by the
  lockfile. New or changed dependencies MUST be reviewed for known vulnerabilities before the
  change is complete; the complete dependency tree MUST be reviewed for a release.

## Development Workflow and Quality Gates

1. Classify work by semantic risk before creating artifacts. Micro changes cover instructions,
   documentation, formatting, copy, and non-behavioral configuration. Focused changes cover clear,
   bounded, reversible behavior within existing low-risk contracts. Both MAY be implemented
   directly with proportionate evidence and MUST NOT require feature artifacts merely because a
   file changed.
2. Use the complete Spec Kit lifecycle for new capabilities, broad or ambiguous cross-layer work,
   financial/data semantics, schema or migrations, destructive operations, external contracts,
   material dependency changes, and security/privacy/authentication boundaries: specify and
   complete its generated requirements checklist, clarify, plan, add a custom checklist when
   relevant, generate tasks, analyze, implement, verify, and reconcile. Execute non-optional
   extension hooks only at phases actually invoked.
3. A focused change that grows into a full-profile trigger MUST escalate before the expanded work.
   Adjacent findings MUST remain separate unless they block the requested outcome or its safe
   verification.
4. Full-profile specifications MUST describe independently testable user journeys, measurable
   outcomes, relevant edge cases and non-goals, and only the quality dimensions affected by the
   feature. Plans MUST resolve genuine research questions, record constitution compliance, and
   define real source paths and non-duplicative commands.
5. Tasks MUST be dependency ordered and traceable. They MUST include the test layers warranted by
   changed risks; irrelevant unit, integration, contract, browser, accessibility, performance,
   migration, or documentation tasks MUST be omitted or marked not applicable with a concise
   rationale.
6. Full-profile analysis is read-only. All CRITICAL and HIGH findings MUST be remediated through
   the responsible earlier phase and analysis rerun before implementation. A user's request for
   end-to-end delivery supplies standing authorization for that remediation outside the analysis
   step unless it requires a material product decision or new external authority.
7. Migrations MUST be additive and repeatable; schema or backup-contract changes MUST include
   migration, rollback or recovery guidance, and compatibility tests.
8. Completion always requires review of the final diff and truthful reporting of failed or skipped
   relevant checks. Full-profile work additionally requires reconciled tasks/checklists and
   requirement-to-evidence mapping. When an approach accumulates workarounds or repeated failures,
   stop, identify the root cause, simplify or redesign, and rerun affected checks.

## Governance

This constitution is the highest-priority project governance document. The user's latest
explicit request may refine product scope, but implementation plans, templates, and guidance
MUST comply with these principles unless the constitution is formally amended first.

Amendments require a documented rationale, an impact review of dependent templates and active
feature artifacts, and a semantic version change: MAJOR for incompatible principle removal or
redefinition, MINOR for a new principle or materially expanded obligation, and PATCH for
non-semantic clarification. The amendment date and Sync Impact Report MUST be updated in the
same change. Feature planning and final review MUST explicitly verify constitution compliance;
unjustified violations block delivery.

**Version**: 3.0.1 | **Ratified**: 2026-07-13 | **Last Amended**: 2026-07-14
