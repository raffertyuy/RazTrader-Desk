# Quickstart: Verification for Reliable Desktop Workflows and Table UX

## Safety setup

1. Use Node `24.18.0` from `.nvmrc`; do not reinstall unchanged dependencies.
2. Preserve the operator database and any server/process that predates this feature.
3. Use isolated fixture databases for automated mutation flows.
4. Before any Next/Playwright process, capture repository process IDs, command lines, and listeners. Do not run a build beside an existing dev server using the same `.next` tree.

## Focused red/green evidence

Run only the nearest owners while implementing:

```powershell
npx vitest run --project node-unit tests/unit/application/market-workspace-service.test.ts
npx vitest run --project contract tests/integration/api/asset-routes.test.ts tests/integration/api/user-domain-routes.test.ts
npx vitest run --project jsdom-components tests/unit/components/data-table.test.tsx
```

Extend an existing equivalent owner if a listed file does not yet exist.

## Playwright MCP acceptance matrix

Use an isolated/fixture-backed session at 1280×720. Record console errors, page errors, and failed local requests throughout.

### Watchlist

1. Confirm top brand/navigation/search/settings are complete and the page has no horizontal overflow.
2. Search a partial candidate, add it once, and verify a confirmed name appears.
3. Move it up and down; verify boundary disablement, pending disablement, truthful announcement, and reload persistence.
4. Refresh quotes between load and reorder; verify the unchanged membership ETag remains valid.
5. Resize Extended and Data status by pointer and keyboard, reload, verify widths, reset, and remove the added asset.

### Portfolio and settings

1. Verify positive, negative, zero, and unavailable result semantics are not color-only.
2. Resize Freshness and verify it does not reuse Watchlist widths.
3. Save a different base currency and verify the open aggregate reprojects immediately.
4. Save bounded refresh intervals and verify consumers receive the persisted values through deterministic scheduler evidence.
5. Exercise light/dark/system theme and a failed/conflicting settings state.

### Position ledger

1. Verify ledger is full width and page overflow remains contained.
2. Create, edit, and delete a deterministic event; confirm exact request/domain values remain intact.
3. Exercise validation/oversell error and dirty-navigation confirmation.
4. Resize Effective time/Notes; confirm audit cards wrap without a second horizontal rail.

### Research

1. Verify quote/chart/fundamentals/provenance states and refresh.
2. Confirm raw Chart values are collapsed initially, keyboard-expandable, and bounded when open.
3. Confirm evidence columns do not leave a large avoidable blank beside long News content.

### Import, backup/restore, navigation

1. Preview valid and invalid CSV without mutation; cancel before any unnecessary real-data replacement.
2. Exercise safe deterministic import confirmation in the isolated fixture only.
3. Open backup/restore, export metadata, reject invalid preview, and exercise confirmation/cancel focus behavior in fixture data.
4. Verify direct Import navigation, Back/Forward, deep links, focus return, loading/empty/error states, and no unexplained failed local request.

## Full gates

After focused checks and only when no pre-existing process owns `.next`:

```powershell
npm run verify
npm run test:runtime
npm run test:e2e
npm audit --audit-level=high
```

Do not rerun the constituent format/lint/type/test/build commands after `verify` on an unchanged tree. The optional live-provider smoke is separate and cannot replace deterministic acceptance.
