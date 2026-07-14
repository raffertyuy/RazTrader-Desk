# Implementation Plan: Reliable Local Runtime Defaults

**Branch**: `003-fix-local-runtime` | **Date**: 2026-07-14 | **Spec**:
[spec.md](spec.md)

**Input**: Feature specification from `specs/003-fix-local-runtime/spec.md`

## Summary

Make port 3100 the explicit default for all local and trusted-LAN Next.js entry points, align the
server-side accepted-origin default and operator environment templates, and fix development mode by
adding the officially documented `unsafe-eval` compatibility token only to the development
`script-src` directive. Add a pinned-Node preflight before install/runtime-sensitive commands,
public-safe migration diagnostics, focused configuration/security tests, and a repeatable
development browser smoke while preserving the strict production CSP and every financial/data
boundary.

## Technical Context

**Language/Version**: Strict TypeScript 6.0.3; Node.js 24.18.0 pinned by `.nvmrc`

**Primary Dependencies**: Existing exact pins only—Next.js 16.2.10, React/React DOM 19.2.7,
better-sqlite3 12.11.1, Vitest 4.1.10, Playwright 1.61.1; no new dependency

**Storage**: Existing local SQLite database and migrations; no schema, row, backup, or fixture
change

**Testing**: Vitest node unit/integration/contract projects, Playwright desktop Chromium development
smoke, existing five-project production E2E matrix, production build, aggregate verification, and
dependency audits

**Target Platform**: Local Windows/macOS/Linux desktop browser; loopback normal mode and explicit
trusted-LAN diagnostics

**Project Type**: Existing local-first Next.js desktop web application

**Performance Goals**: Default development health and primary workspace become available within the
existing 120-second browser-server timeout; no regression to the established production performance
budgets

**Constraints**: Default IPv4 loopback `127.0.0.1:3100`; exact same-origin mutations; custom port
requires matching origin; development-only `unsafe-eval`; production must not contain it; no private
path/stack/data in diagnostics; normal provider-independent startup

**Scale/Scope**: Four application entry-point scripts, two CSP profiles, one accepted-origin default,
one pinned runtime, operator documentation, and focused runtime/security regression coverage

## Constitution Check

_GATE: PASS before research; PASS after design._

- **Accounting correctness — PASS / unaffected**: No domain, ledger, decimal, event ordering,
  snapshot, or currency code changes. The original CSV fixture hash remains a final invariant.
- **Local-first and zero-cost — PASS**: Normal startup remains loopback-only, SQLite-backed, and
  usable in provider-offline mode without paid/cloud/authentication dependencies.
- **Architectural boundaries — PASS**: Changes stay in startup scripts, environment parsing,
  response-header configuration, tests, and documentation. Provider, repository, application,
  transport, and UI contracts remain unchanged.
- **Security and privacy — PASS**: Same-origin checking remains exact. `unsafe-eval` is limited to
  development as documented by Next.js and is absent in production; worker/manifest/object/frame/
  form restrictions remain identical. Diagnostics are bounded and redact stacks and local paths.
- **Test evidence — PASS**: Add failing-first tests for port/origin defaults, runtime preflight,
  migration diagnostics, and environment-specific CSP. Add a development browser smoke that
  rejects console/server policy errors. Run all source, production E2E, build, audit, and fixture
  gates.
- **Accessible and honest desktop UX — PASS / unchanged**: Desktop layout, keyboard, theme, focus,
  contrast, density, provenance, degraded states, and PWA retirement are regression-only scope.

## Research Decisions

The resolved decisions and source notes are in [research.md](research.md):

1. Use explicit `--port 3100` CLI defaults because Next.js cannot read `PORT` from `.env` during
   server bootstrap. Custom ports use a later explicit CLI option and a matching process origin.
2. Generate the CSP per environment and add `'unsafe-eval'` only in development, matching official
   Next.js 16 guidance.
3. Enforce the exact `.nvmrc` runtime at install and command preflight boundaries before native
   SQLite loading.
4. Exercise the development server through a dedicated Playwright smoke and retain the existing
   production matrix as the authority for production behavior.

## Design

### Runtime command contract

- `dev`, `start`, `dev:lan`, and `start:lan` pass an explicit default port 3100 to Next.js.
- Normal commands keep `127.0.0.1`; LAN commands keep `0.0.0.0` and the existing warning.
- A custom invocation appends its own `--port <value>` and exports a matching
  `RAZ_APP_ORIGIN`; tests prove the effective value and no automatic retry.
- Package engine metadata and a lightweight preflight align install, build, migration, and startup
  with Node 24.18.0 before native modules can load.

### Security-header contract

- Header generation is deterministic from an explicit `development` or `production` input so tests
  can evaluate both profiles without cross-test module state.
- Development adds only `'unsafe-eval'` to the existing `script-src` tokens.
- Production retains the exact existing `script-src 'self' 'unsafe-inline'` value.
- Every non-script CSP directive and all other security headers are byte-identical between modes.

### Diagnostics contract

- Runtime preflight messages state the required/current version and recovery commands without a
  stack or path.
- Migration entry-point failures map native-runtime incompatibility to the same actionable public
  guidance and keep other failures generic.
- Documentation starts by activating Node 24.18.0, then installs, copies the environment template,
  migrates, and starts at the exact IPv4 URL.

### Test strategy

1. Add failing unit tests for the 3100 defaults, exact Node preflight, safe migration error mapping,
   and CSP profile delta.
2. Implement configuration, scripts, headers, ignored local origin, and documentation.
3. Add/run a dedicated development Playwright smoke using an isolated database and deterministic
   fixture provider; assert workspace availability, the development CSP, and zero unexpected
   console/page/request/server policy errors.
4. Run the normal production E2E matrix to prove production excludes `unsafe-eval` and all existing
   desktop behavior remains intact.

## Project Structure

### Documentation (this feature)

```text
specs/003-fix-local-runtime/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── local-runtime.md
├── checklists/
│   ├── requirements.md
│   └── runtime-security.md
├── tasks.md
└── verification.md
```

### Source Code (repository root)

```text
.env.example
.env.local                         # ignored local alignment only
.npmrc
package.json
next.config.ts
README.md
AGENTS.md
src/lib/config/env.ts
scripts/
├── require-runtime.ts
├── migrate.ts
└── run-playwright.ts
tests/
├── unit/
│   ├── lib/config.test.ts
│   ├── scripts/require-runtime.test.ts
│   ├── scripts/migrate.test.ts
│   └── security/runtime-headers.test.ts
└── e2e/runtime-security.spec.ts
docs/
├── desktop-workspace.md
├── regression-test.md
├── security.md
└── testing.md
```

**Structure Decision**: Extend the existing single Next.js project at its startup, config,
security-header, test-runner, and documentation boundaries. No new application layer, dependency,
database migration, or domain entity is introduced.

## Planned Commands

```text
npm ci
npm run db:migrate
npm run test:unit
npm run test:integration
npm run test:contract
npm run test:coverage
npm run test:runtime
npm run build
npm run test:e2e
npm run format:check
npm run lint
npm run typecheck
npm run verify
npm audit --omit=dev --audit-level=high
npm audit --audit-level=high
```

The optional live-provider smoke remains outside deterministic release evidence. No database
migration, backup-contract update, or rollback operation is required.

## Complexity Tracking

No constitution violation or exceptional complexity is introduced.
