# Feature Specification: Reliable Local Runtime Defaults

**Feature Branch**: `003-fix-local-runtime`

**Created**: 2026-07-14

**Status**: Implemented and release-verified on 2026-07-14

**Input**: User description: "Help with the runtime updates and default the application to port 3100."

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Start on the Documented Local Address (Priority: P1)

As the local investor, I can follow one startup sequence and reach Raz Trader at the same
loopback address every time so that I do not accidentally open another local application or
trigger same-origin write failures.

**Why this priority**: A predictable address is the prerequisite for every product workflow and
directly addresses the user's inability to run the application reliably.

**Independent Test**: Start both the development and production modes without a port override and
show that each binds only to loopback port 3100, serves the workspace, and accepts its own exact
origin for state-changing requests.

**Acceptance Scenarios**:

1. **Given** the documented runtime and a free loopback port 3100, **When** the user starts the
   normal development mode, **Then** the application is available at
   `http://127.0.0.1:3100` and does not bind to the LAN.
2. **Given** a completed production build, **When** the user starts production without a port
   override, **Then** the application is available at `http://127.0.0.1:3100`.
3. **Given** the default configuration, **When** a state-changing request originates from the
   documented address, **Then** it passes the existing same-origin boundary.
4. **Given** a user deliberately selects another port, **When** the user supplies that port and
   the matching accepted origin, **Then** the application uses the override without silently
   falling back to a different port.

---

### User Story 2 - Develop Without False Runtime Errors (Priority: P1)

As a local developer, I can use the normal development command without a stream of security-policy
runtime errors while production retains its strict security policy.

**Why this priority**: The existing policy blocks development-only debugging behavior and makes a
healthy local application appear broken.

**Independent Test**: Load a primary workspace in development and production, inspect the effective
security policy and browser console, and prove that development has only its required compatibility
exception while production has none.

**Acceptance Scenarios**:

1. **Given** the normal development mode, **When** a primary workspace loads, **Then** no
   development-tooling policy error appears in the browser or server log.
2. **Given** the production mode, **When** a primary workspace loads, **Then** dynamic code
   evaluation remains disallowed.
3. **Given** either runtime mode, **When** response headers are inspected, **Then** the existing
   worker, manifest, framing, object, form, and source restrictions remain enforced.

---

### User Story 3 - Correct Runtime Problems Before Startup (Priority: P2)

As the local operator, I receive a concise actionable prerequisite error before native database
loading when the active runtime differs from the repository's supported runtime, and the startup
documentation shows the exact recovery sequence.

**Why this priority**: The current native-module failure is technically accurate but difficult to
interpret, while the migration command hides the underlying cause.

**Independent Test**: Exercise the supported and unsupported runtime preflight paths and review the
documented clean-start procedure without opening or modifying a portfolio database.

**Acceptance Scenarios**:

1. **Given** the supported runtime, **When** startup and migration preflight checks run, **Then**
   they complete silently and normal execution continues.
2. **Given** an unsupported runtime, **When** a guarded local command starts, **Then** it exits
   before native database loading with a bounded message naming the required runtime and recovery
   commands, without a stack, local path, or private data.
3. **Given** a fresh PowerShell session, **When** the user follows the documented clean-start
   procedure, **Then** the correct runtime is active before dependency installation and migration.

### Edge Cases

- Port 3100 is already occupied on the exact IPv4 loopback address.
- Another application listens on IPv6 or on `localhost` while Raz Trader binds only to
  `127.0.0.1`.
- A custom port is supplied without a matching accepted origin.
- A matching custom port and origin are supplied intentionally.
- The dependency tree was installed under a different native-module ABI.
- Development and production headers are generated in the same test process.
- LAN diagnostic commands retain their warning and bind explicitly rather than becoming the
  normal startup path.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Normal development startup MUST bind only to `127.0.0.1` on port 3100 when no port
  override is supplied.
- **FR-002**: Normal production startup MUST bind only to `127.0.0.1` on port 3100 when no port
  override is supplied.
- **FR-003**: Trusted-LAN diagnostic startup MUST retain its explicit warning and MUST default to
  port 3100 without becoming the normal startup path.
- **FR-004**: The default accepted application origin MUST be `http://127.0.0.1:3100` everywhere
  defaults are defined or documented.
- **FR-005**: An explicit custom port MUST remain supported and MUST require an exactly matching
  accepted origin for mutations; startup MUST NOT silently choose another port when the explicit
  port is unavailable.
- **FR-006**: Development responses MUST permit only the additional dynamic-code capability
  required by the development runtime.
- **FR-007**: Production responses MUST continue to disallow dynamic code evaluation.
- **FR-008**: Development and production policies MUST retain all existing worker, manifest,
  framing, object, form, connection, image, font, and style restrictions except for the explicitly
  documented development-only difference.
- **FR-009**: Guarded local startup, build, and migration commands MUST reject an unsupported
  runtime before native database loading with an actionable bounded message.
- **FR-010**: The documented clean-start procedure MUST activate the pinned runtime before
  dependency installation, migration, development, build, or production start.
- **FR-011**: Migration failure reporting MUST preserve public-safe output while distinguishing an
  unsupported/native-runtime failure from other migration failures.
- **FR-012**: The user's ignored local environment configuration MUST be aligned to the new default
  origin without exposing or committing private configuration.

### Quality, Security & Resilience Requirements _(mandatory)_

- **QR-001**: No ledger, accounting, import, backup, provider, currency, or database schema behavior
  may change.
- **QR-002**: Normal startup MUST remain local-first, loopback-only, and usable with the market-data
  provider intentionally offline.
- **QR-003**: Runtime diagnostics MUST contain no stack trace, absolute local path, environment
  value, portfolio content, or other private data.
- **QR-004**: The desktop viewport, keyboard, focus, theme, contrast, density, and narrow-viewport
  behavior MUST remain unchanged.
- **QR-005**: Source, freshness, missing-data, and disclaimer behavior MUST remain unchanged.
- **QR-006**: Verification MUST include configuration/security unit tests, safe-diagnostic tests,
  a real development browser load with console/server-log inspection, a production build and
  browser regression, all existing test layers, and dependency audits.

### Out of Scope _(mandatory)_

- Authentication, remote hosting, public exposure, or making trusted-LAN diagnostics safe for
  untrusted networks.
- Any change to portfolio data, database schema, market-data behavior, financial calculations, or
  provider contracts.
- Weakening the production security policy or enabling dynamic code evaluation outside local
  development.
- Adding mobile, tablet, PWA, service-worker, manifest, or offline-shell behavior.

### Requirement Traceability _(mandatory)_

| Requirement   | User Story / Scenario               | Success Criterion | Planned Evidence                                                    |
| ------------- | ----------------------------------- | ----------------- | ------------------------------------------------------------------- |
| FR-001–FR-005 | US1 / Scenarios 1–4                 | SC-001, SC-002    | Configuration tests and local runtime probes                        |
| FR-006–FR-008 | US2 / Scenarios 1–3                 | SC-003            | Security-header tests and development/production browser inspection |
| FR-009–FR-012 | US3 / Scenarios 1–3                 | SC-004            | Runtime-preflight, migration-diagnostic, and documentation tests    |
| QR-001–QR-005 | All stories / regression boundaries | SC-005            | Existing deterministic source and browser suites                    |
| QR-006        | All stories / completion            | SC-001–SC-005     | Complete repository verification record                             |

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: In 100% of tested no-override development and production starts, the application
  serves a primary workspace on IPv4 loopback port 3100 and no other interface.
- **SC-002**: In 100% of tested default-origin mutations, the browser and accepted origin are both
  `http://127.0.0.1:3100`; tested mismatches remain rejected.
- **SC-003**: Development produces zero dynamic-code policy errors while production exposes zero
  dynamic-code-evaluation allowance; every other security-policy directive remains identical.
- **SC-004**: Every tested unsupported-runtime path exits before native database access with one
  actionable public-safe message, while every supported-runtime path continues successfully.
- **SC-005**: Formatting, linting, strict type analysis, unit, integration, contract, coverage,
  production build, desktop browser regression, and high-severity dependency gates all pass with
  the original import fixture hash unchanged.

## Assumptions

- Port 3100 is the requested default for development, production, and explicit trusted-LAN
  diagnostics; users may still choose a different port deliberately.
- The supported local runtime remains the exact version pinned by `.nvmrc`.
- The additional development capability is acceptable only on loopback/local development and is
  never emitted in production.
- Existing user data and the current `.env.local` file are preserved; only the ignored origin line
  required for this requested default is changed locally.
