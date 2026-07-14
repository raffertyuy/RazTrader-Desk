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
reviewed fixture data and never require live Yahoo access.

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

| Project            | Runtime     | Retained guarantee                                                                                                 |
| ------------------ | ----------- | ------------------------------------------------------------------------------------------------------------------ |
| `desktop-chromium` | Production  | Concise watchlist, research, ledger, multi-currency, import, restore, provider-outage, and runtime-policy journeys |
| `runtime-chromium` | Development | Development CSP, browser console/network health, and forwarded-protocol request security                           |

`npm run test:e2e` runs the production Chromium journeys against an isolated database and
production build. `npm run test:runtime` runs the distinct development-server security flow.
Production browser cases are capped at 14; adding cases requires showing that an existing lower
layer or major journey cannot own the risk.

## Lean inventory checks

When changing test ownership, list the portfolio before deleting or adding evidence:

```powershell
npx vitest list
npx playwright test --list --project=desktop-chromium
npx playwright test --list --project=runtime-chromium tests/e2e/runtime-security.spec.ts
```

The maintained limits are no more than 300 deterministic cases in 60 files and no more than 14
production browser cases. A numeric target never permits deleting the last owner of a protected
invariant.

## Final non-duplicative gates

For the current release state, run each distinct gate once:

```powershell
npm run verify
npm run test:runtime
npm run test:e2e
npm audit --audit-level=high
```

`verify` already performs formatting, linting, strict TypeScript analysis, all deterministic
Vitest projects, and a production build. Do not surround it with those same commands on an
unchanged tree. The runtime and production browser commands add different server/browser
evidence; the audit adds the dependency review.

The live Yahoo smoke remains optional and separate:

```powershell
npm run test:provider:live
```

Its result depends on network and Yahoo availability. Record a dated failure or skip honestly,
but do not turn it into a deterministic-suite failure or present fixture output as live data.

## Manual residual risks

The lean portfolio intentionally does not automate the following breadth. These product
qualities still matter; use targeted manual inspection whenever a change can affect them.

| Residual area             | Manual responsibility                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Visual and dense layout   | Inspect alignment, clipping, themes, long content, overlays, tables, and state hierarchy in current Chromium  |
| Firefox and WebKit        | Check changed workflows manually when engine-specific CSS, focus, events, or browser APIs are plausible       |
| Multiple viewport sizes   | Check the 1280x720 minimum, below-minimum guard, and a representative wider desktop when layout changes       |
| Exhaustive accessibility  | Review keyboard order, focus/return, names, landmarks, contrast, reduced motion, and non-color-only meaning   |
| Navigation history        | Exercise deep links, reload, Back, Forward, and dirty-editor transitions when routing or editor state changes |
| Performance               | Inspect startup, navigation, large ledgers/imports, and long tasks when code can affect latency               |
| Uncommon component states | Exercise rare loading, empty, stale, unavailable, error, retry, overflow, and destructive-confirmation paths  |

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
