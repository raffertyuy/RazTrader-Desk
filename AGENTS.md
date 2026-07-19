# Repository Agent Instructions

<!-- SPECKIT START -->
**Active feature plan**: [`specs/006-ibkr-yahoo-hybrid/plan.md`](specs/006-ibkr-yahoo-hybrid/plan.md)

## Delivery workflow: use the smallest safe path

Spec Kit remains the design and delivery workflow for substantial or high-risk
work. It is not required for every edit. Classify the request before creating a
branch or feature artifact, and do not turn evidence gathering into unrelated
product work.

`.specify/feature.json` points to the most recently selected feature directory;
it does not prove that feature is still active. A feature whose specification is
`Implemented`, `Complete`, or release-verified is historical unless the user is
continuing it. `docs/initial_agents.md` is historical input, not live guidance.

### Establish only the context the task needs

1. Read this file, the relevant constitution principles, and the current
   worktree status before editing. Preserve unrelated and user-authored changes.
2. Read the files and nearby tests that own the requested behavior. Do not load
   every completed feature artifact or every installed skill for an unrelated
   change.
3. For a full Spec Kit feature, inspect `.specify/integration.json`,
   `.specify/extensions.yml`, the active feature artifacts, and each skill when
   that phase is invoked. Execute non-optional hooks; optional auto-commit hooks
   require explicit user intent and must never sweep up unrelated changes.
4. Use Context7 or primary vendor documentation when an implementation decision
   depends on current library/API behavior. A known literal, local default, or
   repository-only documentation edit does not require external research.

### Choose one delivery profile

**Micro change — direct path.** Use for instructions/docs, comments, formatting,
copy, and non-behavioral configuration. Do not create Spec Kit artifacts. Review
the diff and run only formatting, parsing, link, or command checks relevant to
the changed files.

**Focused change — direct path with a short working plan.** Use for a bounded,
reversible bug fix or existing-behavior change whose acceptance outcome is
clear and which does not alter financial calculations, stored data semantics,
schema/migrations, import/backup/restore, API or backup contracts,
authentication/authorization, provider trust, dependency versions, or a
security boundary. Inspect affected consumers, implement the smallest coherent
change, and run focused tests plus a direct smoke when useful. Changing the
default port while retaining loopback-only binding and exact same-origin checks
belongs here; changing the host to `0.0.0.0`, relaxing accepted origins, or
weakening CSP does not.

**Full Spec Kit feature.** Use for a new user capability, ambiguous or broad
cross-layer behavior, critical financial/data work, migrations, destructive or
irreversible operations, external contracts/integrations, dependency changes
with material risk, or security/privacy/authentication boundary changes. Run
the installed skills in order: constitution when needed, specify (including its
generated requirements checklist), clarify, plan, an additional custom
checklist when the feature needs one, tasks, analyze, implement, verify, and
reconcile. Analysis itself remains read-only; a request for end-to-end delivery
is standing authorization to remediate CRITICAL and HIGH findings afterward
through the owning earlier phase and rerun analysis without pausing for routine
approval.

If a direct-path change grows into a full-path trigger, escalate at that point.
Do not silently absorb adjacent issues discovered during diagnosis. Fix an
adjacent issue only when it is necessary for the requested outcome or prevents
safe verification; otherwise report it separately.

### Match evidence to risk

- Prefer the smallest deterministic check that can fail for the changed
  contract. Add an automated regression when durable logic, a financial/data
  invariant, a security boundary, or meaningful recurrence risk warrants it;
  do not add one merely to populate every test layer.
- During implementation, run affected test files or the nearest unit,
  integration, or contract project. Do not run unrelated layers "for safety."
- For a localized UI/runtime change, use one affected repository Playwright
  flow **or** one Playwright MCP acceptance flow, including relevant console and
  network errors. Use both only when they provide different necessary evidence.
  `docs/regression-test.md` is a release/manual checklist, not a mandatory
  per-change ritual and not a substitute for automated financial, data, or
  security tests.
- A production build does not verify the Turbopack development path. When a
  change adds or moves a client-side dependency, changes shared client/server
  imports or runtime configuration, or otherwise affects the Next.js module
  graph, run an actual development-server smoke against the affected page. Use
  `npm run test:runtime` when its watchlist flow owns the risk; otherwise start
  the loopback dev server on an isolated port, request the affected page and
  APIs, inspect browser/server errors, and shut it down.
- Run a production build when build/server boundaries changed or as a full
  gate. Run database checks for schema/migration work. Run dependency audits
  when dependencies or lockfiles changed and for a release/security review.
- For full or release verification, execute each underlying gate once. Do not
  run `npm run verify` after separately running everything it already contains,
  or rerun unit/integration/contract suites when a coverage run already ran the
  same projects. Do not rerun an unchanged successful gate after documentation-
  only edits.
- Never hide a failed relevant check. Fix an in-scope cause and rerun the
  affected check; if the cause is unrelated, report it without expanding scope.
- Treat commands that spawn process trees (`next build`, `next dev`, and the
  Playwright wrappers) as still running until their owning process exits. Do not
  give them an intentionally short command timeout, and do not start a second
  build or dev server against the same `.next` directory after a timeout or
  interruption. Wait on a yielded command instead of launching a replacement.
- Before process-spawning work, capture a baseline of relevant Windows process
  IDs, command lines, and listeners. After any interrupted command, compare
  against that baseline before retrying. Stop every process tree added by the
  agent's work once it is no longer needed, including repository servers,
  build/browser workers, and MCP/REPL/tooling workers spawned by agent tool use.
  Preserve processes that predated the task, a server the user started, and the
  minimum host process required to finish the active response; never classify a
  process as shared or unrelated from its generic executable name alone.
- Do not start a replacement while an added process tree is still exiting. If no
  repository process remains and a Turbopack panic identifies inconsistent
  generated state, removing only the workspace `.next` directory is an
  acceptable recovery before one clean retry.
- Before handoff, repeat the process/listener inventory and reconcile it to the
  baseline. Agent-started servers, build workers, browser workers, temporary
  listeners, and no-longer-needed tool workers MUST have exited. Report any
  process that must remain for the active response, and do not claim cleanup is
  complete merely because the remaining executable is tooling rather than the
  application.

`speckit-taskstoissues`, deployment, publishing, paid-resource creation,
credential rotation, destructive data operations, and commits remain outside
the default workflow unless the user explicitly requests them.

`.specify/workflows/speckit/workflow.yml` is an unused vendor example and is
not repository policy; it omits required phases and does not define the Codex
workflow.
<!-- SPECKIT END -->

## Product and safety boundaries

RazTrader Desk is a private, single-user, local-first watchlist and portfolio
ledger. It is informational only. Optional read-only market-data and broker-data
integrations may be added behind explicit server-only application ports when the
active specification permits them. The normal application must still start and
remain useful without a broker login, paid subscription, cloud authentication,
or cloud database.

Never add order submission, order preview, order simulation, order reply,
modification, cancellation, automated trading, or wording that presents generated
content as financial advice. Never expose a generic broker passthrough endpoint.
Broker account positions, balances, executions, or historical statements require
a separately specified read-only or preview-and-confirm workflow and must never
silently mutate `ledger_events`.

Yahoo Finance and IBKR access are server-only and isolated behind typed provider
or broker ports. Never call a provider or broker from a client component, accept
an arbitrary provider URL, make fixtures look live, hide provider fallback, or
turn unavailable values into zero. Preserve actual provider, source time,
retrieval time, session, availability, freshness, and stale/offline/fallback
provenance. Normal tests must be deterministic and offline; live provider or
paper-account smokes are optional and separate.

For Client Portal Gateway or another local broker process, require an exact
loopback origin, scoped TLS handling, fixed read-only endpoint methods, bounded
timeouts, redirects, pacing, and safe errors. Never request brokerage usernames,
passwords, two-factor codes, cookies, tokens, or private headers. The market-data
adapter may call only the exact vendor-required account preflight and session
keepalive operations defined by the active feature contract; their bounded
identifier-bearing bodies must be drained without parsing. Authentication
status may transiently parse only allowlisted boolean fields from its bounded
body and must map them to locally authored status text. These bodies and all
unknown fields must never be retained, stored, logged, returned, cached, backed
up, exported, or otherwise used. All other raw account identifiers, session
identifiers, account properties, and raw response bodies remain prohibited.
Process-wide TLS weakening is prohibited. Broker reads remain disabled in
unauthenticated LAN mode unless a future reviewed authenticated design
explicitly permits them.

## Financial and data invariants

- `ledger_events` is the position source of truth. Reproject the full stable
  `(effectiveAt, eventOrder)` sequence after create, edit, delete, backdate, or
  import. Do not introduce an editable position balance.
- Authoritative quantities, prices, rates, fees, bases, and results use validated
  decimal strings and domain arithmetic. Convert to JavaScript numbers only in
  display adapters such as the chart; round only at documented display or
  explicit storage boundaries.
- A `POSITION_SNAPSHOT` sets an inventory baseline without representing a trade,
  cash flow, or realized result. It preserves earlier history and recorded sell
  results. Reject oversells and any sequence that becomes invalid downstream.
- Keep native-currency subtotals authoritative. Combine currencies only through a
  sourced FX quote, and expose the pair, rate direction, source time, and
  freshness. If a conversion is missing, keep the aggregate explicitly
  incomplete.
- CSV preview is non-mutating. Confirmation must revalidate the exact original
  bytes, signed decision claims, and current state, then apply one immediate
  transaction. Safe re-import skips existing positions; reset adds snapshots and
  preserves history.
- Restore is a bounded, validated, whole-dataset replacement with explicit
  confirmation and a safety copy. AI context is read-only, private, classified by
  provenance, and exposes no trade or mutation operation.

## Repository map and commands

The dependency direction is UI/transport -> application services and ports ->
pure domain rules, with concrete SQLite/provider/filesystem adapters at the outer
edge. Important locations are:

- `src/domain/`: pure accounting, indicators, imports, currency, validation, and
  portable schemas.
- `src/application/`: use cases plus replaceable provider/repository/system ports.
- `src/infrastructure/`: SQLite, migrations, repositories, cache, Yahoo/IBKR/
  offline/fixture adapters, and the server-only composition root.
- `src/app/api/v1/`: thin bounded HTTP adapters; `src/components/`: accessible UI.
- `drizzle/`: reviewed additive migrations; `tests/`: unit, integration,
  contract, desktop browser, fixtures, and optional live smoke.
- `specs/`: authoritative feature artifacts; `docs/`: operator/developer
  documentation. Completed specifications are historical evidence; use
  `.specify/feature.json` plus the spec status to identify current work.

Use the lockfile and exact Node `24.18.0` version pinned by `.nvmrc`. For a fresh
setup or when the dependency tree must be reinstalled, in PowerShell prepend it with
`$env:Path = "$env:NVM_HOME\v24.18.0;$env:Path"`, confirm `node --version`,
then run `npm ci`, copy `.env.example` to `.env.local` only when the local file
does not exist, run `npm run db:migrate`, and run `npm run dev`. Normal startup
must bind only to `http://127.0.0.1:3000`; `http://localhost:3000` is supported
when it resolves to that IPv4 listener. An intentional custom port uses, for
example, `npm run dev -- --port 3200` without a separate origin setting. Mutation
protection derives the target from the supported local runtime's fixed HTTP
transport plus incoming `Host` authority and requires the browser `Origin` to
match its scheme, host, and effective port exactly. It must not trust forwarded
headers or a framework URL scheme rewritten from them. `dev:lan` and `start:lan`
are explicit unauthenticated trusted-network diagnostics and must retain their
warning. Development origins must remain limited to `localhost`, loopback, and
current machine interface IPs without a wildcard; restart the development server
after an interface address changes. Do not repeat `npm ci` for a change that
leaves dependencies and the installed tree untouched.

Use the delivery profile above and the non-duplicative command sets in
`docs/testing.md`. The full release checklist remains in
`docs/regression-test.md`; it is not required for a focused change. Development
CSP may add `unsafe-eval` only for React/Next development tooling; production CSP
must remain strict and exclude it. Use isolated temporary databases for tests.
Do not run `drizzle-kit push`, hand-edit financial rows, copy an open SQLite
database as the normal backup method, or hide a failed relevant gate.

## Security, desktop UI, and repository hygiene

Every mutation must enforce bounded strict input, supported content type, and
same-origin intent. Keep SQL parameterized, identifiers structured, provider and
broker hosts fixed, external URLs allowlisted, user/provider text sanitized, and
public errors free of stacks, notes, secrets, request headers, raw account IDs,
upstream bodies, and local paths. Local mode trusts the OS account; it does not
provide encryption, authentication, or multi-user isolation. Hosted use requires
a new threat model and per-user authentication/authorization before deployment.

The supported UI is a desktop workspace at 1280x720 CSS pixels or larger. Do not
add mobile/tablet layouts, install prompts, a web-app manifest, an offline shell,
service-worker registration, background sync, or Cache Storage. Removal of the
legacy PWA must unregister only this application's worker and delete only its
namespaced caches; it must never delete user data or unrelated origin storage.

Never commit `.env*` (except `.env.example`), `.data/`, SQLite/WAL/SHM files,
backups, exports, logs, coverage, Playwright reports/results, or real portfolio
or brokerage data. The checked-in CSV and market-data fixtures are deliberate
synthetic test evidence. Update only the authoritative docs, contracts, and
feature artifacts actually affected by a behavior change; do not rewrite
historical evidence.
