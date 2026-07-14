# Verification: Flexible Local Runtime Access

**Date**: 2026-07-14

**Status**: COMPLETE

## Baseline

- Branch: `004-local-network-runtime`.
- Required runtime: Node `v24.18.0` confirmed through the repository-pinned NVM path.
- Worktree: extensively modified/untracked before this feature; implementation is limited to the requested runtime/security files and new `specs/004-local-network-runtime/` artifacts. Unrelated user-authored changes are preserved.
- Default-port environment: TCP port 3000 is already owned by unrelated Node PID 43148 on `:::3000`. The process will not be stopped or modified. Default-port command-string evidence will be deterministic; live acceptance will use an isolated override port unless 3000 becomes free.
- Dependency state: existing installed tree and lockfile retained; no `npm ci` or dependency change required.

## Requirement Evidence

### Foundational request/configuration contract

- Fail-first config evidence under Node 24.18.0: 2 expected failures showed the old `appOrigin` default at port 3100 and rejection of a malformed legacy `RAZ_APP_ORIGIN`.
- Fail-first transport evidence under Node 24.18.0: 5 expected failures showed the old configured-origin function contract rejecting request-derived address cases.
- Final focused config result: 6/6 tests passed.
- Final focused transport-security result: 10/10 tests passed, including the actual Next.js normalization of a `127.0.0.1` `NextRequest.url` to `localhost` while the incoming `Host` stays `127.0.0.1`.
- All 19 mutation guard calls now use the shared request-only authority; the obsolete dependency was removed from eight handler modules, 21 route composition sites, and the affected contract fixtures.
- The final deterministic transport matrix covers matching `127.0.0.1`, `localhost`, LAN IPv4, bracketed IPv6, and custom-port targets; missing/malformed `Host`; missing/malformed/opaque/cross-scheme/cross-host/cross-port origins; arbitrary DNS targets; `Sec-Fetch-Site` cross-site/same-site/none; and forwarded-header attempts. A representative forbidden watchlist mutation proves its service is not called.
- Runtime fail-first evidence: 4 expected failures captured the old normal/LAN port 3100 contract, stale fixed-origin examples/injection, and missing current-interface development-origin helper.
- All normal and warning-bearing LAN scripts now default to port 3000. `.env.example`, ignored `.env.local`, and the Playwright server environment no longer set `RAZ_APP_ORIGIN`; unrelated local environment values were preserved.
- Next.js `allowedDevOrigins` is generated from `127.0.0.1` plus every valid current interface IP, with canonical URL-hostname normalization, bracketed/compressed IPv6, deduplication, sorting, and rejection of DNS/wildcard entries. CSP and CORS are unchanged.
- Current operator, desktop, architecture, security, future-hosting, regression, testing, and repository-agent guidance now consistently documents port 3000, conditional `localhost`, command-only custom ports, warned opt-in LAN access, startup-time exact interface origins, and fixed-local-HTTP plus incoming-`Host` mutation intent. Historical feature links and legacy-PWA same-origin wording remain intact.

### Final-review remediation

- Read-only final review found that installed Next.js 16.2.10 derives `NextRequest.url`'s scheme from client-supplied `X-Forwarded-Proto`; the earlier plain-`Request` regression therefore overstated that forwarded protocol metadata was ignored.
- Fail-first actual-route evidence: the expanded development runtime suite had 1 pass and 1 expected failure because a forged HTTPS `Origin` plus `X-Forwarded-Proto: https` returned 200 instead of the required 403.
- Remediation: the local-only guard now derives its target from the supported direct `http:` transport plus strict incoming `Host`, never from the framework URL scheme. TLS termination, trusted proxies, and hosted use remain out of scope.
- Final focused transport-security result after remediation: PASS — 28/28 tests, including modeled Next URL rewriting, acceptance of the real HTTP origin despite forwarded metadata, and rejection of a forged HTTPS origin.
- Final actual-route development result after remediation: PASS — 2/2 Playwright tests. The forged scheme returned bounded 403 with the resource ETag unchanged; a matching HTTP-origin mutation succeeded even with mismatched forwarded host/protocol headers.

## Automated Gates

- Foundational `npm run test:contract`: PASS — 5 files, 28 tests.
- Foundational `npm run typecheck`: PASS.
- Foundational scoped Prettier check: PASS.
- Expanded transport-security file: PASS — 28/28 tests.
- Final focused `npm run test:contract`: PASS — 5 files, 46/46 tests.
- Focused runtime/config/header unit command: PASS — 3 files, 11/11 tests under Node 24.18.0.
- Runtime/config scoped Prettier check: PASS.
- Documentation scoped Prettier check: PASS — 8/8 files.
- Documentation stale scan: PASS — no active `3100` or `RAZ_APP_ORIGIN` occurrence in the eight updated guidance files.
- Initial `npm run verify`: FAIL — Prettier identified five newly generated feature-artifact files. Only those files were formatted, and the unchanged gate was rerun.
- Pre-remediation `npm run verify`: PASS — repository-wide formatting, lint, strict type checking, 92 Vitest files passed plus 1 skipped (642 tests passed plus 1 skipped), and the Next.js 16.2.10 production build completed with 16 pages.
- First post-remediation `npm run verify`: FAIL — formatting and lint passed, then strict type checking found that the new Playwright regression had not narrowed its required ETag from `string | undefined`. An explicit presence assertion/guard fixed only that test code.
- Corrected post-remediation `npm run verify`: PASS — repository-wide formatting, lint, strict type checking, 92 Vitest files passed plus 1 skipped (642 tests passed plus 1 skipped), and the Next.js 16.2.10 production build completed with 16 pages.
- Pre-remediation `npm run test:runtime`: PASS — migrations completed and the original development runtime/CSP Playwright flow passed (1/1) with no reported browser or server failure.
- Remediation fail-first `npm run test:runtime`: EXPECTED FAIL — the original policy flow passed, while the new actual-route forwarded-protocol case exposed a 200 response where 403 was required.
- Remediated focused `npm run test:runtime`: PASS — migrations completed and both the development runtime/CSP flow and actual-route forwarded-protocol security flow passed (2/2).
- `npm audit --audit-level=high`: PASS at the requested threshold — no high or critical vulnerabilities. Six known moderate transitive findings remain in development/build tooling; resolving the suggested paths would require breaking dependency changes, so no dependency or lockfile change was made.

## Direct Runtime Acceptance

- Normal development command with isolated override port 32140 and isolated SQLite data: PASS.
  - `http://127.0.0.1:32140/watchlist`: HTTP 200; preferences GET 200; same-origin PATCH 200; no captured browser console error or failed request.
  - `http://localhost:32140/watchlist`: HTTP 200; preferences GET 200; same-origin PATCH 200; no captured browser console error or failed request.
  - No `RAZ_APP_ORIGIN` process setting or `.env.local` assignment was present.
- Warning-bearing `npm run dev:lan -- --port 32141`: PASS.
  - Warning was emitted before acceptance: LAN mode exposes an unauthenticated local application and must remain on a trusted network.
  - `http://192.168.50.10:32141/watchlist`: HTTP 200; preferences GET 200; same-origin PATCH 200; no captured browser console error or failed request.
  - The IP came from the active Wi-Fi interface and was admitted through the exact startup-time development-origin list.
- Temporary servers on ports 32140 and 32141 were stopped; both ports were confirmed closed afterward. Unrelated port-3000 PID 43148 remained untouched.
- Post-build `npm run start -- --port 32142` with isolated SQLite data: PASS.
  - `http://127.0.0.1:32142`: navigation 200; preferences GET 200; same-origin PATCH 200; no captured browser console, network, or server failure.
  - The production CSP excluded `unsafe-eval`, and port 32142 was confirmed closed after shutdown.
- Post-remediation production runtime suite on isolated port 32143: PASS — 2/2 Playwright tests covered the strict production CSP plus the actual-route forwarded-protocol rejection/acceptance case against the corrected build.
- Port 32143 was confirmed closed and its isolated data was removed after the production suite.
- Default-port development and production smokes were not started because port 3000 remained owned by unrelated Node PID 43148 on `:::3000`. Static package-script assertions prove the four default command contracts; the isolated development, LAN, and production override smokes exercise the same runtime paths without disturbing that process.

## Final Requirement Traceability

| Requirements  | Final evidence                                                                                                                                                                                                              |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001–FR-002 | Package-script unit assertions establish normal development/production `127.0.0.1:3000` defaults; development and production override smokes prove both paths while the unrelated default-port owner remains untouched.     |
| FR-003        | Direct development acceptance passed through both `127.0.0.1` and `localhost` without an origin setting.                                                                                                                    |
| FR-004–FR-005 | Warning-bearing LAN script assertions plus the `192.168.50.10` browser read/mutation acceptance prove explicit `0.0.0.0:3000` trusted-network behavior.                                                                     |
| FR-006–FR-008 | The 28-case transport matrix plus actual Next-route forwarded-protocol regression prove exact local-HTTP request-target same-origin acceptance/rejection; representative forbidden requests prove no data/service mutation. |
| FR-009        | Loopback and production custom-port smokes plus cross-port rejection tests prove custom ports need no separate origin configuration.                                                                                        |
| FR-010        | Current README, operator, desktop, architecture, security, future-hosting, regression, testing, and repository-agent guidance consistently describes port 3000, local-only normal mode, and warned LAN mode.                |
| FR-011        | Deterministic interface-origin tests cover exact IPv4/IPv6 canonicalization, deduplication, no wildcard/DNS entry, and restart behavior; LAN browser acceptance exercised an actual startup-time interface IP.              |
| QR-001–QR-002 | Focused unit/contract regressions, the actual Next-route forwarded-protocol case, final `npm run verify`, and direct development/LAN/production smokes cover origin intent, bindings, and command contracts.                |
| QR-003–QR-004 | Existing content-type/input guards remain intact; the full build and runtime policy tests pass, and the production smoke confirms `unsafe-eval` is absent.                                                                  |
| QR-005–QR-006 | The LAN warning and documentation retain the unauthenticated trusted-network boundary; deterministic origin configuration contains only loopback/current interface IP literals and no wildcard or arbitrary DNS hostname.   |

## Final Review

- Post-remediation Spec Kit analysis: PASS — all 24 requirements/success criteria map to 28 tasks, with no critical/high findings, constitution conflicts, ambiguities, duplications, or uncovered product requirement.
- Active source/config/operator-guidance stale scan (excluding historical feature artifacts and historical initial-input docs): no active `3100`; `RAZ_APP_ORIGIN` appears only in intentional negative tests proving the obsolete input is ignored/absent.
- Historical specs 001/002/003 and initial-input documentation retain 61 prior literals as unchanged historical evidence.
- Scoped final Prettier review: PASS. `git diff --check`: PASS with only existing LF-to-CRLF working-copy notices. The scoped source, tests, current docs, feature artifacts, ignored `.env.local`, and all 19 guard call sites were reviewed; no obsolete `appOrigin` remains in source.
- Reconciliation: 28/28 tasks, 16/16 requirements-checklist items, and 28/28 security-checklist items complete.
- Final port check: temporary production ports 32142 and 32143 are closed; the unrelated port-3000 listener remains PID 43148 and was not stopped or modified.
