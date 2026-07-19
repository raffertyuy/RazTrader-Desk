# Desktop workspace route group

This route group owns the persistent desktop shell for `/watchlist` and `/portfolio` routes. It
contains Watchlist entry, asset research, Portfolio Overview, current-position, and
portfolio-import pages. Its shared layout enforces the 1280x720 desktop viewport, global
navigation, route-resource recovery, notices, theme/provider status, and dirty-state contracts.

`WorkspaceChrome` wraps the four primary market locations in `MarketWorkspaceFrame`:

| Location               | Right-hand detail context                                                  |
| ---------------------- | -------------------------------------------------------------------------- |
| `/watchlist`           | Empty/search entry, or replace once to the first manual-order member       |
| `/watchlist/[assetId]` | Embedded member or non-member asset research                               |
| `/portfolio`           | Portfolio Overview with native, converted, FX, and holdings evidence       |
| `/portfolio/[assetId]` | Embedded position market context, ledger audit, thesis, targets, and facts |

The frame persists one `useWatchlist` snapshot and one `usePortfolio` snapshot for both labelled
navigator groups. Route pages own only the selected detail resources. Real links keep selection
shareable and restore it through reload, Back, and Forward; no private drafts, values, provider
payloads, or mutation authority enter the route. SWR prior data is adopted only when the embedded
asset/position identity matches the route. Settled missing resources use bounded one-way fallback;
transient reads retain the route and offer Retry.

`/portfolio/import` intentionally bypasses the market split frame. Import, Settings, ledger,
thesis, and target editors retain their existing dirty-navigation protection. This route group
adds no mobile/tablet layout, backend aggregate, storage, financial calculation, or provider
access.

For a final UI composition check, run each distinct gate once:

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:runtime
npm run test:e2e
git diff --check
```

The runtime wrapper owns development/Turbopack coverage; the E2E wrapper owns the single
production build and browser run. Do not add `npm run verify` or a separate build on the unchanged
tree.
