# Research: Flexible Local Runtime Access

## Decision 1: Keep two explicit network exposure profiles

**Decision**: Normal `dev` and `start` commands remain bound to `127.0.0.1`; `dev:lan` and `start:lan` remain warning-bearing, explicit `0.0.0.0` commands. All four default to port 3000.

**Rationale**: The requested port change is compatible with local-only operation. LAN-IP access is also requested, but the application has no authentication, authorization, transport encryption, or multi-user isolation. Keeping LAN binding opt-in satisfies that use case without silently exposing portfolio data to the network.

**Alternatives considered**:

- Bind normal startup to `0.0.0.0`: rejected because it violates the constitution's LAN opt-in and warning requirement.
- Remove the LAN commands: rejected because it would prevent the requested LAN-IP access.
- Add authentication to LAN mode: rejected as a materially different capability and outside the request.

## Decision 2: Derive same-origin intent from the actual request target

**Decision**: Require a syntactically valid `Origin` whose normalized origin exactly equals the target origin derived from the supported local runtime's fixed `http:` transport plus the incoming `Host` authority. Continue rejecting a present `Sec-Fetch-Site` value other than `same-origin`, and never substitute forwarded host/protocol headers or the framework-rewritten request URL scheme.

**Rationale**: Scheme/host/port equality retains browser CSRF intent validation while allowing the page to be reached through `127.0.0.1`, `localhost`, a LAN IP, or a custom port. The supported commands serve direct HTTP only. Installed Next.js 16.2.10 both normalizes `127.0.0.1` to `localhost` and derives `NextRequest.url`'s scheme from client-supplied `X-Forwarded-Proto`; the incoming `Host` is preserved. Fixed local HTTP plus that `Host` therefore reflects the supported transport without trusting a framework URL rewritten by forwarded metadata. Browser scripts cannot set `Host`, while arbitrary raw clients remain bounded by exact origin equality and the local-hostname/IP-literal restriction.

**Alternatives considered**:

- Remove origin checking: rejected because cross-site pages could mutate the unauthenticated ledger and because same-origin mutation protection is constitutional.
- Keep `RAZ_APP_ORIGIN` and allow a comma-separated list: rejected because it preserves setup burden, can drift from runtime ports/interfaces, and broadens an allowlist unnecessarily.
- Accept `Sec-Fetch-Site` alone: rejected because it is optional metadata and does not independently prove exact scheme/host/port equality.
- Compare directly with `new URL(request.url).origin`: rejected after read-only analysis and a fail-first live-route regression proved that Next.js normalizes `127.0.0.1` to `localhost` and lets client-supplied `X-Forwarded-Proto` select that URL's scheme.

## Decision 3: Bound supported request-target hostnames

**Decision**: Parse the incoming `Host` under fixed local `http:` and support only `localhost` and IP-literal target hostnames. Reject missing/malformed authorities, other DNS hostnames, non-HTTP origins, and forwarded-header attempts to select a different target. Any IP literal is technically accepted, while operator guidance limits LAN mode to a trusted private network.

**Rationale**: These are the address forms requested by the user. Excluding arbitrary DNS names reduces DNS-rebinding and accidental hosted-use exposure, and avoiding forwarded-header trust keeps reverse proxies and public hosting outside this local-only threat model. IP classification does not need a third-party dependency.

**Alternatives considered**:

- Accept every hostname when the origin matches: rejected because arbitrary attacker-controlled hostnames can participate in DNS-rebinding attacks.
- Enumerate only RFC 1918 IPv4 ranges: rejected because it would unnecessarily exclude IPv6, loopback variants, and legitimate local virtual/private network addresses.
- Trust `X-Forwarded-Host`/`Forwarded`: rejected because there is no trusted-proxy configuration or hosted threat model.

## Decision 4: Remove the obsolete origin configuration contract

**Decision**: Remove `RAZ_APP_ORIGIN` from environment validation, runtime configuration, public diagnostics, route composition, test setup, `.env.example`, and current documentation.

**Rationale**: Leaving an unused or partially honored security setting would mislead operators and could reintroduce inconsistent decisions across handlers. One shared request guard is the smallest coherent authority.

**Alternatives considered**:

- Retain the setting but ignore it: rejected as misleading dead configuration.
- Use it only as an optional restriction: rejected because behavior would vary by shell/environment and contradict the requested no-configuration access model.

## Decision 5: Use risk-proportionate, non-duplicative evidence

**Decision**: Add deterministic unit and contract regressions, run the full contract project after mechanical dependency updates, use `npm run verify` as the broad source/build gate, run the distinct development runtime Playwright smoke with an actual API-route forwarded-protocol case, conduct isolated address/port smokes, and run the high-severity dependency audit as part of the security review.

**Rationale**: The change affects runtime and a mutation security boundary but not financial logic, storage, provider behavior, UI layout, visual baselines, or dependencies. Contract tests are the durable proof for all mutation handlers sharing the guard; one browser runtime flow covers the changed server boundary without duplicating the full desktop matrix.

**Alternatives considered**:

- Run every release suite and full cross-browser matrix: rejected because it duplicates unaffected evidence.
- Rely only on command-string assertions: rejected because they do not prove mutation acceptance/rejection behavior.
- Use the occupied port 3000 by terminating its owner: rejected because that unrelated process is outside this feature's authority.

## Decision 6: Allow exact current-interface hosts for Next.js development internals

**Decision**: Populate Next.js `allowedDevOrigins` at configuration load with `127.0.0.1` and the URL-hostname forms of IP addresses returned for the machine's current network interfaces. Bracket IPv6 literals to match URL hostname parsing. Do not use a wildcard or add arbitrary DNS hostnames.

**Rationale**: Next.js 16.2.10 applies its own development-only cross-origin guard to internal assets and WebSockets. When the CLI listen hostname is `0.0.0.0`, a browser opened through a real LAN IP is not covered by the built-in `localhost` or CLI-host entries. The official Next.js option exists specifically to add development origins; enumerating current interface IPs makes warned LAN mode work while keeping the allowlist local and exact. The configuration is re-evaluated on each development-server start, so an interface-address change requires restart.

**Alternatives considered**:

- Configure `*` or `**`: rejected because the installed guard does not treat a bare universal wildcard as an accepted origin and a universal bypass would be unsafe.
- Hard-code one example LAN IP: rejected because interface addresses vary by machine and network.
- Leave Next.js unconfigured: rejected because development pages opened through a LAN IP can have internal resources or WebSockets rejected even when application API same-origin validation is correct.
- Apply the list to production CORS or CSP: rejected because `allowedDevOrigins` is a development-internal control; production client requests remain same-origin under CSP `'self'` with no permissive CORS.

## External Research

The current official Next.js [`allowedDevOrigins`](https://nextjs.org/docs/pages/api-reference/config/next-config-js/allowedDevOrigins) reference confirms that additional development origins should be listed in `next.config` when the development server is loaded from a hostname other than its initialized hostname. The installed Next.js 16.2.10 source was also inspected to verify that `localhost`, `*.localhost`, and the CLI hostname are implicit and that configured entries are matched as hostnames. No third-party guidance is used.
