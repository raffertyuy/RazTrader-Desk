# Quickstart: Verify Lean Tests, Rebrand, and Publication

## Preconditions

- Use Node.js 24.18.0 from the repository-pinned NVM directory.
- Preserve existing dependencies and lockfile versions.
- Do not use real portfolio data or the live Yahoo provider.
- Do not stage or commit until all product/test work, verification, and feature reconciliation are complete.

```powershell
$env:Path = "$env:NVM_HOME\v24.18.0;$env:Path"
node --version
```

## Inventory checks

List the retained deterministic and browser cases and compare them with the feature limits:

```powershell
npx vitest list
npx playwright test --list --project=desktop-chromium
npx playwright test --list --project=runtime-chromium tests/e2e/runtime-security.spec.ts
```

Expected:

- no more than 300 deterministic cases in no more than 60 files;
- no more than 14 production Chromium cases;
- two Playwright projects total;
- no visual snapshot directory or visual test command;
- every protected contract group has a retained owner.

## Final gates

Run each distinct gate once:

```powershell
npm run verify
npm run test:runtime
npm run test:e2e
npm audit --audit-level=high
```

`verify` already performs formatting, lint, strict type checking, deterministic tests, and the production build. The runtime and production browser commands add distinct server/browser evidence.

## Branding and compatibility checks

- Scan active source/config/current docs for the old display name.
- Allow old literals only in completed historical specs or exact legacy compatibility references.
- Confirm the database filename, backup/AI schema IDs, browser keys, process singletons, and legacy cleanup identifiers are unchanged.
- Start the built app and inspect its browser title and workspace brand.

## Publication handoff

After every feature task/checklist and gate passes, leave Spec Kit and use the separately authorized GitHub publishing workflow:

1. Review `git status --short` and the intended complete initial-import scope.
2. Stage the complete intended repository.
3. Review `git diff --cached --stat`, `git diff --cached --check`, blocked paths, likely secrets, and large files.
4. Commit once with a terse product-level message.
5. Add the requested GitHub URL as `origin`.
6. Establish local `main` at the verified commit and push `main` with upstream tracking.
7. Confirm the remote `main` commit equals local `HEAD` and report the hash outside the commit.

Do not create a pull request or deployment.
