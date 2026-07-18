# IBKR Hybrid CI — FAIL

- Commit tested: `e288529483bffe4c15b82850a0f7af22173a5773`
- Last stage: `apply IBKR source and UI fixes`
- Node: `v24.18.0`

```text
npm warn deprecated @esbuild-kit/esm-loader@2.6.5: Merged into tsx: https://tsx.hirok.io
npm warn deprecated @esbuild-kit/core-utils@3.3.2: Merged into tsx: https://tsx.hirok.io
npm warn deprecated prebuild-install@7.1.3: No longer maintained. Please contact the author of the relevant native addon; alternatives are available.
npm warn deprecated tsconfck@3.1.6: unmaintained

added 727 packages, and audited 728 packages in 19s

6 moderate severity vulnerabilities

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
file:///home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/ci-apply-ibkr-doc-fixes.mjs:55
    throw new Error(`Expected documentation source not found in ${replacement.path}: ${replacement.from}`);
          ^

Error: Expected documentation source not found in docs/architecture.md: selects `yahoo`, `offline`, or
 guarded `fixture` provider mode
    at file:///home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/ci-apply-ibkr-doc-fixes.mjs:55:11

Node.js v24.18.0
```
