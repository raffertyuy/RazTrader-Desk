# Implementation Plan: Lean Tests and RazTrader Desk Rebrand

**Branch**: `005-simplify-tests-rebrand` | **Date**: 2026-07-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-simplify-tests-rebrand/spec.md`

## Summary

Reduce the normal Vitest portfolio from 642 cases across 92 files to no more than 300 cases across 60 files by deleting duplicated presentation tests and trimming exhaustive matrices while retaining deterministic accounting, ledger, currency, import, restore, migration, provider-trust, and request-security evidence. Collapse Playwright from five desktop projects and 100 configured instances to one Chromium desktop project plus the existing runtime project, retaining no more than 14 production cases across the major workflows. Rename current user-facing identity and package metadata to `RazTrader Desk` / `raztrader-desk` while preserving all stored-data and legacy-cleanup identifiers. Verify and reconcile once per distinct gate; the separately authorized GitHub publishing workflow runs afterward.

## Technical Context

**Language/Version**: TypeScript 6.0.3 on repository-pinned Node.js 24.18.0

**Primary Dependencies**: Next.js 16.2.10, React 19.2.7, Vitest 4.1.10, Playwright 1.61.1; no dependency changes

**Storage**: Existing local SQLite database and versioned backup/AI schemas are unchanged

**Testing**: Vitest node/jsdom/integration/contract projects; Playwright Chromium production and development-runtime projects; one aggregate `npm run verify` gate

**Target Platform**: Local Windows desktop runtime, with Chromium as the retained automated browser and other desktop engines becoming documented manual risk

**Project Type**: Local-first desktop-oriented Next.js application

**Performance Goals**: At most 300 deterministic cases in at most 60 files; at most 14 production browser cases; eliminate the five-project browser matrix and 14 image baselines

**Constraints**: Do not remove the only regression for a constitution-protected invariant; do not rename compatibility identifiers; no dependency/lockfile drift

**Scale/Scope**: 109 current test files, 16 Playwright specs, 14 image baselines, and active brand surfaces in source/config/current docs

## Constitution Check

_GATE: Passed before research and re-checked after design._

- **Accounting correctness**: PASS — all accounting projector/validation/regression, decimal, native-currency aggregation, sourced FX, ledger repository, import, and backup evidence is retained. No production financial code changes.
- **Local-first and zero-cost**: PASS — tests remain offline and deterministic; the live Yahoo smoke stays optional. The rename adds no service, account, or runtime dependency.
- **Architectural boundaries**: PASS — production boundaries are unchanged. Test deletion removes duplicate observers rather than moving provider, persistence, domain, transport, or UI logic.
- **Security and privacy**: PASS — request-origin/input, URL, Markdown, provider normalization, restore validation, migration/schema, and legacy cache-cleanup evidence remains. The later publishing workflow separately enforces private/generated-path and likely-secret review.
- **Test evidence**: PASS — the portfolio is reduced by risk, not uniformly. Protected financial/data/security layers retain deterministic cases; one primary browser engine covers major user journeys; the normal aggregate gate runs once, followed only by distinct runtime/browser/publish checks.
- **Accessible and honest desktop UX**: PASS WITH DOCUMENTED RESIDUAL RISK — the product's accessibility requirement is unchanged, but exhaustive automated multi-engine, viewport, visual, focus, theme, and navigation-history matrices are removed at the user's request. One desktop Chromium workflow remains; current testing docs identify the removed automated guarantees as manual risks.

### Post-Design Re-check

The design conforms to Constitution 3.0.1. It directly applies the risk-proportionate evidence principle: detailed tests remain only where financial, replacement, migration, provider-trust, or security consequences justify them. No non-negotiable product behavior is weakened.

## Project Structure

### Documentation (this feature)

```text
specs/005-simplify-tests-rebrand/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── lean-test-brand.md
├── checklists/
│   ├── requirements.md
│   └── evidence.md
├── tasks.md
└── verification.md
```

### Source Code (repository root)

```text
package.json, package-lock.json                 Product identifier and lean commands
playwright.config.ts                            Chromium + runtime project split
vitest.config.ts                                Optional reports without numeric coverage gates
scripts/run-playwright.ts                       E2E/runtime runner without visual mode
src/app/layout.tsx                              Browser metadata branding
src/components/workspace/                       Visible workspace branding
public/favicon.svg                              Accessible favicon title
scripts/{require-runtime,migrate}.ts            Current runtime error branding
tests/unit/                                     Retained pure protected-boundary cases
tests/integration/                              Retained data/repository/API cases
tests/e2e/                                      Retained major desktop/runtime journeys
README.md, AGENTS.md, docs/                      Current product/test/publish guidance
specs/005-simplify-tests-rebrand/                Active feature evidence
```

**Structure Decision**: Keep the existing single application and existing test layers, but delete redundant files and collapse browser projects rather than introducing a new test framework or abstraction. Preserve stable serialized and storage identifiers as compatibility contracts.

## Implementation Strategy

1. Record the exact baseline inventory, protected-invariant ownership, dirty-worktree scope, target-repository state, and pinned runtime.
2. Delete duplicated component, visual, engine, viewport, navigation, performance, and meta-test files; trim high-value exhaustive tables to representative happy/boundary/hostile cases.
3. Collapse Playwright configuration and runner commands to one production Chromium project plus the development runtime project; retain 13 or fewer production cases across eight major-flow specs and delete 14 visual baselines.
4. Update active display branding and package metadata while leaving database, portable schema, browser-state, singleton, backup filename, and legacy-cleanup identifiers untouched.
5. Reconcile only current docs/governance and active feature evidence. Preserve completed historical specs and exact legacy compatibility names.
6. Run a focused inventory/list check, then `npm run verify`, `npm run test:runtime`, and `npm run test:e2e` once each. Run the high-severity audit once because the verified result will be published.
7. Reconcile requirements/tasks/evidence and set the feature complete. Only then hand the clean feature state to the separately authorized GitHub staging/commit/push workflow.

## Verification Strategy

Focused implementation feedback:

```powershell
$env:Path = "$env:NVM_HOME\v24.18.0;$env:Path"
node --version
npx vitest list
npx playwright test --list --project=desktop-chromium
npx playwright test --list --project=runtime-chromium tests/e2e/runtime-security.spec.ts
```

Final non-duplicative gates:

```powershell
npm run verify
npm run test:runtime
npm run test:e2e
npm audit --audit-level=high
```

After feature completion, the GitHub publishing workflow independently reviews the intended initial-import scope, ignored/private paths, staged statistics/content, whitespace, likely secrets, and remote state before commit/push.

## Complexity Tracking

No constitution violation or new architectural complexity requires justification. Reduced browser breadth is an explicit user-requested residual risk documented in the spec and current testing guidance.
