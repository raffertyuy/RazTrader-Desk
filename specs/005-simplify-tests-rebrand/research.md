# Research: Lean Tests and RazTrader Desk Rebrand

## Decision 1: Prune by protected risk, not by uniform percentage

**Decision**: Retain deterministic evidence for accounting, ledger ordering/validation, decimal and currency aggregation, import decisions, backup/restore validation, migrations/schema/idempotency, provider normalization/trust, request boundaries, URL/Markdown sanitization, and legacy cache cleanup. Remove duplicated presentation, hook, shell, navigation, visual, engine, viewport, and performance observers first.

**Rationale**: The constitution requires regression evidence for financial/data/security boundaries, while the user explicitly wants fewer over-sophisticated tests. Risk ownership provides an objective deletion boundary.

**Alternatives considered**:

- Delete every test except one browser smoke: rejected because it would leave financial, restore, and security invariants unprotected.
- Keep every case but run fewer by default: rejected because maintenance complexity, not only runtime, is the user's concern.
- Apply an arbitrary percentage to every folder: rejected because presentation and accounting tests do not carry equal consequence.

## Decision 2: Collapse browser automation to Chromium plus runtime

**Decision**: Retain one `desktop-chromium` project for production journeys and one `runtime-chromium` project for development CSP/request-security behavior. Remove Firefox, WebKit, min/wide viewport, visual, accessibility-matrix, navigation-history, and performance specs plus image baselines.

**Rationale**: Playwright runs every selected project configuration over its matching files. The official project documentation confirms that projects are the mechanism for browser/configuration matrices and that `testMatch`/`testIgnore` split subsets. Removing projects and specs is therefore the direct way to eliminate duplicated instances, while retaining one production browser and one distinct runtime environment.

**Alternatives considered**:

- Keep five projects but skip them in the wrapper: rejected because the configuration remains complex and accidental full runs remain expensive.
- Keep visual baselines without a visual command: rejected as stale, unowned artifacts.
- Remove browser automation entirely: rejected because the product is a desktop workspace and release evidence requires an applicable browser journey.

## Decision 3: Remove numeric coverage gates

**Decision**: Remove global and glob-specific numeric coverage thresholds. Keep the optional coverage report command, but make the explicit protected-invariant owner map and its retained deterministic cases the release boundary.

**Rationale**: A percentage measures executed lines, not whether exact accounting, import, restore, provider-trust, and request-security outcomes were asserted. Numeric gates also pressure maintainers to recreate low-value tests and would add a second slow test pass if enforced after the normal gate. Explicit risk ownership is both simpler and more meaningful for this application.

**Alternatives considered**:

- Lower one global percentage: rejected because it still rewards shallow tests across unrelated presentation code.
- Keep scoped thresholds: rejected because a threshold that is not run provides false assurance, while running it separately duplicates the deterministic suite.

## Decision 4: Treat stored identifiers as compatibility contracts

**Decision**: Rename visible branding and the private package slug only. Preserve `raz-trader.sqlite`, `raz-trader-watchlist-backup`, `raz-trader-watchlist-ai-context`, browser-storage keys, process singletons, backup/safety filename prefixes, and exact legacy worker/cache/app cleanup names.

**Rationale**: Changing those identifiers could hide existing data, invalidate portable files, discard preferences, or fail to clean up the prior PWA safely. A display rename does not justify a migration.

**Alternatives considered**:

- Rename every literal mechanically: rejected due to data loss and contract compatibility risk.
- Keep the old package slug: rejected because package metadata is private and is not a stored user-data contract.

## Decision 5: Publish only after feature reconciliation

**Decision**: Complete and reconcile the Spec Kit feature before invoking the separately authorized GitHub publish workflow. That workflow stages the complete intended repository, scans it for ignored/private artifacts and likely secrets, creates one commit, adds `https://github.com/raffertyuy/RazTrader-Desk.git` as `origin`, and pushes the commit to `main` without a PR.

**Rationale**: A commit cannot truthfully contain its own final hash or post-push confirmation. Separating feature reconciliation from external publication keeps task/evidence state truthful and still honors the explicit commit/push request. The target is private, empty, writable, and has no base ref; the initial import therefore needs the complete application rather than a narrow feature-only file set.

**Alternatives considered**:

- Stage only files edited during this request: rejected because most production source is currently untracked.
- Push the numbered feature branch only: rejected because the empty target needs an immediately clonable default branch.
- Create a draft pull request: rejected because no base branch exists and the user requested commit/push, not review workflow.

## External Research

- The official Playwright [Projects](https://playwright.dev/docs/test-projects) documentation confirms that projects multiply tests across browsers/configurations and can split suites with `testMatch` and `testIgnore`.
