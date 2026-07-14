# Feature Specification: Flexible Local Runtime Access

**Feature Branch**: `004-local-network-runtime`

**Created**: 2026-07-14

**Status**: Implemented and verified

**Input**: User description: "When running locally, change the default port to 3000 and allow access through 127.0.0.1, localhost, or an IP address on the local network without requiring one preconfigured origin."

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Start on the Conventional Local Port (Priority: P1)

As the local operator, I can start the application with the normal development or production command and open it on port 3000 without setting an origin variable.

**Why this priority**: The default startup address is the entry point for every local workflow and is the specific compatibility change requested by the user.

**Independent Test**: Start the application with no port or origin override and confirm that it is available on port 3000 through a loopback address.

**Acceptance Scenarios**:

1. **Given** no port or origin override is configured, **When** the operator starts the normal development runtime, **Then** the application is available on port 3000 through the local machine only.
2. **Given** no port or origin override is configured, **When** the operator starts the normal production runtime, **Then** the application is available on port 3000 through the local machine only.
3. **Given** the application was opened through either `127.0.0.1` or `localhost`, **When** the user performs a supported read or mutation, **Then** the request is handled without requiring a separately configured canonical origin.

---

### User Story 2 - Use a Trusted LAN Address Explicitly (Priority: P2)

As the local operator, I can explicitly start the trusted-network runtime and use the machine's LAN IP address, while seeing a clear warning that the application has no network authentication.

**Why this priority**: LAN-address access is useful for local diagnostics, but it expands exposure beyond the OS account and therefore must remain a deliberate operator choice.

**Independent Test**: Start the trusted-network runtime, confirm its warning, open the application through a LAN IP on port 3000, and complete one read and one mutation from that page.

**Acceptance Scenarios**:

1. **Given** the operator intentionally selects trusted-network startup, **When** the runtime starts, **Then** it listens on port 3000 for local-network connections and displays an unauthenticated-network warning.
2. **Given** the trusted-network runtime is active, **When** the user opens the application through the host machine's LAN IP and performs a supported mutation from that page, **Then** the mutation succeeds without a preconfigured origin value.
3. **Given** normal local startup rather than trusted-network startup, **When** another device attempts to connect, **Then** the application is not exposed to that device.

---

### User Story 3 - Reject Cross-Origin Mutations (Priority: P3)

As the local operator, I remain protected from a different website attempting to change watchlist or portfolio data even though the application no longer depends on one configured origin string.

**Why this priority**: Flexible local addressing must not remove the existing browser request-intent boundary around state changes.

**Independent Test**: Send otherwise valid mutation requests whose browser origin differs from the address targeted by the request and confirm they are rejected, while matching-origin requests through each supported address are accepted.

**Acceptance Scenarios**:

1. **Given** a valid mutation request from the same address through which the application is being used, **When** the request is submitted, **Then** it passes request-intent validation.
2. **Given** an otherwise valid mutation request from a different website or address, **When** the request is submitted, **Then** it is rejected without changing data.
3. **Given** a custom local port is selected, **When** the page and request use that same custom address and port, **Then** the mutation can succeed without a matching origin setting being configured separately.

### Edge Cases

- `localhost` resolves differently from `127.0.0.1` on a machine, but a page loaded successfully through either name must use its own address consistently for API requests.
- A mutation includes a missing, malformed, opaque, cross-scheme, cross-host, or cross-port browser origin; every such request is rejected before application logic runs.
- A request carries forwarded host or protocol metadata even though the local runtime is direct HTTP and is not operating behind a trusted proxy.
- The operator selects a custom port, including a port already occupied by another process.
- A LAN interface has more than one address or its address changes between launches; current interface IPs are discovered at development startup, and a later address change requires restart.
- A non-browser client omits browser request-intent metadata and is rejected like any other mutation with no origin.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Normal development and production startup MUST use port 3000 when the operator supplies no port override.
- **FR-002**: Normal startup MUST remain limited to the local machine.
- **FR-003**: The application MUST support use through both `127.0.0.1` and `localhost` when the runtime is reachable through that address.
- **FR-004**: Trusted-network startup MUST remain an explicit operator action, listen for LAN connections on port 3000 by default, and display an unauthenticated-network warning before startup.
- **FR-005**: A page loaded through an IP-literal address during trusted-network startup MUST be able to perform supported reads and mutations without a separately configured canonical origin.
- **FR-006**: The application MUST derive mutation request intent from the supported local HTTP transport, incoming `Host`, and browser origin rather than requiring equality with one preconfigured application-origin value; forwarded metadata MUST NOT select the accepted target.
- **FR-007**: Every state-changing HTTP request MUST be rejected when its browser origin is missing, malformed, opaque, or does not match the local HTTP request target's scheme, host, and port.
- **FR-008**: Rejected request-intent validation MUST leave application data unchanged and return a bounded public error without sensitive local details.
- **FR-009**: An intentional custom local port MUST work when the page and its requests use the same address and port, without requiring a second origin override.
- **FR-010**: Local setup and operator guidance MUST identify port 3000 as the default and distinguish local-only startup from explicitly trusted-network startup.
- **FR-011**: On each development startup, trusted-network access MUST recognize the machine's current interface IP addresses without an origin setting; operator guidance MUST state that an interface-address change requires restart.

### Quality, Security & Resilience Requirements _(include applicable dimensions)_

- **QR-001**: Automated regression evidence MUST cover accepted matching-origin mutations, rejected mismatches across scheme, host, and port, and the actual framework path for spoofed forwarded protocol metadata.
- **QR-002**: Automated startup evidence MUST distinguish local-only binding from explicit trusted-network binding and verify the default port.
- **QR-003**: The change MUST NOT introduce network authentication claims, public-hosting support, or weaker input/content-type validation for mutation routes.
- **QR-004**: Production browser policy MUST remain strict and scoped to the address from which the page was loaded; development-only allowances MUST NOT appear in production.
- **QR-005**: LAN access MUST be described as unauthenticated trusted-network diagnostics, not as secure multi-user or hosted operation.
- **QR-006**: Development-only internal-resource origin allowances MUST be limited to localhost, loopback, and current machine interface IP addresses; universal wildcards and arbitrary DNS hostnames MUST NOT be allowed.

### Out of Scope _(mandatory)_

- Disabling same-origin request-intent protection for state-changing requests.
- Making trusted-network exposure the normal startup mode.
- Public internet hosting, reverse-proxy trust, domain-name hosting, TLS termination, or forwarded-header support.
- Adding authentication, authorization, multi-user isolation, or encryption at rest.
- Automatically choosing or advertising one LAN interface address.
- Changing financial calculations, storage schemas, provider behavior, or data contracts.

### Requirement Traceability _(mandatory)_

| Requirement                    | User Story / Scenario | Success Criterion      | Planned Evidence                                            |
| ------------------------------ | --------------------- | ---------------------- | ----------------------------------------------------------- |
| FR-001, FR-002                 | US1 / Scenarios 1-2   | SC-001, SC-002         | Automated startup contract and direct runtime smoke         |
| FR-003, FR-006                 | US1 / Scenario 3      | SC-002, SC-004         | Origin-policy regression tests                              |
| FR-004, FR-005                 | US2 / Scenarios 1-2   | SC-003                 | Startup contract plus LAN-address browser acceptance        |
| FR-002, FR-004                 | US2 / Scenario 3      | SC-003                 | Startup binding regression test                             |
| FR-006, FR-007                 | US3 / Scenarios 1-3   | SC-004, SC-005         | Matching- and mismatching-origin security tests             |
| FR-008                         | US3 / Scenario 2      | SC-005                 | Mutation rejection and non-mutation integration evidence    |
| FR-009                         | US3 / Scenario 3      | SC-004                 | Custom-port runtime smoke                                   |
| FR-010                         | US1-US2               | SC-001, SC-003         | Documentation review and command checks                     |
| FR-011                         | US2 / Scenarios 1-2   | SC-003, SC-007         | Development-origin configuration regression and LAN smoke   |
| QR-001, QR-002                 | US1-US3               | SC-001-SC-005          | Focused automated regression suite                          |
| QR-003, QR-004, QR-005, QR-006 | US2-US3               | SC-003, SC-005, SC-007 | Production build, policy assertions, and security checklist |

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: In 100% of clean local startup checks with no override, the application uses port 3000.
- **SC-002**: A user can start the normal runtime and complete a read and a mutation through a loopback address without configuring an application origin.
- **SC-003**: A user can deliberately start trusted-network mode, see its warning, and complete a read and a mutation through the host's LAN IP while normal startup remains unreachable from another device.
- **SC-004**: Matching-origin mutation checks succeed for each supported access form and for an intentional custom port without a separate origin setting.
- **SC-005**: 100% of tested cross-scheme, cross-host, and cross-port mutation attempts are rejected and produce no data change, including when forwarded protocol metadata attempts to select the forged scheme.
- **SC-006**: All operator-facing startup examples consistently distinguish local-only use from unauthenticated trusted-network use and name port 3000 as the default.
- **SC-007**: In 100% of configuration checks, development-origin allowances contain no universal wildcard or arbitrary DNS hostname and include every IP address present when the process starts.

## Assumptions

- "No need to check the origin" means eliminating the need to configure and match one fixed origin string; it does not authorize cross-origin state changes.
- LAN access continues through the existing explicit trusted-network commands because the product has no authentication or multi-user isolation.
- Browser pages use same-origin relative requests, so the address used to load the page is also the address used for application API calls.
- The operator controls the local machine and treats every device on an explicitly trusted LAN as potentially able to view or modify application data.
- Custom hostnames, proxies, containers, virtual machines, and public hosting require separate threat modeling and are outside this feature.
