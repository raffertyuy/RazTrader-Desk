# IBKR Hybrid CI — FAIL

- Commit tested: `5ca7dac2655dbade556c05526736be9a5d0d76c4`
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
fatal: invalid object name 'origin/main'.
node:internal/errors:985
  const err = new Error(message);
              ^

Error: Command failed: git show origin/main:src/domain/backup/backup-schema.ts
fatal: invalid object name 'origin/main'.

    at genericNodeError (node:internal/errors:985:15)
    at wrappedFn (node:internal/errors:539:14)
    at checkExecSyncError (node:child_process:925:11)
    at execFileSync (node:child_process:961:15)
    at file:///home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/ci-apply-ibkr-source-fixes.mjs:10:31
    at ModuleJob.run (node:internal/modules/esm/module_job:439:25)
    at async node:internal/modules/esm/loader:643:26
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:101:5) {
  status: 128,
  signal: null,
  output: [ null, '', "fatal: invalid object name 'origin/main'.\n" ],
  pid: 2233,
  stdout: '',
  stderr: "fatal: invalid object name 'origin/main'.\n"
}

Node.js v24.18.0
```
