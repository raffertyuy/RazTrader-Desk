# Implementation Plan: Unified Market Workspaces

**Branch**: `007-unify-market-workspaces` | **Date**: 2026-07-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/007-unify-market-workspaces/spec.md`

## Summary

Replace the separate Watchlist table, standalone asset research page, Portfolio grid, and standalone position page with one persistent desktop market frame. Its left navigator always shows compact Portfolio and Watchlist groups; URL-backed selection swaps only the right detail canvas among Portfolio Overview, current position, member research, and non-member research. Reuse the existing SWR resources, server-projected decimal DTOs, research panels, ledger/planning controllers, and route validation while adding identity guards, cross-resource cache invalidation, embedded detail layouts, and route-aware accessible navigation. No API, database, financial rule, provider integration, dependency, or browser-storage contract changes.

## Technical Context

**Language/Version**: TypeScript 6.0.3 in strict mode; Node.js 24.18.0

**Primary Dependencies**: Next.js 16.2.10 App Router, React 19.2.7, SWR 2.4.2, lightweight-charts 5.2.0, Lucide React 1.24.0, Radix Dialog 1.1.19, existing CSS Modules and UI primitives

**Storage**: Existing local SQLite watchlist, asset, market-cache, portfolio, ledger, thesis, target, and preference records; no schema migration, new browser persistence, or Cache Storage

**Testing**: Vitest 4.1.10 node/jsdom projects; Playwright 1.61.1 production Chromium at 1280×720; a distinct wider visual acceptance pass in the in-app Browser

**Target Platform**: Private single-user local desktop workspace in current Chromium-class browsers over loopback HTTP; minimum 1280×720 CSS pixels, target density at 1440×900 and wider

**Project Type**: Local-first full-stack desktop web application

**Performance Goals**: Route selection marks the active link immediately; old detail data is never shown under a newly selected identity; only the two navigator snapshots and the active detail resources poll; no per-row chart request or client financial reprojection; compact lists remain usable at the existing 500-membership bound

**Constraints**: Preserve stable ordered-ledger and decimal authority, native-currency and sourced-FX semantics, fixed provider hosts, same-origin mutations, route-only non-sensitive selection, dirty-draft protection, provenance, unsupported-mobile notice, and process ownership; no live provider required for acceptance

**Scale/Scope**: One local operator; up to 500 Watchlist memberships, current open positions within existing import/ledger bounds, four route-backed market contexts, two always-visible navigator groups, and three right-canvas compositions

## Constitution Check

_Pre-design gate: PASS. Post-design gate: PASS._

- **Accounting correctness — PASS**: Ledger events, stable `(effectiveAt, eventOrder)` projection, snapshots, decimal strings, native subtotals, and sourced FX aggregation remain unchanged. Navigator and detail components render the existing server-owned DTOs and never calculate authoritative balances, results, rates, or cross-currency totals.
- **Local-first and zero-cost — PASS**: The unified frame consumes the existing local APIs and SQLite-backed cached evidence. It adds no cloud service, paid data, authentication, brokerage behavior, or startup dependency on a live Yahoo response.
- **Architectural boundaries — PASS**: The change is confined to App Router/UI composition, client resource controllers, and CSS. Yahoo remains server-only behind `MarketDataProvider`; route handlers, application services, repositories, domain rules, DTOs, and persistent data contracts do not change.
- **Security and privacy — PASS**: Active context remains an existing bounded portable asset ID in the path. The navigator stores no notes, values, drafts, provider payloads, or mutation authority. Existing same-origin, content-type, error, URL, Markdown, and dirty-navigation protections remain authoritative.
- **Test evidence — PASS**: Add exactly the seven consolidated component cases enumerated in Verification Strategy to an existing component owner; each case may exercise several assertions for one coherent contract. The measured baseline is 293 deterministic cases in 62 files, so this feature may reach 300 cases but must not add a deterministic test file; `docs/testing.md`'s stale 60-file statement is reconciled to the measured no-growth 62-file cap rather than prompting unrelated consolidation. Update the existing Watchlist, research, multi-currency, ledger, backup/restore, import, outage, and runtime browser journeys without exceeding the retained 14 production cases. Run format, lint, typecheck, deterministic tests, development runtime, and production build/browser exactly once; the production Playwright wrapper owns the sole production build.
- **Accessible and honest desktop UX — PASS**: Two labelled navigation groups use ordinary links with `aria-current`, visible focus distinct from current selection, explicit value/freshness text and icons, and separately labelled scroll regions. At 1280×720 the navigator and substantive detail remain visible without shell overflow; wider screens allocate growth to charts, facts, audit, and planning. Loading, empty, stale, cached, unavailable, incomplete, and error states remain explicit. Legacy-PWA cleanup and the below-minimum viewport gate are untouched.

## Project Structure

### Documentation (this feature)

```text
specs/007-unify-market-workspaces/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── dense-layout.md
│   └── workspace-navigation.md
├── checklists/
│   ├── requirements.md
│   └── workspace-ux.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── components/workspace/
│   ├── workspace-chrome.tsx                  # mounts the persistent primary-market frame
│   ├── workspace-location.ts                 # existing route parsing/serialization
│   └── workspace-resource-boundary.tsx        # bounded invalid-selection recovery
├── features/
│   ├── market-workspace/
│   │   ├── market-workspace-frame.tsx         # shared frame, resources, entry selection
│   │   ├── market-workspace-context.tsx       # shared snapshot/actions/membership view
│   │   ├── unified-market-navigator.tsx       # both labelled navigation groups
│   │   ├── navigator-rows.tsx                 # compact overview/position/asset rows
│   │   └── market-workspace.module.css        # fixed desktop geometry/scroll ownership
│   ├── watchlist/
│   │   ├── use-watchlist.ts                   # existing ETag mutations and refresh
│   │   ├── watchlist-workspace.tsx            # bare-route loading/empty entry canvas
│   │   └── global-asset-search.tsx            # existing resolve/add and guarded research navigation
│   ├── research/
│   │   ├── asset-research-workspace.tsx       # embedded research canvas; no Back chrome
│   │   ├── use-asset-research.ts              # identity guard and snapshot invalidation
│   │   ├── research-workspace.module.css      # detail-pane geometry
│   │   └── chart/financial-chart.tsx           # bounded embedded chart height
│   ├── portfolio/
│   │   ├── portfolio-workspace.tsx             # overview canvas in shared frame
│   │   ├── position-workspace.tsx              # embedded position/audit/market canvas
│   │   ├── use-position.ts                     # selected-ID guard and invalidation
│   │   └── *.module.css                        # dense overview/position geometry
│   └── planning/
│       └── planning-editors.tsx                 # route-level dirty-draft protection

tests/
├── unit/components/
│   └── preferences-consumers.test.tsx           # existing owner extended for selection, actions, identity, and refresh
├── unit/security/
│   └── desktop-client-boundaries.test.ts        # client import/network/arithmetic boundary
└── e2e/
    ├── watchlist.spec.ts                        # persistent selection and mutations
    ├── asset-detail.spec.ts                     # direct/non-member research and history
    ├── multi-currency-portfolio.spec.ts         # overview/native/FX with both groups
    ├── portfolio-ledger.spec.ts                 # position switch, drafts, reprojection
    ├── provider-outage.spec.ts                  # compact/detail degraded states
    ├── runtime-security.spec.ts                 # 1280 shell overflow/module-graph smoke
    └── support/functional-app-fixture.ts        # multi-asset detail/delay fixture states

README.md
docs/
├── architecture.md
├── desktop-workspace.md
├── testing.md
└── regression-test.md
```

**Structure Decision**: Keep the existing single-project dependency direction. Mount one market-specific client frame inside the already persistent `(workspace)` layout so sibling Watchlist and Portfolio navigations preserve navigator state without moving URL segments or wrapping the dedicated Import route. Share only UI snapshots/actions through a feature context; do not introduce a combined backend endpoint or a second portfolio/watchlist projection.

## Phase 0: Research Decisions

All implementation unknowns are resolved in [research.md](research.md). The selected design uses the existing persistent layout, route-backed links, two labelled navigator groups, a reviewed automatic pane width, independent scroll regions, active-detail-only research, and explicit SWR invalidation. It rejects local-only selection, a listbox/menu navigation model, per-row sparklines, a new combined API, a resizable persisted rail, and changes to financial or provider contracts.

## Phase 1: Design and Contracts

- [data-model.md](data-model.md) defines the transient workspace context, navigator snapshots/rows, detail identity adoption, and fallback transitions; it explicitly adds no stored entity.
- [contracts/workspace-navigation.md](contracts/workspace-navigation.md) maps each route to current navigator state, automatic entry selection, direct-link/non-member behavior, dirty-draft handling, and invalid-selection recovery.
- [contracts/dense-layout.md](contracts/dense-layout.md) defines pane geometry, compact row evidence, scroll ownership, above-the-fold priorities, wide-screen growth, and explicit degraded states.
- [quickstart.md](quickstart.md) defines focused red/green owners, deterministic browser acceptance, distinct wider visual review, non-duplicative full gates, and process cleanup.

## Implementation Sequence

1. Add the exact seven-case component matrix below to the existing preference/resource-consumer owner for route-derived selection, compact state, fallback, identity, history/privacy, and guarded navigation while holding the deterministic file count at its measured baseline.
2. Add the persistent market frame/context and compact Portfolio/Watchlist navigator over the existing `usePortfolio` and `useWatchlist` resources. Keep navigation as real links so URL, history, modified-click, and dirty-draft interception continue to work.
3. Move Watchlist refresh/sort/manage-order/remove controls into its compact navigator group, coordinate relevant SWR invalidation, and replace the bare table entry with first-member or truthful empty-state selection.
4. Convert research and position pages into embedded canvases: remove redundant Back chrome, guard every prior-data adoption by asset ID, expose membership/Add state, resize the chart/facts grid for the narrowed canvas, and render the already-fetched market evidence beside position ledger/planning content. Extend dirty-navigation ownership to thesis/target drafts and guarded programmatic research navigation instead of bypassing the anchor/history protection.
5. Reflow Portfolio Overview summary/currency/holdings panels and selected-position ledger/market/planning panels so substantive information fills 1280×720 and wider canvases without shell overflow or hidden primary mutations.
6. Update existing browser journeys and authoritative workspace/architecture/regression documentation. Remove or retire obsolete wide Watchlist-only rail/table code only after all behavior has an owner.
7. Run focused component/security checks, perform the 1280×720 deterministic production journey once plus a distinct wider visual inspection, then execute the non-duplicative final gates and reconcile task/checklist/process evidence.

## Verification Strategy

### Focused implementation checks

The new component owner contains exactly seven coherent cases:

1. Both labelled groups, first-manual-member default, and exactly one current link.
2. Member/non-member classification, unavailable compact values, and add/remove/manage busy states.
3. Portfolio Overview/current-position selection, selected-position closure fallback, and prior-position identity rejection.
4. Long labels/values plus unchanged, unavailable, incomplete, stale/cached, calculated, provider-sourced, and user-authored non-color semantics.
5. Direct route, Back/Forward current-link restoration, invalid-resource retry, and URL/history privacy-negative assertions.
6. Rapid delayed selection with matching asset/position/chart/news identity and coordinated refresh invalidation.
7. Guarded programmatic navigation with Stay/Discard completion and no bypass from global asset search.

```powershell
npx vitest run --project jsdom-components tests/unit/components/preferences-consumers.test.tsx tests/unit/components/async-region.test.tsx
npx vitest run --project node-unit tests/unit/security/desktop-client-boundaries.test.ts
```

Extend an existing equivalent component owner if task generation finds a better nearby file. API, repository, domain-accounting, migration, import, backup, and provider-normalization suites receive no new cases because their contracts do not change.

### Browser acceptance

Update the existing production journeys so one `npm run test:e2e` invocation owns Watchlist selection/add/reorder/remove/refresh, non-member research, Portfolio Overview/position switching, ledger mutation and dirty drafts, Import/Settings draft protection, backup/restore and Settings reachability, direct links/history with private-state-negative URL checks, incomplete FX, provider outage, light/dark/system themes, the below-minimum notice, keyboard completion of every primary context switch and existing primary mutation, 1280×720 geometry, console/page errors, and failed local requests. The visual/status assertions enumerate positive, negative, unchanged, unavailable, stale/cached, calculated, provider-sourced, and user-authored states without relying on color. Use the in-app Browser only for the distinct 1440×900-or-wider visual hierarchy inspection; do not duplicate the mutation matrix there.

Because shared client composition and chart sizing change the Next.js module graph and development path, `npm run test:runtime` remains required in addition to the production build owned by `npm run test:e2e`.

### Final non-duplicative gates

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:runtime
npm run test:e2e
git diff --check
```

`npm run test:e2e` owns the single production build before its isolated production-browser run, so `npm run verify` or a separate build would duplicate that gate. The listed commands execute formatting, lint, strict TypeScript, every deterministic Vitest project, the distinct Turbopack development runtime, production build/browser, and whitespace review once each. No database/migration, dependency audit, or live-provider command is applicable because schema, dependencies, lockfile, security boundary, and provider contracts do not change. Capture repository process/listener ownership before the first process-spawning gate and reconcile every agent-started server, browser, build worker, temporary listener, and isolated data directory afterward.

## Post-Design Constitution Re-check

PASS. Phase 1 introduces only transient UI models and UI contracts. Route IDs retain existing validation; both financial snapshots remain server-projected; native/FX and provider provenance remain explicit; selected-detail requests remain fixed local paths; and no sensitive state, external capability, dependency, schema, mobile/PWA behavior, or security boundary is added. The design strengthens the constitution's required master-detail density while preserving keyboard, theme, degraded-state, and process-safety obligations.

## Complexity Tracking

No constitution violation or exceptional complexity is required.
