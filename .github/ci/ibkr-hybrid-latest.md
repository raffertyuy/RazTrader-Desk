# IBKR Hybrid CI — FAIL

- Commit tested: `a910b76b102996cbaa552d223c314a73bce3d385`
- Last stage: `apply IBKR source fixes`
- Node: `v24.18.0`

```text
npm warn deprecated @esbuild-kit/esm-loader@2.6.5: Merged into tsx: https://tsx.hirok.io
npm warn deprecated @esbuild-kit/core-utils@3.3.2: Merged into tsx: https://tsx.hirok.io
npm warn deprecated prebuild-install@7.1.3: No longer maintained. Please contact the author of the relevant native addon; alternatives are available.
npm warn deprecated tsconfck@3.1.6: unmaintained

added 727 packages, and audited 728 packages in 17s

6 moderate severity vulnerabilities

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
file:///home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/ci-apply-ibkr-source-fixes.mjs:106
const bindingTable = `export const assetProviderBindings = sqliteTable(
                     ^

ReferenceError: bounded is not defined
    at file:///home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/ci-apply-ibkr-source-fixes.mjs:106:22
    at ModuleJob.run (node:internal/modules/esm/module_job:439:25)
    at async node:internal/modules/esm/loader:643:26
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:101:5)

Node.js v24.18.0
```
