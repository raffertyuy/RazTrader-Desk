# Security and Threat Model

## Review status

This document defines the current desktop-only threat model, dependency/license dispositions, and
residual risks. Record the current local-runtime boundary results in the
[active runtime verification](../specs/004-local-network-runtime/verification.md). The completed
[prior local-runtime verification](../specs/003-fix-local-runtime/verification.md),
[desktop feature verification](../specs/002-desktop-workspace-redesign/verification.md), and
2026-07-13 original-release review under
[`specs/001-investor-watchlist-ledger`](../specs/001-investor-watchlist-ledger/verification.md)
remain historical evidence; the original PWA controls do not describe the final runtime.

The local trust model is one user on one machine. Normal startup is loopback-only and has no
application login. This reduces remote exposure but does not eliminate untrusted browser, CSV,
JSON, Markdown, provider, dependency, or filesystem inputs. Optional LAN mode is intentionally
unauthenticated and has materially higher residual risk.

## Protected assets

- holdings, transaction history, costs, realized/unrealized results, notes, theses, exits, and
  targets;
- SQLite database/WAL/SHM, JSON exports, restore safety copies, AI context, and browser
  artifacts;
- integrity of ledger projection, imports, restore, watchlist order, and preferences;
- Yahoo cookie/crumb state, upstream request budget, normalized cache, and timestamps;
- environment/configuration, local paths, preview/restore tokens, and idempotency keys; and
- the local machine/network boundary.

## Trust boundaries

```text
Untrusted browser/CSV/JSON/Markdown
        -> Next route validation/origin boundary
        -> application/domain rules
        -> parameterized SQLite repositories

Validated canonical symbols
        -> server-only provider boundary
        -> Yahoo Finance (untrusted upstream)
        -> normalizer/cache

App Router URL/presentation state  !=  private draft/mutation authority

One-release legacy browser cleanup
        -> exact same-origin root /sw.js registration metadata
        -> exact raz-public-* Cache Storage names only
        -> never SQLite/IndexedDB/cookies/preferences/other storage

Optional local CLI output
        -> user-selected filesystem path / downstream AI (private disclosure boundary)
```

## Threat-model review matrix

Status vocabulary:

- **Verified**: source review and the dated hostile/regression evidence exercised the stated
  control.
- **Current release gate**: required for the current release record. The active runtime boundary
  belongs in `004` verification; completed `002` and `003` results remain historical evidence.
- **Operational**: safety also depends on operator behavior documented here.
- **Hosted blocker**: acceptable only for loopback/local scope and must be redesigned before
  public hosting.

| Threat / boundary                             | Expected control                                                                                                                                                                                                                                                                                                                  | Current source evidence                                                           | Status and residual risk                                                                                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Oversized/malformed JSON                      | Check declared and actual bytes before parse; fatal UTF-8; strict schemas; bounded issue output                                                                                                                                                                                                                                   | `src/lib/security/requests.ts`, route Zod schemas                                 | Verified 2026-07-13. A request is still held in memory up to its explicit limit.                                                                                                     |
| Unknown query/path/body fields                | Strict Zod objects, bounded query/path parsing, stable field paths                                                                                                                                                                                                                                                                | `parseSearchParams`, `parsePathValue`, route schemas                              | Verified 2026-07-13 across route schemas and hostile requests.                                                                                                                       |
| CSRF/cross-origin mutation                    | Derive the target from fixed local HTTP semantics plus incoming `Host` authority; permit only `localhost`/IP literals; require exact normalized `Origin` scheme/host/effective port and `Sec-Fetch-Site: same-origin` when present; ignore forwarded headers and any framework URL scheme rewritten from them; no permissive CORS | `assertSameOrigin`, mutation handlers, security-boundary and actual-runtime tests | Current release gate. Rejection occurs before service/data change. This is request-intent protection, not authentication; a process/page already on the same origin remains trusted. |
| Content-type confusion                        | Require `application/json`; allow only bounded multipart for CSV preview                                                                                                                                                                                                                                                          | `assertJsonContentType`, import preview handler                                   | Verified 2026-07-13 for unsupported types and multipart limits.                                                                                                                      |
| SQL injection                                 | Drizzle or prepared statements with bound values; dynamic table/column names are compile-time constants                                                                                                                                                                                                                           | `src/infrastructure/repositories/`, typed schema                                  | Verified 2026-07-13 by repository review and hostile values. Raw SQL still requires review when changed.                                                                             |
| Partial financial mutation                    | Full domain trial projection plus synchronous `BEGIN IMMEDIATE`; throw rolls back                                                                                                                                                                                                                                                 | ledger/import/backup repositories and `database-repository.ts`                    | Verified 2026-07-13 by oversell, backdate, and injected write-failure regressions. SQLite remains single-writer.                                                                     |
| Decimal corruption                            | Canonical decimal strings, 38/18 input limits, Decimal precision 50, TEXT storage, display-only rounding                                                                                                                                                                                                                          | `src/domain/shared/decimal.ts`, schema CHECKs                                     | Verified 2026-07-13 with boundary and property cases. Calculated output can exceed input digits by design.                                                                           |
| Arbitrary URL/SSRF                            | Routes accept asset IDs/structured references, provider hosts are library-internal, canonical symbol alphabet only; never fetch news articles                                                                                                                                                                                     | provider port/Yahoo adapter, URL policy                                           | Verified 2026-07-13; route search/refresh cannot supply a URL. Provider library behavior remains an upstream dependency.                                                             |
| Yahoo response-shape/content drift            | Runtime normalization, finite decimals, bounded text, invalid OHLC rejection, safe failure class; do not use failed-validation raw result                                                                                                                                                                                         | Yahoo normalizer/provider                                                         | Verified 2026-07-13 with malformed recorded shapes. Last valid cache can still be old.                                                                                               |
| Provider rate abuse/outage                    | Queue concurrency 2/250 ms, quote chunks 50, 8 s attempts, two-attempt retry, singleflight, negative backoff, stale fallback                                                                                                                                                                                                      | Yahoo provider, `MarketDataService`                                               | Verified 2026-07-13 for scheduling/backoff/fallback. In-process controls do not coordinate multiple hosted instances.                                                                |
| Provider fixtures shown as live               | Strict runtime mode enum, explicit guard, distinct provider/label, no outage fallback to fixtures                                                                                                                                                                                                                                 | `src/lib/config/env.ts`, fixture provider                                         | Verified 2026-07-13 at startup and in production UI. A developer can still deliberately run guarded fixture mode.                                                                    |
| User Markdown XSS                             | Raw HTML disabled; restrictive element/attribute/protocol schema; strip active elements; React rendering                                                                                                                                                                                                                          | Markdown policy and `SafeMarkdown`                                                | Verified 2026-07-13 for hostile tags/protocols/GFM. Sanitizer dependencies must stay patched.                                                                                        |
| Provider/news HTML XSS                        | Normalize bounded plain text; never `dangerouslySetInnerHTML`; never scrape pages                                                                                                                                                                                                                                                 | news normalizer/UI                                                                | Verified 2026-07-13 with hostile fixture strings rendered as text.                                                                                                                   |
| Unsafe external link/tabnabbing/referrer leak | HTTPS only, no credentials/whitespace, new tab with `noopener noreferrer`, no-referrer; omit unsafe URL                                                                                                                                                                                                                           | `src/lib/security/urls.ts`, news/Markdown components                              | Verified 2026-07-13 for mixed/encoded schemes. Users may still choose to visit an untrusted HTTPS site.                                                                              |
| Malicious thumbnail                           | HTTPS only and exact/subdomain host allowlist for `yimg.com`/`zenfs.com`; omit otherwise; CSP image restriction                                                                                                                                                                                                                   | URL policy, `next.config.ts`                                                      | Verified 2026-07-13 for host-suffix cases. Remote image content remains provider-controlled.                                                                                         |
| CSV parser confusion/injection                | 1 MiB, 1,000 rows, 16 KiB record, exact six headers, RFC parser, strict field limits, formula text inert                                                                                                                                                                                                                          | `src/domain/imports/`, import handlers                                            | Verified 2026-07-13 for BOM, quotes, newlines, formula text, invalid UTF-8, and limits.                                                                                              |
| Import replay/drift/partial state             | Process-random 32-byte HMAC, signed 15-minute claims, SHA-256 content/decision digest, reparse/recompute, explicit reset, one transaction, hashed idempotency where wired                                                                                                                                                         | composition root, import services/repository, idempotency repository              | Verified 2026-07-13 across confirm/replay paths. Restart intentionally invalidates previews; clients must preview again.                                                             |
| Filename/path injection                       | Retain sanitized basename only, remove controls, bound length; no uploaded path in provenance                                                                                                                                                                                                                                     | `sanitizeImportFileName`, import schema                                           | Verified 2026-07-13 for slash, backslash, control, and length cases.                                                                                                                 |
| Malicious/oversized backup                    | 10 MiB fatal UTF-8 JSON, strict v1 schema, checksum, global IDs, relationships, counts, decimal and ledger validation before mutation                                                                                                                                                                                             | backup schema/service                                                             | Verified 2026-07-13 for malformed/future/duplicate/broken/impossible cases. Large valid documents still consume local resources.                                                     |
| Destructive/partial restore                   | Bounded restart-scoped preview, explicit replacement confirmation, integrity-checked online safety copy under private `recovery/`, immediate transaction, dependency order, projections/FK/count checks                                                                                                                           | composition root, backup service/repository, online backup                        | Verified 2026-07-13 for replacement and rollback failures. Safety copies share the local disk/failure domain.                                                                        |
| Backup/AI data exfiltration                   | Loopback default, no-store responses, ignored private paths, explicit user export; no secrets/absolute paths in schema                                                                                                                                                                                                            | config, handlers, `.gitignore`, schemas                                           | Verified 2026-07-13; operational. Anyone reaching the unauthenticated local/LAN origin can read private exports.                                                                     |
| AI-triggered trade/mutation                   | AI document `readOnly: true`; CLI/GET only; no action/tool/mutation schema                                                                                                                                                                                                                                                        | AI schema/service/CLI/handler                                                     | Verified 2026-07-13. A downstream program may have capabilities unrelated to this contract.                                                                                          |
| Secret/path/stack leakage in errors           | Stable public `AppError`; unknown error becomes generic 500; bounded safe provider errors; CLI generic failure                                                                                                                                                                                                                    | API error/response helpers, providers, scripts                                    | Verified 2026-07-13 with hostile failures. Server/process-manager logs still require private handling.                                                                               |
| Sensitive logging                             | Log only request IDs/codes/durations if added; never notes, CSV, backup, AI JSON, cookies, crumbs, or SQL values                                                                                                                                                                                                                  | design rule; no general content logger                                            | Verified 2026-07-13 in runtime and final source review. Future observability must apply structured redaction.                                                                        |
| Over-broad legacy PWA cleanup                 | Exact same-origin root scope; at least one worker; every present slot exactly same-origin `/sw.js`; delete only `raz-public-*`; bounded/idempotent failure and one reload guard                                                                                                                                                   | `legacy-pwa-cleanup.ts`, cleanup unit and retirement E2E                          | Current release gate. Mixed/non-root/query/cross-origin registrations and unrelated caches/storage must survive. Browser API denial is a safe bounded failure.                       |
| PWA/offline behavior reintroduced             | No registration call, manifest, worker/offline resource, install/update UI, background sync, queued write, or Cache Storage fallback; CSP denies workers/manifests                                                                                                                                                                | App Router/layout, `next.config.ts`, retirement/security tests                    | Current release gate. An unreachable local server produces an ordinary connection failure; provider degradation is tested with the server still reachable.                           |
| Clickjacking/MIME/referrer/device abuse       | `DENY`, `nosniff`, no-referrer, restrictive Permissions-Policy, CSP                                                                                                                                                                                                                                                               | `next.config.ts`                                                                  | Verified 2026-07-13 in production responses. CSP permits inline script/style for Next/theme compatibility; tighten with nonces if feasible.                                          |
| Local database disclosure                     | Loopback default, ignored files, private-dir/file mode attempt, safe error diagnostics                                                                                                                                                                                                                                            | DB client, scripts, `.gitignore`                                                  | Verified 2026-07-13; operational. There is no app encryption at rest; OS account/disk/backup posture remains the user's responsibility.                                              |
| Database corruption/data loss                 | WAL + FULL + foreign keys + timeout checks, migrations, integrity-checked online safety backup, portable backup                                                                                                                                                                                                                   | DB client/migrations/online backup                                                | Verified 2026-07-13; operational. Same-disk safety copies are not disaster recovery.                                                                                                 |
| Idempotency key disclosure/reuse              | Store SHA-256 key hash and request hash, max 24 h, bounded JSON response, same key/different request conflict                                                                                                                                                                                                                     | schema/idempotency repository                                                     | Verified 2026-07-13 for expiry/pending/conflict/route wiring. Guessable client keys still require secure transport in hosted mode.                                                   |
| Dependency/supply-chain compromise            | Exact versions, lockfile, `npm ci`, allowlisted native install scripts, audits and license inventory                                                                                                                                                                                                                              | `package.json`, `package-lock.json`, `.npmrc`                                     | Reviewed 2026-07-13: no high/critical advisory, two applicable moderate advisory families documented below. Locking reduces drift but does not prove safety.                         |
| LAN eavesdropping/unauthorized access         | Separate warning-bearing opt-in script; trusted private network only; no public forwarding                                                                                                                                                                                                                                        | `warn-lan.ts`, package scripts, README                                            | Hosted blocker. Plain LAN HTTP has no confidentiality/authentication; any reachable device may access/modify portfolio data.                                                         |
| Public/multi-user hosting                     | Authentication, authorization, RLS/tenant isolation, HTTPS, secrets, distributed limits/idempotency, audit/backups                                                                                                                                                                                                                | `docs/future-hosting.md`                                                          | Hosted blocker. Current local controls are insufficient for internet exposure.                                                                                                       |

## Input and transaction limits

| Boundary             | Limit/control                                                                   |
| -------------------- | ------------------------------------------------------------------------------- |
| Default JSON body    | 256 KiB unless a narrower/broader route-specific bound is explicit              |
| Position CSV         | 1 MiB, 1,000 rows, 16 KiB record, six columns, 32-char symbol, 8,192-char notes |
| Backup restore       | 10 MiB plus collection-specific maxima                                          |
| Provider search/news | Search query <=100 code points and result 1-20; news 1-50                       |
| Provider symbol      | Supported uppercase alphabet, 1-32 characters                                   |
| Cached payload       | Valid JSON, <=1 MiB per row at the SQLite constraint                            |
| Idempotent response  | Valid JSON, <=256 KiB, expiry <=24 hours                                        |
| Public API issues    | At most 1,000 normalized validation issues                                      |

Limits must be checked before expensive parsing/mutation where possible. Increasing them requires
performance and denial-of-service revalidation.

## Browser and rendering controls

Production responses set:

```text
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
```

The CSP defaults to same origin; forbids base/object/frame ancestors; restricts forms,
connections and fonts; sets `worker-src 'none'` and `manifest-src 'none'`; and permits images only
from self/data/Yahoo image CDN. `unsafe-inline` remains for script/style compatibility with the
current Next/theme output and is a documented residual to revisit with nonce/hash support. The
development server alone adds `unsafe-eval`, which React's development tooling requires; production
responses must never include it. Do not broaden either profile with wildcards, arbitrary
image/connect hosts, remote scripts, worker sources, or manifest sources to fix a feature casually.

`npm run test:runtime` is the deterministic isolated development security smoke: it verifies the
development CSP and fails on unexpected browser/runtime errors. The production-backed
`npm run test:e2e` matrix verifies that `unsafe-eval` is absent while the remaining CSP directives
stay enforced.

All API and private JSON responses are `no-store`. The application has no service worker, offline
document, cached navigation, browser market fallback, or queued mutation. Cache Storage is not an
application persistence layer; it is touched only by the narrow one-release legacy cleanup
described below.

## Exact legacy cleanup boundary

Registration eligibility is all-or-nothing:

1. `registration.scope` must equal the exact same-origin root URL.
2. At least one of `installing`, `waiting`, or `active` must be present.
3. Every present worker's `scriptURL` must equal the exact same-origin `/sw.js` URL. A query,
   fragment, different path/origin, non-root scope, missing worker, or mixed worker identity is
   denied and preserved.
4. Cache deletion eligibility is independently limited to names beginning `raz-public-`.

| Cleanup may inspect/delete           | Cleanup must preserve and not enumerate for deletion            |
| ------------------------------------ | --------------------------------------------------------------- |
| Service-worker registration metadata | SQLite/application databases                                    |
| An exact eligible registration       | Unrelated or mixed registrations/workers                        |
| Cache Storage key names              | Non-`raz-public-` Cache Storage and unrelated cache entries     |
| Exact `raz-public-*` cache names     | IndexedDB, cookies, local storage, preferences, exports/backups |
| One narrow session reload-loop guard | Other session storage, files, paths, notes, tokens, ledger data |

Missing APIs are a safe no-op. Registration/cache operations proceed independently so one failed
enumeration does not broaden or hide the other bounded attempt. Any false return, rejection, or
API/CSP denial produces a generic bounded retry/manual-reload notice; it must not contain a raw
exception, URL, path, note, token, header, or secret. If the exact legacy worker still controls
the document after otherwise successful cleanup, at most one `location.replace(location.href)`
may occur before editors become interactive. The narrow session guard prevents a reload loop and
must never cause other session/local storage to be cleared. Operating-system/browser shortcuts
from an older installed PWA are outside web cleanup and require manual removal.

## Provenance and private presentation state

Market values must expose provider/source, source observation time, retrieval or last-success
time, applicable session, and freshness. Stale/provider-error data carries its last-success value
inline; fresh data keeps the same information in a labelled disclosure. Missing and inapplicable
values remain explicitly unavailable/not applicable. Display timestamps follow the saved timezone
and expose a full absolute timestamp to assistive technology. Fixture values remain visibly
synthetic and never substitute for a failed live provider.

Durable browser state is limited to validated route/presentation choices and the existing
preference contract. Never place CSV bytes, private notes, unsaved ledger/thesis/target/settings
fields, preview/restore tokens, checksums, signed decisions, current-state claims, destructive
approval, completed-result authority, idempotency keys, or mutation bodies in a URL, History
state, Cache Storage, IndexedDB, cookies, telemetry, or public logs. Reloading `/portfolio/import`
restores Source only; later stages are deliberately non-resumable so old confirmation authority
cannot be replayed.

## Secrets and private artifacts

The repository ignores `.env*` except `.env.example`, `.data/`, `*.sqlite*`, database files,
backups/exports, logs, coverage, Playwright reports/results, and TypeScript caches. Before final
delivery, inspect tracked/untracked changes for:

- real holdings/notes or copied user CSV beyond the intentional fixture;
- environment secrets, cookies, crumbs, tokens, request headers, and absolute paths;
- SQLite/WAL/SHM, safety backups, JSON exports, screenshots/videos/traces, and reports;
- raw Yahoo/provider payloads with terms/privacy concerns; and
- debug logs or stack traces.

The import preview signing secret, restore tokens, and idempotency keys must never appear in
client bundles or logs. A hosted deployment requires managed secret storage and rotation.

## Local and LAN residual risks

Local mode assumes the OS user account and filesystem permissions are trusted. It does not
provide database encryption, password recovery, malware defense, secure deletion, multi-user
isolation, or a legal retention regime. Other processes running as the user can read files and
access loopback.

LAN mode adds unauthenticated read/write exposure, plain-HTTP observation/tampering, shared
browser/origin risk, and firewall mistakes. Use it only on a trusted private network for brief
testing. Stop it afterward, do not port-forward, and do not use on public Wi-Fi.
Same-origin request-intent checking does not authenticate a LAN client; every device that can
reach the warned LAN runtime may be able to read or mutate portfolio data. Next.js development
origins remain an exact, no-wildcard list of `localhost`, loopback, and IP addresses present when
the process starts. That list only admits development internals; it is not CORS or authentication,
and an interface-address change requires a development-server restart.

## Future hosted security requirements

Internet or multi-user deployment is blocked until a new threat model implements and verifies:

- trusted HTTPS and secure session/authentication lifecycle;
- authorization on every object/action and deny-by-default RLS for every tenant-owned table;
- server-only service credentials, secret rotation, and least privilege;
- CSRF/CORS/origin design matched to cookie/token transport;
- per-user/IP/provider distributed rate limits, idempotency, and abuse controls;
- cross-tenant ID/backup/import/AI-context tests and audit trails;
- encrypted managed backups, restore drills, retention/delete policy, and incident response;
- privacy/terms/market-data/news redistribution review; and
- runtime, native-module, Yahoo egress, CSP, browser-storage, and cache-policy revalidation.

See [future hosting](future-hosting.md). Cloudflare/Tunnel, Supabase, or a hidden UI does not by
itself satisfy these requirements.

## Dependency, vulnerability, and license evidence

The dated values below are the retained `001` release record. Record future release output and any
changed disposition in that release's current evidence; completed `002` and `003` verification
remains unchanged, and no historical pass may be silently carried forward.

| Evidence field                  | Required record                                                        | Current value                                                                                       |
| ------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Reproducible dependency install | `npm ci`, Node/npm versions, date                                      | PASS 2026-07-13 on Node `v26.4.0` / npm `11.17.0`; 727 packages in 44.51 seconds                    |
| Production dependency audit     | `npm audit --omit=dev --audit-level=high` exit/result and dispositions | PASS 2026-07-13, exit 0 at high threshold; 2 moderate, 0 high/critical                              |
| Full dependency audit           | `npm audit --audit-level=high` exit/result and dispositions            | PASS 2026-07-13, exit 0 at high threshold; 6 moderate, 0 high/critical                              |
| High/critical findings          | Package/advisory, reachability, remediation or blocking rationale      | None                                                                                                |
| Exact dependency inventory      | `package.json` + `package-lock.json` review date                       | Exact direct pins and 895 lockfile package entries reviewed 2026-07-13                              |
| License inventory               | Direct/transitive packages, license, exception/notice obligations      | Reviewed 2026-07-13; no missing metadata; direct packages MIT/Apache-2.0/ISC                        |
| Native install scripts          | Confirm only intentional allowlisted packages/scripts                  | Better SQLite, esbuild, Sharp, and unrs are intentional; optional Darwin fsevents absent on Windows |
| Yahoo software/data terms       | `yahoo-finance2` license plus current Yahoo terms/date/use assessment  | MIT package; Yahoo terms rechecked 2026-07-13 for local-only use; see data-sources                  |
| Lightweight Charts attribution  | License/attribution requirement and UI verification                    | Apache-2.0 package; built-in logo enabled plus visible TradingView link                             |
| Recorded fixtures               | Source/date, raw sensitive fields removed, redistribution review       | Synthetic/reviewed test-only normalized records; no cookies, headers, or user data                  |
| Optional live smoke             | Dated pass/fail/skipped reason; no raw payload committed               | PASS 2026-07-13, 1/1 bounded AAPL normalized observation; no raw payload                            |

The full lockfile license inventory contains permissive MIT/MIT-0/ISC/Apache-2.0,
BSD/0BSD/BlueOak/MPL/Python-2.0/CC/dual-license entries and 14 platform-specific Sharp/libvips
packages carrying LGPL-3.0-or-later (alone or combined with Apache/MIT). No package lacked
license metadata. The libvips binaries are a transitive Sharp runtime component; anyone
redistributing packaged binaries must preserve notices/source-offer obligations as applicable
and obtain legal review for their distribution model.

Two moderate advisory families remain deliberately dispositioned rather than force-fixed:

- Next `16.2.10` contains nested PostCSS `8.4.31` affected by `GHSA-qx2v-qp2m-jg93`. This app
  neither accepts nor stringifies user-controlled CSS. npm offers only a forced incompatible
  Next downgrade, so the exact pin is retained pending a compatible Next update.
- Drizzle Kit's development-only loader contains esbuild `0.18.20` affected by
  `GHSA-67mh-4wv8-2f99`. It is not shipped in the production server and repository commands do
  not expose its development server to untrusted origins. npm's proposed fix is an incompatible
  Drizzle Kit downgrade; monitor and upgrade deliberately.

Do not use `npm audit fix --force` or an incompatible upgrade merely to suppress a report. Assess
reachability and patch deliberately while keeping the lockfile and test evidence truthful. A
high/critical issue that is applicable and unresolved blocks completion.

## Desktop security release checklist

The active [runtime verification](../specs/004-local-network-runtime/verification.md) must prove
the current boundary results. The completed
[prior runtime verification](../specs/003-fix-local-runtime/verification.md) and
[desktop redesign verification](../specs/002-desktop-workspace-redesign/verification.md) remain
historical evidence:

- hostile route, origin/content-type, CSV/formula, Markdown/URL, provider-shape, backup,
  idempotency, and error-redaction regressions pass;
- route bounds, same-origin mutations, transactions, SQL identifiers, provider hosts, client
  imports, authoritative arithmetic boundaries, and private browser-state prohibitions pass;
- exact root-worker/cache-prefix cleanup is idempotent and preserves every unrelated worker,
  cache, browser-storage value, and application/private data set;
- production browser inspection finds no registration call, manifest/install/update surface,
  offline shell, background sync, cached navigation, or queued write; legacy URLs return
  not-found and CSP denies workers/manifests; the development-only runtime smoke permits
  `unsafe-eval`, while production CSP excludes it;
- provider-degradation tests keep the local server reachable, retain eligible labeled SQLite
  fallback, and never present a fixture/missing value as live or zero;
- both audits, exact dependency/native-script inventory, and changed advisory/license
  dispositions are recorded from current output; and
- final source/status review finds no secret, database, raw provider response, real portfolio
  content, export/backup, log, coverage output, or generated browser artifact in delivery scope.

The original SC-016 checklist and its PWA-specific evidence remain intact in the historical `001`
verification. Hosted blockers and local/LAN residual risks remain explicit rather than being
treated as defects in this local single-user scope.

## Optional IBKR gateway boundary

Hybrid and strict IBKR modes call only the official Client Portal Gateway on an exact HTTPS
loopback origin. The adapter exports typed read-only operations rather than an arbitrary request
passthrough, rejects redirects, bounds responses and timeouts, and scopes local self-signed TLS
handling to the IBKR client. It never uses process-wide TLS weakening.

RazTrader never asks for or receives the IBKR username, password, two-factor code, or browser
cookies. The fixed account-preflight and keepalive bodies are limited to 64 KiB and drained without
parsing; authentication status immediately projects only allowlisted booleans. No session
identifier, raw account identifier, account property, unknown status field, arbitrary upstream
message, or raw response body is stored, logged, returned, cached, backed up, exported, or used by
application services.

The application implements no order placement, preview, reply, modification, cancellation, or
automated-trading endpoint and does not read brokerage positions, balances, activity, or watchlist
membership. The local watchlist and ledger remain authoritative. IBKR reads remain disabled in
unauthenticated LAN mode. Normal tests use deterministic fixtures; an authenticated live
market-data observation is optional and bounded.
