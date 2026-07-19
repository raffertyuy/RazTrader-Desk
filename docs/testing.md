# Testing and Verification

RazTrader Desk keeps a lean automated portfolio around failures that could corrupt financial
results, replace private data incorrectly, trust an unsafe provider/request, or break a major
desktop journey. Presentation breadth that does not protect one of those boundaries is a manual
residual risk rather than a duplicated automated matrix.

## Evidence policy

At least one deterministic test owner remains for each protected group:

1. decimal-safe accounting, ordered ledger projection, snapshots, and oversell rejection;
2. native-currency authority, sourced FX aggregation, and incomplete conversions;
3. bounded CSV parsing, preview decisions, exact-byte confirmation, safe re-import, and reset;
4. strict backup/restore validation, safety copies, and atomic whole-dataset replacement;
5. additive migrations, schema constraints, idempotency, and ordered persistence;
6. provider normalization, cache/freshness behavior, and fixed-host trust;
7. same-origin and input bounds, safe errors, URL/Markdown sanitation, and exact legacy-cache
   cleanup; and
8. read-only AI-context privacy and versioned shape.

The normal suites are deterministic, offline, and isolated from the user's database. They use
reviewed fixture data and never require live Yahoo or IBKR access.

## Retained Vitest layers

`vitest.config.ts` retains these projects:

| Project            | Purpose                                                                    |
| ------------------ | -------------------------------------------------------------------------- |
| `node-unit`        | Pure domain, parser, provider-normalization, cache, and security rules     |
| `jsdom-components` | Small component cases only where no lower or browser layer owns the risk   |
| `node-integration` | Migrations, repositories, transactions, import/restore, and service wiring |
| `contract`         | Bounded `/api/v1` transport and mutation behavior                          |
| `live-provider`    | Explicit optional Yahoo observation; skipped by normal deterministic runs  |

Run the smallest affected file or project while developing:

```powershell
npx vitest run --project node-unit tests/unit/accounting/ledger-projector.test.ts
npm run test:unit
npm run test:integration
npm run test:contract
```

`npm test` runs all deterministic Vitest projects. `npm run test:coverage` is an optional
diagnostic only; it enforces no numeric threshold. Protected ownership comes from retained cases
and review, not a percentage that would encourage broad presentation tests.

## Retained browser evidence

Install the retained Chromium browser after `npm ci` or a Playwright version change:

```powershell
npm run test:e2e:install
```

There are exactly two automated browser projects:

| Project            | Runtime     | Retained guarantee                                                                                                                                                     |
| ------------------ | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `desktop-chromium` | Production  | Unified Watchlist/Portfolio selection, research, ledger, multi-currency, import, restore, IBKR diagnostics, provider degradation, history, and runtime-policy journeys |
| `runtime-chromium` | Development | Development CSP/module graph, browser console/network health, and forwarded-protocol request security                                                                  |

`npm run test:e2e` runs the production Chromium journeys against an isolated database and
production build. `npm run test:runtime` runs the distinct development-server security flow.
The retained production inventory is exactly 15 cases across the nine files in `tests/e2e/`;
the runtime project retains exactly two cases. Adding cases or files requires showing that an
existing lower layer or major journey cannot own the risk and rebalancing the fixed owner.

## Lean inventory checks

When changing test ownership, list the portfolio before deleting or adding evidence:

```powershell
npx vitest list
npx playwright test --list --project=desktop-chromium
npx playwright test --list --project=runtime-chromium tests/e2e/runtime-security.spec.ts
```

The measured deterministic inventory is exactly 354 cases in 70 files. The 70-file figure is the
current no-growth baseline. Keep the deterministic portfolio at no more than 354 cases without
adding a file, retain exactly 15 production cases across nine files, and retain the two runtime
cases. A numeric target never permits deleting the last owner of a protected invariant.

## Final non-duplicative gates

For the current unified-workspace and IBKR-hybrid release state, run each distinct gate once:

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run db:check
npm audit --audit-level=high
npm run test:runtime
npm run test:e2e
git diff --check
```

`npm run test:e2e` owns the one production build before its isolated production-browser run.
Do not also run `npm run verify` or `npm run build` on the unchanged tree, because either would
duplicate that build. `npm run test:runtime` owns the distinct development/Turbopack path.
Formatting, lint, type analysis, deterministic Vitest, migration structure, dependency security,
runtime, production browser, and whitespace review are therefore each exercised once. The
database and audit gates are required for this provider integration because it includes an
additive migration and a security/privacy boundary.

Live provider smokes remain optional and separate:

```powershell
npm run test:provider:live
npm run test:provider:ibkr-live
```

Their results depend on network, provider availability, and—for IBKR—a deliberately configured
local gateway session. Record a dated failure or skip honestly, but do not turn either into a
deterministic-suite failure or present fixture output as live data. The IBKR smoke fails closed;
follow [the local IBKR setup](ibkr-local-setup.md) before opting in.

## Manual residual risks

The lean portfolio intentionally does not automate the following breadth. These product
qualities still matter; use targeted manual inspection whenever a change can affect them.

| Residual area             | Manual responsibility                                                                                                                                      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visual and dense layout   | Inspect both navigator groups plus detail at 1280x720 and a wider desktop, including themes, long values, contained overflow, panels, tables, and overlays |
| Firefox and WebKit        | Check changed workflows manually when engine-specific CSS, focus, events, or browser APIs are plausible                                                    |
| Multiple viewport sizes   | Check the 1280x720 minimum, below-minimum guard, and a representative wider desktop when layout changes                                                    |
| Exhaustive accessibility  | Review keyboard order, focus/return, names, landmarks, contrast, reduced motion, and non-color-only meaning                                                |
| Navigation history        | Exercise member/non-member deep links, reload, Back, Forward, rapid selection, fallback, and dirty ledger/thesis/target/import/settings transitions        |
| Performance               | Inspect startup, navigation, large ledgers/imports, and long tasks when code can affect latency                                                            |
| Uncommon component states | Exercise rare loading, empty, stale, unavailable, error, retry, overflow, and destructive-confirmation paths                                               |

One passing Chromium journey does not prove these areas across every engine, viewport, theme, or
state. A relevant failure found manually is release evidence and must not be hidden merely because
the lean automated gates pass.

## Isolation and private artifacts

- Use a unique temporary database/directory for every test process and close clients in cleanup.
- Never point tests at the normal `DATABASE_URL` or mutate `.data/raz-trader.sqlite`.
- Enable fixture mode only with its explicit test guard and keep every fixture visibly synthetic.
- Keep time, IDs, retry timing, and provider responses injectable and deterministic.
- Treat `coverage/`, `playwright-report/`, `test-results/`, screenshots, traces, videos, and logs as
  ignored private artifacts; inspect locally and redact before sharing.
- Do not weaken expected amounts, atomicity, limits, or security assertions to make a failure pass.
