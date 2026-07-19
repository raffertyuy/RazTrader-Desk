# Quickstart: Unified Market Workspace Verification

## Safety setup

1. Use Node `24.18.0` from `.nvmrc`; do not reinstall the unchanged dependency tree.
2. Preserve the operator database and every server/process/listener that predates the feature.
3. Use only the repository's isolated fixture databases for automated mutations.
4. Before the first Next/build/Playwright/browser process, capture relevant Windows process IDs, command lines, descendants, and listeners. Do not start a second process against an owned `.next` tree.

## Focused red/green evidence

Run the nearest UI owners while implementing:

```powershell
npx vitest run --project jsdom-components tests/unit/components/preferences-consumers.test.tsx tests/unit/components/async-region.test.tsx
npx vitest run --project node-unit tests/unit/security/desktop-client-boundaries.test.ts
```

The existing preference/resource-consumer owner receives exactly seven market-workspace cases covering route/current mapping, first manual member, non-member membership changes, both labelled groups, action state, identity guards, and focused/current distinction. The measured baseline is 293 deterministic cases in 62 files; reach no more than 300 cases and do not add a test file. Extend rather than duplicate existing dirty-navigation, `ChangeValue`, table, and resource-state tests.

## Deterministic production browser matrix

Run the existing production suite once after all affected journeys are updated:

```powershell
npm run test:e2e
```

The fixed 1280×720 project must own the following without increasing the 14-case cap.

### Unified navigator and Watchlist

1. Both Portfolio and Watchlist headings remain visible on Watchlist, research, Portfolio Overview, and position routes.
2. Bare non-empty Watchlist replaces to the first manual member and immediately shows research; Back does not land on a redundant bare entry.
3. Select at least three Watchlist members and one position with zero Back actions; current row and detail identity always agree.
4. Search opens valid non-member research without membership mutation; Add makes its row current on the same route.
5. Refresh, alternate sort, manage-order move, conflict recovery, remove, and selected-member removal retain existing ETag/safety behavior.
6. A removed selected member stays as explicit non-member research with Add available.

### Portfolio and position

1. Portfolio Overview is current on `/portfolio` while both groups remain visible.
2. Aggregate, native subtotals, conversion direction/times/freshness, incomplete FX, and detailed holdings remain truthful in the narrowed canvas.
3. Select two positions and return to Overview without Back; no previous-position payload appears under a new symbol.
4. Create/edit/delete or snapshot through the existing ledger journey; visible position row and overview projections refresh from exact server strings.
5. Attempt navigator selection from a dirty ledger editor; verify Stay and Discard focus/history behavior.
6. Close/invalidate the selected position in deterministic data where an existing journey safely owns it; verify announced Overview fallback.

### Layout, degraded states, and history

1. Assert no document/market-frame horizontal overflow and no clipped primary controls at 1280×720.
2. Exercise direct research and position links, reload, Back, Forward, and invalid fallback with both groups retained.
3. Preserve fresh, cached, stale, fixture, unavailable, incomplete, and non-color-only states in compact rows and details.
4. Preserve light/dark/system theme, keyboard focus, labelled scroll regions, chart keyboard alternative, and bounded loading/error states.
5. Record console errors, page errors, and failed local requests; no unexplained problem is accepted.

## Distinct wider visual acceptance

Use the in-app Browser against an isolated loopback fixture session at 1440×900 or wider. This pass is visual/layout evidence only and does not repeat mutation coverage.

1. Inspect Watchlist research, Portfolio Overview, and one position in light and dark themes.
2. Confirm extra width expands chart/facts/audit/planning/holdings content before outer margins.
3. Confirm both navigator groups remain visually balanced with long names/values, no unexplained blank cards, no overlapping controls, and no page overflow.
4. Inspect selection versus keyboard focus, status icons/text, panel hierarchy, table containment, and drawer overlays.

## Final non-duplicative gates

After focused checks, and only when the process baseline proves `.next` is unowned by a pre-existing server:

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:runtime
npm run test:e2e
git diff --check
```

If `npm run test:e2e` already supplied the final unchanged production-browser evidence, do not run it again. Its wrapper owns the one production build, so do not also run `npm run verify` or `npm run build`. Runtime owns the distinct development/Turbopack path. Dependency audit, database checks, and the optional live-provider smoke are not applicable because those boundaries do not change.

## Cleanup and reconciliation

1. Repeat the relevant process/listener inventory after each interrupted process command and before handoff.
2. Stop every repository server, build worker, browser worker, temporary listener, and tooling worker started for this feature once no longer needed.
3. Confirm isolated `.data/e2e-*`, Playwright report/result, screenshot, trace, video, and log artifacts are removed or remain ignored and contain no operator data.
4. Reconcile task/checklist boxes to actual evidence, review the final diff, and report every relevant failed or skipped check without expanding into unrelated work.
