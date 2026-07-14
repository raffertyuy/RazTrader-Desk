# Implementation Plan: Reliable Desktop Workflows and Table UX

**Branch**: `006-repair-desktop-workflows` | **Date**: 2026-07-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/006-repair-desktop-workflows/spec.md`

## Summary

Repair the production Watchlist contract by resolving partial provider candidates through the already cached trusted search result plus quote-backed currency confirmation, completing the existing pending-asset enrichment lifecycle, and deriving mutation preconditions only from ordered membership state. Replace the fixed-width shared table with a bounded, accessible, browser-persisted layout contract; then use the recovered width to remove duplicate Watchlist columns, integrate navigation into the top command bar, give the ledger a full-width row, collapse raw research values, wire every saved preference to its consumer, and reuse the existing decimal-safe directional presentation throughout Portfolio.

## Technical Context

**Language/Version**: TypeScript 6.0.3 in strict mode; Node.js 24.18.0

**Primary Dependencies**: Next.js 16.2.10 App Router, React 19.2.7, SWR 2.4.2, Zod 4.4.3, better-sqlite3 12.11.1, lightweight-charts 5.2.0, existing CSS Modules and UI primitives

**Storage**: Existing local SQLite asset/watchlist/preferences/cache records; new presentation-only table widths in versioned browser `localStorage`; no schema migration and no Cache Storage

**Testing**: Vitest 4.1.10 unit/component/integration/contract projects; Playwright 1.61.1 Chromium; requested Playwright MCP acceptance at 1280×720 and one wider desktop

**Target Platform**: Private single-user local desktop workspace in current Chromium-class browsers on loopback HTTP; minimum 1280×720 CSS pixels

**Project Type**: Local-first full-stack desktop web application

**Performance Goals**: Resize feedback follows pointer/keyboard input without network activity; one stored write is committed at resize completion; table and navigation changes introduce no page-level horizontal overflow; asset add does not repeat a live search and performs at most one quote confirmation for a partial candidate

**Constraints**: Preserve ordered-ledger and decimal authority; never trust client metadata; keep same-origin mutation controls and fixed provider hosts; no dependency or schema change; offline/provider failure remains explicit; preserve all pre-existing worktree edits and the user-started server

**Scale/Scope**: Existing bounds of up to 500 Watchlist memberships, 1,000 imported rows, current Portfolio/ledger sizes, three customizable primary tables, six major desktop workspace journeys, and one local operator

## Constitution Check

_Pre-design gate: PASS. Post-design gate: PASS._

- **Accounting correctness — PASS**: No accounting rule, event ordering, snapshot semantics, native-currency subtotal, or FX calculation changes. Result direction continues to inspect validated decimal strings through the existing `ChangeValue` adapter; neutral amounts remain neutral.
- **Local-first and zero-cost — PASS**: SQLite remains authoritative, column layout uses optional local browser storage, and all core screens remain useful with cached/pending/unavailable provider states. No cloud, paid service, auth, or brokerage capability is added.
- **Architectural boundaries — PASS**: Yahoo remains behind `MarketDataProvider` and `MarketDataService`; `MarketWorkspaceService` confirms candidate identity/currency; `AssetRepository` persists canonical metadata; HTTP handlers own ETags; React/CSS own presentation preferences. Provider records do not enter financial calculations or client authority.
- **Security and privacy — PASS**: Search/resolve inputs retain strict schemas and fixed providers; resolution reuses a server-cached normalized candidate and bounded quote request rather than trusting client-supplied metadata. `localStorage` stores only validated column IDs and integer pixel widths. Same-origin, content-type, payload, URL, Markdown, and private-error boundaries remain unchanged.
- **Test evidence — PASS**: Add focused service/contract regressions for partial resolution, pending enrichment, and stable ETags; one component owner for width validation/pointer-keyboard/reset/storage behavior; update existing Watchlist/Portfolio/Ledger/research/settings browser journeys rather than adding a parallel matrix. Final commands are non-duplicative: `npm run verify`, `npm run test:runtime`, `npm run test:e2e`, and `npm audit --audit-level=high`, executed only when the user-started `.next` process can be preserved or has exited.
- **Accessible and honest desktop UX — PASS**: Resize separators are labelled, keyboard-operable, bounded, and announced; gain/loss uses text and icons as well as color; focus stays visible; raw values remain in a labelled disclosure/table; themes and provenance states remain explicit. The top navigation is persistent desktop chrome, not mobile navigation. Legacy-PWA cleanup is untouched.

## Project Structure

### Documentation (this feature)

```text
specs/006-repair-desktop-workflows/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── table-layout.md
│   └── watchlist-mutations.md
├── checklists/
│   ├── requirements.md
│   └── ux-regression.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── application/services/
│   ├── market-workspace-service.ts       # partial resolution and pending enrichment
│   └── watchlist-service.ts              # stable membership projection
├── app/api/v1/watchlist/
│   └── handlers.ts                       # membership-only ETag contract
├── components/
│   ├── ui/
│   │   ├── data-table.tsx                # width, resize, reset, async reorder contract
│   │   ├── table-layout.ts               # validated versioned browser width preferences
│   │   └── data-table.module.css
│   └── workspace/
│       ├── desktop-shell.tsx
│       ├── desktop-navigation.tsx
│       ├── workspace-command-bar.tsx
│       └── desktop-shell.module.css       # persistent horizontal chrome
├── features/
│   ├── preferences/                       # consumer wiring and cache invalidation
│   ├── watchlist/                         # add/reorder states and compact status column
│   ├── portfolio/                         # directional results and full-width ledger layout
│   ├── ledger/                            # resizable table and wrapped audit details
│   └── research/                          # collapsed chart values and balanced evidence columns
├── infrastructure/
│   ├── composition-root.ts               # explicit pending enrichment during manual refresh
│   └── repositories/asset-repository.ts   # existing safe in-place canonical update
└── lib/client/contracts/                  # existing DTOs; no portable storage-contract change

tests/
├── unit/
│   ├── application/                       # partial/pending resolution behavior
│   └── components/                        # table layout and directional presentation
├── integration/api/                       # stable ETag and route behavior
└── e2e/                                   # existing journeys updated, not duplicated
```

**Structure Decision**: Keep the existing UI/transport → application/ports → domain direction. Browser layout state remains a generic UI concern; provider confirmation remains server-only; SQLite mutation remains in existing repositories. No new package, database table, or financial abstraction is warranted.

## Phase 0: Research Decisions

All implementation unknowns are resolved in [research.md](research.md). The selected design deliberately avoids a client metadata claim, a database table for cosmetic preferences, a volatile whole-snapshot ETag, a second browser test matrix, and a mobile/collapsible-navigation system.

## Phase 1: Design and Contracts

- [data-model.md](data-model.md) defines stable membership revision input, asset metadata transitions, table layout preference validation, and directional presentation states.
- [contracts/watchlist-mutations.md](contracts/watchlist-mutations.md) defines partial candidate resolution, in-place pending enrichment, stable ETags, and truthful async reorder behavior.
- [contracts/table-layout.md](contracts/table-layout.md) defines per-table width persistence, bounds, pointer/keyboard interaction, reset, and overflow semantics.
- [quickstart.md](quickstart.md) maps focused checks and requested Playwright acceptance scenarios without touching the operator database.

## Implementation Sequence

1. Add failing regression evidence for partial search candidates, pending existing assets, and quote-age-independent Watchlist ETags.
2. Repair server resolution/enrichment and Watchlist preconditions; then make reorder UI await success and prevent overlap.
3. Add the generic table layout preference/resize contract and component evidence; adopt reviewed defaults in Watchlist, Portfolio, and Ledger.
4. Apply coherent workspace changes: merge duplicate Watchlist status columns, top-integrated navigation, full-width ledger with wrapped audit detail, collapsed chart values, balanced research evidence, and Portfolio directional results.
5. Wire settings consumers, immediate Portfolio invalidation, and import-timezone reset semantics; update existing fixture/browser assertions for the repaired contracts and the pre-existing display-format work.
6. Execute focused checks, then requested Playwright MCP acceptance, then non-duplicative full gates when process ownership permits; reconcile artifacts and process inventory.

## Verification Strategy

### Focused implementation checks

```powershell
npx vitest run --project node-unit tests/unit/application/market-workspace-service.test.ts
npx vitest run --project contract tests/integration/api/asset-routes.test.ts tests/integration/api/user-domain-routes.test.ts
npx vitest run --project jsdom-components tests/unit/components/data-table.test.tsx tests/unit/components/market-data-values.test.tsx
npx vitest run --project jsdom-components tests/unit/components/preferences-consumers.test.tsx
```

Only commands whose files exist after task generation are run; equivalent existing owners are extended instead of creating ceremonial files.

### Browser acceptance

Use Playwright MCP against an isolated or fixture-backed local session at exactly 1280×720, then inspect one wider desktop. Exercise Watchlist add/up/down/remove/refresh and width persistence; Portfolio colors/widths/base-currency update; ledger create/edit/delete and bounded scrolling; research disclosure; import source/preview/confirm safety; backup/restore preview cancellation; settings/theme; navigation/history; console and failed local requests. Live Yahoo observation is separate and never substitutes for deterministic evidence.

### Full non-duplicative gates

```powershell
npm run verify
npm run test:runtime
npm run test:e2e
npm audit --audit-level=high
```

`verify` already owns format, lint, typecheck, deterministic Vitest projects, and production build. It is not followed by duplicate constituent commands. Because the baseline includes a user-started Next dev tree on `.next`, build/runtime commands wait until that process exits or explicit authority permits a safe stop; they are never started concurrently against the same generated directory.

## Post-Design Constitution Re-check

PASS. The design introduces no financial, schema, dependency, provider-host, auth, privacy, PWA, or hosted-runtime expansion. Stable membership preconditions strengthen correctness; quote-backed identity confirmation strengthens provider trust; local presentation preferences contain no private domain data; desktop layout changes preserve keyboard access, honest missing values, and provenance.

## Complexity Tracking

No constitution violation or exceptional complexity is required.
