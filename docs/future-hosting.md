# Future Hosted Architecture

This document is a portability direction, not a deployed architecture. The current product is
one trusted local user, SQLite, loopback-by-default Next.js, no login, and optional Yahoo. No
Supabase project, Cloudflare service, hosted authentication, production backup, or paid resource
is required or created by this feature. The current browser product is a desktop workspace at
1280x720 CSS pixels or larger; it has no manifest, service worker, install flow, mobile layout, or
application offline shell.

Do not expose the current server directly to the internet. Its local mutation guard derives the
target from fixed local HTTP semantics plus incoming `Host` authority, accepts only `localhost` or
an IP literal, and requires the browser `Origin` to match that scheme, host, and effective port
exactly. This is neither user authentication nor object authorization, and it is not a
TLS/proxy/public-host contract. The guard deliberately ignores forwarded host and protocol headers
and any framework URL scheme rewritten from them. A hosted reverse-proxy design must establish a
trusted external scheme and authority, then specify new authentication, authorization, CSRF, and
CORS controls for that deployment.

## Preserve the inner contracts

The future migration seam is the application port layer:

- asset/watchlist/ledger/preferences/planning/import/backup repositories;
- transaction and idempotency boundaries;
- `MarketDataProvider` and normalized cache repository;
- clocks/ID generation; and
- versioned HTTP, backup, and AI-context DTOs.

Pure accounting, import decisions, backup validation, FX aggregation, indicators, and content
classification should remain unchanged. Replace adapters and composition, not the domain
formulas.

The App Router pages and `src/features/` controllers are presentation ownership, not a reason to
move financial logic into a browser or hosted edge runtime. Preserve route semantics and
provider-neutral DTOs where useful, but do not persist private editor/import/restore authority in
URLs or browser storage merely to make a hosted UI resumable.

## Supabase/Postgres repository mapping

One credible hosted adapter is Supabase Postgres. Map each portable SQLite table to a Postgres
table while adding an authenticated owner/tenant key:

| Local table                           | Hosted direction                                                                                                         |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `assets`                              | Per-user selected asset or shared canonical instrument plus user-owned association; preserve canonical provider identity |
| `watchlist_memberships`               | `(user_id, asset_id)` uniqueness and per-user contiguous/order version                                                   |
| `ledger_events`                       | Per-user immutable identity/stable order; exact decimal representation and full projection validation                    |
| `position_theses`, `personal_targets` | Per-user rows with the same bounds and provenance                                                                        |
| `user_preferences`                    | One row per authenticated user instead of singleton ID 1                                                                 |
| `import_batches`                      | Per-user safe provenance and atomic snapshot links                                                                       |
| `market_cache_entries`                | Either shared by canonical request where licensing permits or per-user; never use RLS bypass casually                    |
| `idempotency_records`                 | Per-user/operation/key hash, bounded expiry and response                                                                 |

Postgres `numeric` can preserve exact values if precision/scale and serialization are proved
compatible; retaining canonical decimal text plus CHECK constraints is the safest contract-
preserving first adapter. Never convert through JavaScript `number`. UTC instants, portable UUIDs,
event ordering, snapshot semantics, and complete trial projection remain mandatory.

Use real Postgres transactions with the same atomic boundaries. For ledger/import/restore,
acquire appropriate per-user/advisory/row locks so two server instances cannot allocate the same
event/order or confirm a stale preview concurrently. Do not perform provider/network calls
inside a database transaction.

## Authentication and authorization

A hosted version requires before launch:

- verified user authentication (for example Supabase Auth) with secure session handling;
- authorization on every server action/route, not just hidden UI;
- RLS enabled and tested for every user-owned table and storage object;
- policies based on trusted authenticated subject, never a client-supplied user ID;
- service-role credentials confined to trusted server runtime and used minimally;
- explicit admin/support access with auditability;
- CSRF/origin protection appropriate to the chosen cookie/token design;
- rate limiting and abuse controls per identity/IP/operation;
- tenant-isolation tests, including guessed UUIDs, joins, backups, imports, and AI context; and
- account lifecycle/export/delete/retention policy.

Local assumptions about OS filesystem protection and one trusted user no longer apply.

## SQLite export/import mapping

Use the versioned portable backup as the migration input, not a live `.sqlite` upload to
production. A migration tool should:

1. parse and validate the v1 checksum/schema/relationships/ledgers locally;
2. authenticate the destination user and create a migration ID/idempotency key;
3. map singleton preferences to that user;
4. insert assets/import batches/watchlist/ledger/theses/targets in dependency order in one
   bounded server transaction or staged verified job;
5. reproject every ledger using the same domain implementation;
6. compare counts/digests and retain a recoverable source export; and
7. report conflicts explicitly—never silently merge events or canonical assets.

The portable document excludes cache and idempotency state, which should be rebuilt. Preserve
source IDs when safe or maintain a complete source-to-destination mapping in migration evidence.

## Cloudflare options

Cloudflare can provide DNS, TLS, WAF/rate limiting, and possibly static/edge delivery, but the
current native `better-sqlite3` and `yahoo-finance2` Node behavior must not be assumed to run in
a Worker. Reasonable options to evaluate are:

- host the Next Node runtime on a supported Node/container platform behind Cloudflare;
- serve only public/static assets at the edge while API routes remain Node server-side; or
- replace incompatible infrastructure adapters only after contract/performance/security tests.

Cloudflare Tunnel may help private remote access, but it is not a substitute for application
authentication/authorization. Do not tunnel the current unauthenticated app publicly.

Revalidate Next.js App Router/runtime support, Web APIs, native modules, streaming, response
headers/CSP, egress controls, and database connection strategy against the exact
platform/version.

The local `allowedDevOrigins` list is only a Next.js development-internal allowance for
`localhost`, loopback, and current machine interface IPs. It has no wildcard, is not production
CORS or authentication, and must not be repurposed as a hosted origin policy.

## Hosted browser delivery

Hosting does not automatically authorize a responsive/mobile or installable product. A hosted UI
may retain the current desktop-only 1280x720 support contract, but it still needs authenticated
route ownership, per-user data loading, safe history/focus behavior, and tenant-isolated error
handling. If mobile, tablet, PWA installation, background behavior, or an offline data replica is
desired, specify it as a separate feature with a new privacy/threat model and dedicated browser
storage, conflict, revocation, and queued-mutation analysis.

Do not reintroduce a service worker as a generic performance fix. Static assets may use the
chosen hosting platform's ordinary HTTP/CDN cache policy, but private page/RSC/API responses,
portfolio data, exports, AI context, and mutations must remain non-public and must not be cached
without an authenticated per-user design. Provider degradation should continue to mean that the
application server is reachable while the upstream provider is not; it is distinct from the
browser being unable to reach the hosted application.

## Yahoo and egress revalidation

Hosting changes provider risk materially. Before any public/shared deployment, re-check:

- Yahoo terms, exchange attribution/delay rules, redistribution and caching rights;
- whether data-center/cloud egress is allowed and operationally reliable;
- `yahoo-finance2` Node/runtime/cookie behavior and security advisories;
- fixed provider-host allowlists and SSRF-resistant request construction;
- per-user/global request quotas, batching, cache sharing, retry/backoff, and circuit breaking;
- whether news metadata/thumbnails may be displayed to hosted users; and
- an approved provider replacement/degraded mode if Yahoo becomes unsuitable.

Zero local recurring cost does not imply a hosted service has zero compute, egress, database,
monitoring, or legal cost.

## Hosted backups and disaster recovery

Define and test:

- managed database point-in-time recovery and encrypted backups;
- restore drills into an isolated environment with count/projection/tenant checks;
- user-level portable export/import and schema-version compatibility;
- retention, deletion, legal hold, and regional requirements;
- key/secret rotation and access audit logs;
- cache rebuild strategy; and
- recovery-point and recovery-time objectives.

Do not treat the local online SQLite safety-copy mechanism as a production hosted backup system.

## Rate limiting and abuse controls

Apply separate bounded limits to search, quote/detail refresh, imports, restores, backups,
AI-context export, authentication, and all mutations. Include request byte/row/field limits,
per-user concurrency, provider-wide budgets, idempotency, timeouts, and safe `429` responses.
Distributed singleflight/backoff may require a shared coordinator; an in-process Map is not
enough across multiple instances.

Protect expensive reads from scraping and backups/AI context from bulk exfiltration. Logs and
metrics must use IDs/error classes, not notes, holdings, raw documents, tokens, or provider
cookies.

## Go-live gate

Before hosting, complete a new Spec Kit feature and threat model covering authentication, RLS,
tenant isolation, secrets, encryption, provider/legal review, costs, observability, backups,
rate limits, CSP/CORS/CSRF, dependency/runtime compatibility, browser-storage/cache policy,
supported viewport/product surfaces, privacy policy, and incident response. Run automated
cross-tenant and authorization tests. Local release evidence does not authorize or validate a
hosted deployment.
