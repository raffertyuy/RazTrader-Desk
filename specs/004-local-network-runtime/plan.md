# Implementation Plan: Flexible Local Runtime Access

**Branch**: `004-local-network-runtime` | **Date**: 2026-07-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-local-network-runtime/spec.md`

## Summary

Change the default development, production, and warned LAN runtime port from 3100 to 3000. Remove the fixed `RAZ_APP_ORIGIN` configuration contract and validate every mutation against the supported direct local HTTP target: combine fixed `http:` transport semantics with the incoming `Host` authority, then require the normalized `Origin` to match that scheme, host, and port exactly. The target hostname must be `localhost` or an IP literal, forwarded metadata must not select it, and a present `Sec-Fetch-Site` value must be `same-origin`. Normal commands remain bound to IPv4 loopback, while `dev:lan` and `start:lan` remain the only warning-bearing `0.0.0.0` entry points. At development-server startup, enumerate the machine's current IP interfaces into Next.js `allowedDevOrigins` so its internal assets and WebSocket guard accepts the same LAN addresses without a wildcard.

## Technical Context

**Language/Version**: TypeScript 6.0.3 on the repository-pinned Node.js 24.18.0

**Primary Dependencies**: Next.js 16.2.10 App Router, React 19.2.7, Zod 4.4.3; no dependency changes

**Storage**: Existing local SQLite storage is unaffected; no schema or migration change

**Testing**: Vitest 4.1.10 unit/contract projects, Playwright 1.61.1 runtime smoke, package-script direct smokes

**Target Platform**: Local Windows desktop runtime and current desktop browsers; trusted private LAN diagnostics are explicit opt-in

**Project Type**: Local-first desktop-oriented web application with a server-only transport layer

**Performance Goals**: N/A — startup literals and constant-time request metadata validation only; no user-path performance budget changes

**Constraints**: Normal runtime remains loopback-only; LAN exposure remains warning-bearing and unauthenticated; mutation requests require a valid matching `Origin`; custom hostnames, proxies, public hosting, and forwarded-header trust remain unsupported

**Scale/Scope**: One local operator, four startup scripts, development-origin configuration, one shared mutation guard, 19 guard call sites across eight handler modules, related configuration/test composition, and authoritative operator/security documentation

## Constitution Check

_GATE: Passed before research and re-checked after design._

- **Accounting correctness**: N/A — no ledger events, decimal arithmetic, snapshots, currency, persistence, or financial result code changes.
- **Local-first and zero-cost**: PASS — the normal application remains a local SQLite process with no cloud, paid service, authentication, or live-provider startup dependency.
- **Architectural boundaries**: PASS — runtime command literals stay in package scripts, environment parsing stays in configuration, and request-intent enforcement stays in the shared transport security helper used by thin API handlers. Domain, application-service, provider, cache, and persistence boundaries are unchanged.
- **Security and privacy**: PASS — fixed-origin configuration is replaced by exact request-target same-origin validation, not by removing mutation protection. Fixed local HTTP semantics plus incoming `Host` identify the target without trusting `Forwarded`, `X-Forwarded-*`, or the framework URL scheme they can rewrite; missing/malformed/opaque/cross-scheme/cross-host/cross-port origins and non-`same-origin` fetch metadata are rejected. Only `localhost` and IP-literal request targets are supported. Next.js development internals allow only `localhost`, loopback, and normalized current-interface IP hostnames, never a wildcard. LAN binding remains opt-in with its existing unauthenticated-network warning. Input limits, content-type validation, public errors, CSP, provider hosts, and sensitive-data handling remain unchanged.
- **Test evidence**: PASS — focused unit tests cover script/config contracts; contract tests cover accepted local address forms and rejected origin/target variants, including non-mutation after rejection; the final non-duplicative gate is `npm run verify`, followed by the distinct development runtime browser smoke, package-script address smokes, and a high-severity dependency audit because this is a security review. No coverage, database, visual, provider-live, or full cross-browser rerun is warranted by the unchanged boundaries.
- **Accessible and honest desktop UX**: N/A — no layout, interaction, accessibility, theme, provenance, degraded-state, or PWA cleanup behavior changes. The existing desktop viewport contract remains unchanged.

### Post-Design Re-check

The design introduces no constitution violation. In particular, it keeps same-origin protection and explicit warned LAN opt-in, avoids proxy/public-host support, changes no dependencies or data semantics, and selects deterministic security-boundary evidence.

## Project Structure

### Documentation (this feature)

```text
specs/004-local-network-runtime/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── local-runtime-security.md
├── checklists/
│   ├── requirements.md
│   └── security.md
├── tasks.md
└── verification.md
```

### Source Code (repository root)

```text
package.json                              Runtime host/port command contracts
.env.example                              Supported runtime configuration example
next.config.ts                            Exact current-interface development origins and CSP
playwright.config.ts                      Isolated browser-runner defaults
scripts/
└── warn-lan.ts                           Existing trusted-network warning
src/
├── lib/
│   ├── config/env.ts                     Remove fixed application-origin configuration
│   └── security/requests.ts              Request-target same-origin guard
└── app/api/v1/
    ├── assets/handlers.ts
    ├── backups/handlers.ts
    ├── imports/positions/{preview,confirm}/handler.ts
    ├── ledger-events/handlers.ts
    ├── planning/handlers.ts
    ├── preferences/handlers.ts
    └── watchlist/handlers.ts             Remove obsolete appOrigin dependencies/call arguments
tests/
├── unit/
│   ├── lib/config.test.ts
│   ├── security/runtime-headers.test.ts
│   └── scripts/local-runtime.test.ts
├── integration/api/
│   ├── asset-routes.test.ts
│   ├── backup-context-routes.test.ts
│   ├── import-routes.test.ts
│   ├── security-boundaries.test.ts
│   └── user-domain-routes.test.ts
└── e2e/runtime-security.spec.ts           Development CSP/runtime browser smoke
README.md
AGENTS.md
docs/
├── architecture.md
├── desktop-workspace.md
├── future-hosting.md
├── regression-test.md
├── security.md
└── testing.md                             Authoritative runtime/security guidance
```

**Structure Decision**: Preserve the existing single Next.js application. Make the security decision once in `src/lib/security/requests.ts`, remove the obsolete origin value from configuration and handler dependency types, and keep route entry points thin. No new runtime subsystem, dependency, storage entity, or endpoint is introduced.

## Implementation Strategy

1. Update the durable regression expectations first: port 3000 command strings, absence of fixed origin configuration, exact current-interface development origins without wildcards, framework-faithful `127.0.0.1` URL-normalization coverage, accepted `localhost`/IP-literal/custom-port requests, rejected unsafe variants, and no service call on rejection.
2. Change package and Playwright defaults, configure Next.js development origins from loopback plus normalized current machine interface hostnames (including bracketed IPv6), then remove `RAZ_APP_ORIGIN`, `RuntimeConfig.appOrigin`, public diagnostics exposure, handler dependency fields, route composition arguments, and test fixture fields.
3. Change `assertSameOrigin` to accept only the request. Derive the target origin from fixed local `http:` semantics and the parsed incoming `Host`, then normalize and compare the supplied `Origin`; allow only `localhost` or IP-literal target hostnames, retain the `Sec-Fetch-Site` constraint, and ignore forwarded host/protocol metadata. This avoids trusting Next.js rewrites of either the scheme or `127.0.0.1` hostname in `NextRequest.url` while preserving the original `Host` authority.
4. Reconcile only current authoritative runtime, architecture, testing, and security guidance. Preserve completed feature 003 artifacts as historical evidence.
5. Run the focused tests, including an actual Next route with spoofed forwarded protocol metadata, then the non-duplicative final gates and isolated direct smokes described in [quickstart.md](quickstart.md). Record the occupied-default-port limitation truthfully if another process still owns port 3000.

## Verification Strategy

Focused implementation feedback:

```powershell
$env:Path = "$env:NVM_HOME\v24.18.0;$env:Path"
node --version
npx vitest run --project node-unit tests/unit/scripts/local-runtime.test.ts tests/unit/lib/config.test.ts tests/unit/security/runtime-headers.test.ts
npx vitest run --project contract tests/integration/api/security-boundaries.test.ts
npm run test:contract
```

Final non-duplicative automated evidence:

```powershell
npm run verify
npm run test:runtime
npm audit --audit-level=high
```

Direct acceptance uses isolated data and an unoccupied override port for loopback, `localhost`, custom-port mutation, and warned LAN-IP access. The package-script contract test is the deterministic evidence for default port 3000 if that port remains owned by another local process; no unrelated process will be stopped for the smoke.

## Complexity Tracking

No constitution violations or added architectural complexity require justification.
