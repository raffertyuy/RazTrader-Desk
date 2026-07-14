# Research: Reliable Local Runtime Defaults

## Decision 1: Set the default port through the Next.js CLI

**Decision**: Add `--port 3100` to the four application entry-point scripts. Preserve intentional
custom ports through an appended CLI override and require a matching `RAZ_APP_ORIGIN`.

**Rationale**: Official Next.js 16.2.9 documentation—the closest indexed patch to the pinned
16.2.10—states that `next dev` and `next start` accept `-p`/`--port`, while `PORT` cannot be read
from `.env` because the HTTP server initializes before environment files load. An explicit port
also disables silent automatic retry, which prevents the browser origin and accepted origin from
drifting apart.

**Alternatives considered**:

- Put `PORT=3100` in `.env.local`: rejected because Next.js does not load it early enough.
- Add a cross-platform environment helper dependency: rejected because the CLI already provides
  the behavior without a dependency.
- Let Next.js retain 3000 and rely on each shell to export `PORT`: rejected because the requested
  outcome is a repository default.

## Decision 2: Add `unsafe-eval` only to development CSP

**Decision**: Generate security headers per runtime mode and append `'unsafe-eval'` only to the
development `script-src` directive.

**Rationale**: Official Next.js CSP guidance explicitly uses
`process.env.NODE_ENV === 'development'` to add `'unsafe-eval'`. React uses evaluation in
development for debugging and reconstructed call stacks; production does not require it. The
reproduced browser/server logs match that documented failure exactly.

**Alternatives considered**:

- Remove CSP in development: rejected because retaining all unaffected directives catches policy
  regressions and keeps local behavior close to production.
- Add `'unsafe-eval'` to every environment: rejected as an unnecessary production weakening and a
  constitution violation.
- Ignore the console error: rejected because the documented normal development path must be clean.

## Decision 3: Fail before native-module ABI errors

**Decision**: Align package engine metadata with `.nvmrc`, enforce it for installation, and add a
small public-safe preflight to runtime-sensitive commands.

**Rationale**: The active shell used Node 26.4.0 while `better-sqlite3` was installed for the pinned
Node 24.18.0 ABI. Detecting the mismatch before migration/startup gives an actionable outcome and
prevents a native stack/path leak.

**Alternatives considered**:

- Rely only on `.nvmrc`: rejected because Windows PowerShell does not activate it automatically.
- Rebuild native modules under any active Node version: rejected because it makes the tested runtime
  nondeterministic and can break again when shells switch.
- Print the complete native exception: rejected because it exposes local paths/stacks and violates
  the public-error boundary.

## Decision 4: Separate development and production browser evidence

**Decision**: Add a focused `test:runtime` Playwright command that launches development on an
isolated database and inspects CSP plus browser/server errors. Keep the normal E2E runner on a
production build and assert the production CSP there.

**Rationale**: Unit tests prove deterministic header generation, but the original defect occurred
only after React development code executed in a real browser. The development smoke closes that
gap without weakening or replacing the complete production matrix.

**Alternatives considered**:

- Manual-only browser inspection: rejected because it is not repeatable release evidence.
- Run the entire cross-browser suite in development: rejected as disproportionate; the compatibility
  defect is Chromium-observable and production cross-browser coverage already exists.

## Sources

- Context7 `/vercel/next.js/v16.2.9`, Next.js CLI documentation: `--port` and `PORT` behavior,
  including the prohibition on configuring `PORT` in `.env`.
- Context7 `/vercel/next.js/v16.2.9`, official Content Security Policy guide: development-only
  `'unsafe-eval'` guidance.
- Repository evidence: `.nvmrc`, `package.json`, `.npmrc`, `next.config.ts`, `.env.example`,
  `src/lib/config/env.ts`, `scripts/migrate.ts`, and `.next/dev/logs/next-development.log`.
