# IBKR Hybrid CI — FAIL

- Commit tested: `abe87532b4dcc6b55e5ee40bea38ab801fc34074`
- Last stage: `apply IBKR source and UI fixes`
- Node: `v24.18.0`

```text
npm warn deprecated @esbuild-kit/esm-loader@2.6.5: Merged into tsx: https://tsx.hirok.io
npm warn deprecated @esbuild-kit/core-utils@3.3.2: Merged into tsx: https://tsx.hirok.io
npm warn deprecated prebuild-install@7.1.3: No longer maintained. Please contact the author of the relevant native addon; alternatives are available.
npm warn deprecated tsconfck@3.1.6: unmaintained

added 727 packages, and audited 728 packages in 20s

6 moderate severity vulnerabilities

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
file:///home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/ci-apply-ibkr-source-fixes.mjs:175
    throw new Error(`Expected source not found in ${replacement.path}: ${replacement.from}`);
          ^

Error: Expected source not found in src/infrastructure/db/schema.ts: export const marketProviders = ["YAHOO", "FIXTURE"] as const;
    at file:///home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/ci-apply-ibkr-source-fixes.mjs:175:11

Node.js v24.18.0
```
