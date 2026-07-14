# Implementation Plan: Desktop Investor Workspace Redesign

**Branch**: `002-desktop-workspace-redesign` | **Date**: 2026-07-14 | **Spec**:
[spec.md](spec.md)

**Input**: Feature specification from `specs/002-desktop-workspace-redesign/spec.md`

**Reconciliation status**: Complete. The route-backed desktop presentation, provider/provenance
surfaces, bounded legacy-PWA retirement, all five user stories, and every release gate are
implemented and reconciled in [verification.md](verification.md).

## Summary

Replace the presentation architecture with a desktop-only research and ledger workstation while
preserving the existing domain, application, persistence, provider, and `/api/v1` behavior. The
new product uses URL-addressable Watchlist, asset research, Portfolio, position, and import
workspaces inside a persistent rail/command/status shell. Dense semantic tables, master-detail
layouts, a dominant research chart, contextual editors, and a dedicated import work area replace
the prior centered card stacks, full-page drill-down state, and mobile modal compromises.

The implementation introduces no database migration, provider change, or new financial logic.
It centralizes client DTOs/controllers, creates a small desktop component system and split style
layers, makes route state safe across reload and browser history, retires manifest/offline/mobile
surfaces, and ships an idempotent one-release cleanup for the old `/sw.js` registration and
`raz-public-*` caches. Existing fixture-backed functional coverage is adapted, and new fixed-
viewport Chromium visual baselines plus desktop cross-browser, accessibility, provider-outage,
history, and PWA-retirement regressions become release gates.

## Technical Context

**Language/Version**: Strict TypeScript 6.0.3; Node.js `>=22.3.0`, with Node 24.18.0 pinned in
`.nvmrc`

**Primary Dependencies**: Existing exact pins only—Next.js 16.2.10, React/React DOM 19.2.7,
Tailwind CSS 4.3.2, Radix Dialog 1.1.19, Radix Tabs 1.1.17, Lucide React 1.24.0, SWR 2.4.2,
Lightweight Charts 5.2.0, Zod 4.4.3, and the unchanged server/domain stack. No new runtime
dependency is planned.

**Storage**: Existing local SQLite/Drizzle schema. No table, migration, backup schema, or
authoritative data-model change; URL and view state are non-authoritative presentation state.

**Testing**: Vitest 4.1.10 with Testing Library for components/controllers and Playwright 1.61.1
for fixed desktop viewports, Chromium visual comparisons, Chromium/Firefox/WebKit workflows,
provider degradation, history/deep links, and legacy-worker retirement. Existing domain,
integration, contract, performance, and security suites remain required.

**Target Platform**: Current desktop Chromium, Firefox, and WebKit-class browsers on Windows,
macOS, or Linux. Hard minimum 1280x720 CSS pixels; optimized for 1440x900 and larger. Narrow,
tablet, touch-first, mobile, installable, and offline-shell modes are unsupported.

**Project Type**: Local full-stack web application presented as a desktop browser workstation;
not a native desktop app and no longer a PWA.

**Performance Goals**:

- Cached workspace navigation and initial content become usable within one second on the
  documented reference machine.
- At 1440x900, at least ten typical Watchlist rows or eight position rows remain simultaneously
  comparable at 100% zoom.
- The 1280x720 through 2560x1440 matrix has no page-level horizontal overflow.
- Existing provider polling ceilings, 1,000-row import limits/timings, 500 ms p95 mutation gate,
  one-second cached-read gate, 5,000-event projection gate, and 20,000-bar chart gate remain.

**Constraints**:

- UI code consumes validated decimal-string/API projections and never owns financial arithmetic.
- Existing API contracts, ETags, idempotency, origin checks, input limits, provider provenance,
  backup/restore, and import tokens remain unchanged.
- No client Yahoo access, arbitrary URL, editable position balance, mixed-currency shortcut,
  fixture-as-live value, or missing-as-zero rendering.
- No manifest, new service-worker registration, offline shell, background sync, or Cache Storage
  after legacy cleanup.
- The dirty/untracked worktree is user-authored project state and must be preserved; replacements
  are limited to the planned UI, tests, PWA assets, scripts, Spec Kit artifacts, and synchronized
  documentation.

**Scale/Scope**: One local user; hundreds of assets/positions, tens of thousands of ledger
events, a 1,000-row import preview, and provider-limited chart/news history. The UI must use
bounded inner scrolling and sticky context at supported scale without introducing a new server
pagination contract in this feature.

## Constitution Check

_GATE: Passed before Phase 0 research and re-checked after Phase 1 design against constitution
2.0.0._

| Gate                             | Pre-research evidence                                                                                                                  | Post-design evidence                                                                                                                                   | Status |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| Accounting correctness           | Presentation-only scope retains the single ledger projector, exact decimals, stable ordering, snapshots, and native-currency authority | UI contract forbids authoritative arithmetic/editable balances; all exact accounting/import regressions remain gates                                   | PASS   |
| Local-first and zero-cost        | Existing Node/SQLite/Yahoo-optional operation is unchanged                                                                             | Provider-outage states remain server/SQLite backed; no new account, cloud, paid service, or dependency                                                 | PASS   |
| Architectural boundaries         | Existing APIs and client fetch boundary are reusable; current DTO duplication is a UI concern                                          | Client contracts/controllers are centralized without importing infrastructure/provider code; App Router pages remain thin                              | PASS   |
| Security and privacy             | Existing same-origin, bounded input, sanitization, safe errors, and server-only provider rules remain                                  | Legacy cleanup matches only the old same-origin script/cache namespace and never clears SQLite or unrelated browser storage                            | PASS   |
| Test evidence                    | Existing functional/domain suites provide regression protection; mobile/PWA tests conflict with the amended scope                      | Failing-first desktop route/layout/cleanup tests, visual baselines, cross-browser flows, full source gates, audits, and browser inspection are planned | PASS   |
| Accessible and honest desktop UX | Spec defines 1280x720 minimum, desktop-only notice, keyboard/themes/contrast, data density, provenance, and degraded states            | UI contract defines landmarks, table semantics, focus/navigation, no-page-overflow matrix, and non-color status; PWA removal is explicit               | PASS   |

There are no constitution violations requiring justification. Legacy cleanup is a bounded
migration from the constitution 1.0 product and is required to achieve the new prohibition.

## Architecture and Design

### Preserved boundaries

The feature does not change dependency direction:

```text
App Router pages and desktop UI
        |
        v
client API/contracts/controllers
        |
        v
existing /api/v1 transport -> application services/ports -> domain
                                              ^
                                              |
                               SQLite/Yahoo/filesystem adapters
```

- `src/domain/`, `src/application/`, `src/infrastructure/`, `drizzle/`, and `/api/v1` are
  behaviorally out of scope except for an in-scope regression fix proven necessary by the UI.
- `src/lib/client/api.ts` remains the fetch/envelope/ETag boundary.
- Component-local API DTOs move to `src/lib/client/contracts/`; data/mutation orchestration moves
  to feature controllers/hooks so new visual components remain focused and replaceable.
- Safe Markdown, exact formatting adapters, theme persistence/bootstrap, and chart domain
  calculations are reused or relocated without weakening their tests.

### URL-addressable workspace

App Router routes define durable navigation context:

| Route                  | Workspace state                                                 | Invalid selection fallback                                                               |
| ---------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `/`                    | Entry only                                                      | Replace to `/watchlist`                                                                  |
| `/watchlist`           | Watchlist grid                                                  | N/A                                                                                      |
| `/watchlist/[assetId]` | Selected valid resolved asset research, whether or not a member | Replace to `/watchlist` only when missing/inaccessible, with an announced bounded notice |
| `/portfolio`           | Portfolio summary/grid                                          | N/A                                                                                      |
| `/portfolio/[assetId]` | Selected current position                                       | Replace to `/portfolio` with an announced bounded notice                                 |
| `/portfolio/import`    | Addressable import Source workspace                             | Preview/Confirm/Result are ephemeral and fall back to Source with an explanation         |

Primary navigation uses links. Row selection pushes a history entry; replacing invalid or
default entry state avoids a history loop. Sort/filter may use bounded search parameters when it
improves repeatability; unsaved form contents, CSV bytes, preview/restore tokens, decisions,
confirmations, and idempotency keys remain in memory and are never serialized into navigation.
Malformed workspace paths replace to `/watchlist`. Dirty editors use a shared Stay/Discard
interceptor for links and Back, plus native `beforeunload`; version conflicts preserve the draft.
Browser Back uses a tagged same-URL history pair created only while dirty: the first Back lands on
the guard base without changing route, Stay returns to the guard top, and Discard performs one
guarded second Back. Because History entries cannot be deleted, save/clean close retires the pair;
monotonic app entry indices and pair IDs let later Back/Forward traversal automatically skip the
partner entry so there is no observable duplicate, request, prompt, or mutation. This is proven
across engines without relying on an unsupported App Router blocking API.

### Desktop shell and visual system

The desktop canvas is a fixed application grid:

```text
┌──────────────┬───────────────────────────────────────────────────────┐
│ 216px rail   │ 52px command bar                                    │
│              ├───────────────────────────────────────────────────────┤
│ primary nav  │ full-height workspace canvas                         │
│ utilities    │ tables / chart / master-detail panels                │
│              ├───────────────────────────────────────────────────────┤
│              │ 28px local/provider/disclaimer status strip          │
└──────────────┴───────────────────────────────────────────────────────┘
```

- Server/initial client output is a neutral non-private measuring state; feature controllers do
  not mount until the viewport is known. A direct load below 1280x720 then renders only the
  desktop-required notice. Crossing below the
  threshold after mount keeps drafts mounted, makes the workspace inert, moves focus into the
  notice, and restores focus when the viewport is supported again without causing a request.
- Main workspace uses remaining width/height; sticky headers and labeled inner scroll regions
  keep identity/actions visible. Semantic HTML tables are preferred over custom ARIA grids.
- New style layers are `tokens.css`, `base.css`, and feature/component CSS Modules. During staged
  migration the existing 1,926-line stylesheet is retained as `legacy.css` so unfinished routes
  remain testable; its import and mobile breakpoint are removed only after every replacement
  workspace passes.
- Tokens use a graphite/navy shell, warm neutral light canvas, restrained charcoal dark canvas,
  copper/amber accent, 4–8px radii, one-pixel dividers, minimal overlay-only shadows, 13–14px body
  and table text, 11–12px metadata, 22–28px titles, tabular numerals, and explicit positive/
  negative/status icons or labels. All final token pairs are objectively contrast-tested.
- Reduced-motion preference disables non-essential movement. No gradient, glass, giant pill,
  touch-target inflation, hamburger, bottom tab, or card-stack fallback is introduced.

### Feature workspaces

**Watchlist** uses a toolbar and semantic table with compact rows, sticky heading, explicit
manual order plus keyboard Up/Down alternatives, sort/filter, add, refresh, and row menu. Compact
source/freshness text remains visible; full timing details are available in the selected row or
research header without dropping required provenance.

Global search shows exchange/type/currency before action. `Open research` navigates without
changing membership; `Add to Watchlist` is a separately labelled mutation and never creates a
position or ledger event.

**Asset research** uses a quote/provenance strip, a chart-led grid (flexible dominant chart plus
304px facts rail), compact range/interval/indicator controls, and lower dividend/earnings/
analyst/news regions. Lightweight Charts is created once per mounted selection, resized through
its supported auto-size/observer path, themed with `applyOptions`, and fully unsubscribed/removed
on cleanup. The existing keyboard latest-point and table alternative remain.

**Portfolio** uses one base aggregate strip, a clearly subordinate conversion explanation and
authoritative native subtotals, then a dense positions table. The current duplicate card
hierarchy is removed.

**Position workspace** uses a metrics strip and a roughly 65/35 ledger/planning split. Ledger
rows show stable order and projected-after-event audit values. Create/edit opens a right drawer;
delete/reset and restore replacement use explicit blocking confirmation dialogs. Thesis uses
view/edit modes; personal targets remain structured and distinct from provider analyst facts.
The route reuses the provider-neutral asset-detail controller/endpoint for analyst facts rather
than expecting the position projection to contain them.

**Import** becomes a route-backed Portfolio sub-workspace with Source → Preview → Confirm →
Result step navigation, a sticky counts/issues summary, frozen identity/decision context, bounded
table scrolling, and sticky actions. Preview tokens and exact CSV bytes remain memory-only and
confirmation reuses the existing contract. Only Source survives a route load; reload/direct entry
from any later ephemeral state resets safely to Source and explains why nothing was replayed.

**Settings and data safety** remain focused desktop drawers/dialogs. The status strip carries
compact local/provider/disclaimer information; full explanatory text remains available through
an accessible notice panel.

### Legacy PWA retirement

`PwaProvider`, manifest/offline routes, worker source, install/update UI, PWA-only icons/scripts,
mobile projects, and `test:pwa` are removed. The one-release `LegacyPwaRetirement` client boundary
invokes the pure `cleanupLegacyPwa` operation, which:

1. returns safely when worker/cache APIs are unavailable;
2. enumerates same-origin registrations;
3. unregisters only root-scope registrations with at least one worker slot and with every present
   active/waiting/installing script URL exactly equal to the old same-origin `/sw.js`;
4. deletes only Cache Storage keys beginning `raz-public-`;
5. uses settled/idempotent error handling and never clears local/session storage, IndexedDB,
   cookies, SQLite, or any other cache/registration.

If an eligible worker still controls the document after successful retirement, cleanup may issue
one loop-guarded same-URL reload before editors become interactive. Failure exposes bounded
retry/manual-reload guidance and never widens matching. The cleanup never registers a replacement
worker.

The final CSP uses `worker-src 'none'` and `manifest-src 'none'`; removing the old permissive
directives without explicit denial would inherit same-origin permission from `default-src`.

The old `/sw.js`, offline document, and manifest return ordinary not-found responses after the
release. OS/browser shortcuts are documented for manual removal. Provider-offline operation
continues through SQLite and is tested independently from browser/server-unreachable behavior.

## API, Data, and Interaction Contracts

- The published `/api/v1`, backup v1, AI context v1, CSV import v1, and market-provider contracts
  remain unchanged; contract tests prove this redesign does not alter transport semantics.
- [data-model.md](data-model.md) defines non-persistent workspace route/view/cleanup state and
  explicitly records that no SQLite migration is required.
- [contracts/desktop-workspace.md](contracts/desktop-workspace.md) defines route restoration,
  landmarks, layout/density, tables, focus, overlay, degraded-state, and PWA-retirement behavior.
- Decimal strings become JavaScript numbers only in the existing chart display adapter after
  validation. Right-aligned formatted text never feeds back into a mutation payload.

## Testing Strategy

### Failing-first component/controller tests

- Desktop viewport guard at, below, and above 1280x720.
- Active navigation/landmarks, route-derived selection, invalid-ID recovery, Back/Forward, and
  no confirmation/token serialization.
- Dirty Stay/Discard navigation, native reload warning, draft-preserving concurrency recovery,
  below-minimum draft preservation, and focus restoration.
- Semantic dense table columns, row action names, keyboard reorder, focus return, and
  non-color/provenance content.
- Summary/native FX hierarchy; ledger drawer and destructive dialogs; dedicated import steps.
- Theme tokens and chart theme application/cleanup.
- Legacy cleanup exact script/cache matching, unrelated-state preservation, idempotency, and
  missing browser APIs.
- Restricted-import/source-boundary coverage scans new client directories for provider,
  infrastructure/database, arbitrary-network, authoritative-arithmetic, and unsafe-markup paths.

### Existing source regression

All accounting, import, backup, provider/cache, currency, security, preferences, and API suites
remain. Old component tests are rewritten around observable desktop behavior while retaining
ETag, idempotency, origin, reset, rollback, sanitization, and provenance assertions. PWA-only and
touch/mobile-only assertions are removed only after equivalent new-scope evidence exists.

### Playwright and visual evidence

- `desktop-chromium` uses 1440x900 for the full suite; targeted `desktop-min-chromium` (1280x720)
  and `desktop-wide-chromium` (1920x1080) projects run layout coverage, while Firefox/WebKit at
  1280x720 run the complete cross-browser keyboard action-class workflow in both light and dark
  themes. The layout spec also resizes to
  2560x1440 and each below-minimum boundary. Firefox and WebKit execute the complete keyboard
  action-class matrix, not only navigation smoke. Every shipped desktop project explicitly allows
  service workers so an accidental registration remains observable.
- Chromium-only `toHaveScreenshot` baselines cover Watchlist, asset research, Portfolio,
  position, ledger drawer, import preview, and destructive restore/confirmation in deterministic
  fixture state in both light and dark themes. Firefox/WebKit ignore snapshot assertions.
- Snapshot paths use the explicit
  `tests/e2e/desktop-visual.spec.ts-snapshots/{arg}-{projectName}-{platform}{ext}` template;
  animations/transitions are disabled by
  Playwright assertions, deterministic locale/timezone/fixtures remain fixed, and explicit
  readiness attributes replace timing sleeps. Baseline updates use a separate intentional
  command and require visual review.
- One Chromium migration case injects deterministic Service Worker/Cache Storage API doubles
  before application code, then asserts that the root client invokes only scoped retirement,
  preserves unrelated state, never calls `register`, and exposes no worker/manifest/offline
  resource. Pure unit tests remain the authority for exact identity matching, real API shapes,
  failure, and unavailable-API cases; the final `/sw.js` remains an ordinary not-found response.
- `desktop-performance.spec.ts` warms deterministic workspaces backed by browser-installed API
  fixtures, samples navigation to the first enabled control/row, uses browser performance
  observation for the fixed scroll/select/chart sequence, and asserts the one-second, 100 ms p95,
  and 200 ms long-task thresholds on the documented reference environment. The browser test
  measures production UI routing/rendering with constant inputs; real SQLite cached-read scale is
  covered separately by `tests/integration/performance/supported-scale.test.ts`.

**Reference performance profile and protocol**:

- Workstation: Windows 11 Home x64 build 10.0.26200; Intel Core i7-14650HX (16 cores/24 logical
  processors); 31.6 GiB RAM; WD PC SN5000S NVMe SSD; AC power using the Windows Performance plan.
- Runtime: Node 24.18.0 from `.nvmrc`, Playwright 1.61.1 bundled Chromium revision 1228, production
  `next build`/loopback server, one Playwright worker, no DevTools, CPU/network throttling, trace,
  video, or screenshot capture during samples.
- Browser/data: 1440x900 CSS pixels, device scale factor 1, fixed `en-US` locale and
  `Asia/Singapore` timezone, an isolated database configured for the production app process, and
  deterministic dense API fixtures installed by the browser. One unmeasured traversal primes the
  application, route, and browser caches; this run does not claim database or provider latency.
- Sampling: measure five subsequent cached navigations per primary workspace from navigation
  start until the first data row and primary action are both visible/enabled; every sample must be
  `<=1000 ms`. Repeat the fixed Watchlist scroll → row selection → chart range/zoom sequence 20
  times, collect Chromium Event Timing durations, calculate nearest-rank p95, and require
  `<=100 ms`. A buffered Long Tasks observer runs for the entire interaction sample and rejects
  any scripting task `>200 ms`.
- Evidence: the passing test attached detected OS/CPU/logical-core/RAM/Node/Playwright/Chromium/
  power-plan metadata and raw samples under ignored Playwright output. T088 copied the exact
  summary to [verification.md](verification.md); raw browser results are not retained in tracked
  feature artifacts. A run on another machine is useful diagnostic evidence but cannot close
  SC-012 unless the profile is re-specified through the planning lifecycle.
- Every affected acceptance flow is also inspected in a running production build through the
  available browser automation surface, including console and unexpected network failures.

## Planned Commands

```text
npm ci
npm run db:migrate
npm run format:check
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:contract
npm run test:coverage
npm run build
npm run test:e2e:install
npm run test:visual
npm run test:e2e
npm run verify
npm audit --omit=dev --audit-level=high
npm audit --audit-level=high
npm run test:provider:live
npm run ai:context -- --pretty
```

Baseline updates use the documented explicit `npm run test:visual -- --update-snapshots` workflow,
are visually reviewed, and are never part of `verify`. `test:pwa` and `icons:generate` are removed.
The optional live provider smoke remains outside deterministic verification. Existing loopback
development/production and warned LAN commands remain unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/002-desktop-workspace-redesign/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── desktop-workspace.md
├── checklists/
│   ├── requirements.md
│   └── desktop-ux.md
├── tasks.md
└── verification.md
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── (workspace)/
│   │   ├── layout.tsx
│   │   ├── watchlist/
│   │   │   ├── page.tsx
│   │   │   └── [assetId]/page.tsx
│   │   └── portfolio/
│   │       ├── page.tsx
│   │       ├── import/page.tsx
│   │       └── [assetId]/page.tsx
│   ├── api/v1/                 # unchanged thin transport adapters
│   ├── globals.css             # imports only token/base layers
│   ├── layout.tsx
│   └── page.tsx                # replace to /watchlist
├── components/
│   ├── workspace/              # rail, command/status bars, viewport guard, cleanup
│   └── ui/                     # button, badge, table, panel, drawer, dialog, states
├── features/
│   ├── watchlist/              # table, search, controller
│   ├── research/               # quote strip, chart, facts, dividends/news
│   ├── portfolio/              # summaries and position table/workspace
│   ├── ledger/                 # audit table, event drawer, confirmations, controller
│   ├── planning/               # thesis and target panels/editors/controller
│   ├── market-data/            # exact display values and provenance presentation
│   ├── import/                 # dedicated staged workspace
│   ├── data-management/        # backup/restore
│   └── preferences/            # settings drawer
├── lib/client/
│   ├── api.ts                  # existing request boundary
│   └── contracts/              # centralized provider-neutral response types
└── styles/
    ├── tokens.css
    └── base.css

tests/
├── unit/components/            # new shell/table/route/cleanup/chart tests
├── integration/                # existing behavior regression
└── e2e/
    ├── desktop-layout.spec.ts
    ├── accessibility-desktop.spec.ts
    ├── desktop-visual.spec.ts
    ├── navigation-history.spec.ts
    ├── cross-browser.spec.ts
    ├── provider-outage.spec.ts
    ├── desktop-performance.spec.ts
    ├── legacy-pwa-retirement.spec.ts
    ├── desktop-visual.spec.ts-snapshots/
    └── existing functional specs rewritten for routes/desktop semantics

public/                         # ordinary favicon artwork only; no sw/offline/PWA assets
docs/
├── desktop-workspace.md
├── architecture.md
├── testing.md
├── security.md
└── regression-test.md
```

**Structure Decision**: A route group shares one persistent desktop shell while each addressable
workspace owns its client controller and visual components. Central client contracts remove the
current coupling between API shapes and old visual folders. Split tokens/base/CSS Modules replace
the monolith without adding a design-system dependency. Server/domain structure remains stable.

## Implementation Sequence and Gates

1. Add failing desktop shell/route/viewport/security-boundary tests and add desktop Playwright
   projects while retaining legacy PWA/mobile evidence until replacement retirement tests exist.
2. Centralize client contracts/controllers and create the new token/base/UI primitive layers.
3. Implement App Router workspace routes, persistent shell, provider/status/disclaimer, settings,
   and safe legacy cleanup; prove route/history/minimum-viewport behavior.
4. Rebuild Watchlist table and asset research/chart hierarchy; pass US2 component/E2E/visual gates.
5. Rebuild Portfolio summary/table, position ledger/planning workspace, contextual editors, and
   confirmations; pass exact financial and US3 browser regressions.
6. Move import to a dedicated route and rebuild backup/restore/data-safety UX; pass exact sample,
   rollback, and restore gates.
7. Add failing cleanup/outage/performance/cross-browser tests, then remove manifest/offline/
   worker/mobile artifacts, projects, and commands only after equivalent retirement evidence
   passes; rewrite all remaining functional browser selectors.
8. Synchronize README, AGENTS, architecture, testing, security, cache, regression, and new desktop
   workspace docs; run every source/browser/visual/audit gate and reconcile evidence.

Each phase runs targeted tests and a production build before the dependent phase. Failed layout
or interaction approaches are simplified at the root rather than patched with mobile overrides.

## Complexity Tracking

No constitution violations or exceptions are planned.

| Design choice                              | Why required                                                                                                                  | Simpler alternative rejected because                                                                                        |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Addressable workspace routes               | Safe reload/history/deep links are explicit acceptance requirements                                                           | Keeping all selection in root React state repeats the current context-loss problem                                          |
| Tagged same-URL dirty-history pair         | App Router has no supported cancellable blocker and History entries cannot be deleted, while dirty Back must not lose a draft | Ignoring Back, attempting to cancel `popstate`, or claiming physical cleanup would make the acceptance rule unimplementable |
| Split feature controllers and UI contracts | Preserve mutation/ETag/import behavior while replacing visual composition                                                     | Rewriting large mixed orchestration/render components directly creates financial and concurrency regression risk            |
| One-release scoped PWA cleanup             | Existing browsers may retain registrations after source deletion                                                              | Deleting `/sw.js` and manifest alone does not retire already persistent browser registration/cache state                    |
| Deterministic visual baselines             | “Completely redo UI/UX” needs repeatable evidence beyond functional selectors                                                 | Manual screenshots alone are not a regression gate and cross-browser pixel baselines are too unstable                       |
