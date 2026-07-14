# Repository Agent Instructions

> **Historical snapshot only.** This file records earlier instruction input and is not loaded as
> repository guidance. The root `AGENTS.md` and `.specify/memory/constitution.md` are authoritative.

<!-- SPECKIT START -->
## Spec Kit is the mandatory delivery workflow

For every feature, behavioral change, or bug fix, own and execute the complete
Spec Kit lifecycle. A user describes the desired outcome once; do not ask the
user to invoke individual Spec Kit skills or to move the work between phases.
Continue through specification, implementation, and verification in the same
task whenever it is safe to do so.

Pure explanation, investigation, or status requests do not create feature
artifacts. Small repository-maintenance changes that do not affect product
behavior may be handled directly, with proportionate verification.

### Always establish the active context first

1. Read this file and `.specify/memory/constitution.md`.
2. Inspect `.specify/integration.json`, `.specify/extensions.yml`, and the
   installed `.agents/skills/speckit-*` instructions instead of assuming a
   different Spec Kit version or integration.
3. Determine the active feature and branch using the repository's Spec Kit
   scripts. If an active feature exists, read its `spec.md`, `plan.md`,
   `tasks.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`,
   and `checklists/` wherever present. The current plan is authoritative for
   technologies, project structure, and commands unless it conflicts with the
   constitution or the user's latest request.
4. Inspect the worktree before editing. Preserve unrelated and user-authored
   changes; never discard them to make the workflow easier.
5. Read and execute all enabled hooks in `.specify/extensions.yml` at each
   phase boundary. Do not bypass branch validation or other non-optional hooks.

No active plan is a valid state in a newly initialized repository. In that
case, begin the lifecycle below rather than inventing plan details.

### Run the lifecycle end to end

Use the installed Codex skills, in this order, and follow each `SKILL.md`
exactly:

1. **Constitution** — Run `speckit-constitution` when the constitution still
   contains placeholders, when the user supplies new governing principles, or
   when a required principle must change. Derive only conventional quality,
   security, testing, UX, and maintainability defaults; ask before adopting a
   consequential product or governance policy that cannot be inferred.
2. **Specify** — Run `speckit-specify` with the user's complete outcome and
   constraints. Keep the spec focused on what and why, make every requirement
   and success criterion testable, and complete its generated requirements
   checklist before continuing.
3. **Clarify** — Run `speckit-clarify` before planning. Resolve questions from
   repository evidence, the constitution, and reasonable documented
   assumptions first. Ask the user only about a high-impact ambiguity whose
   answer materially changes scope, architecture, data handling, security,
   compliance, irreversible behavior, or acceptance criteria. Record every
   answer or assumption in the spec and continue automatically.
4. **Requirements checklist** — Run `speckit-checklist` for the relevant
   quality dimensions. This checks the quality of the written requirements,
   not the implementation. Update the spec until every applicable checklist
   item can be truthfully checked. Do not enter implementation with incomplete
   checklists.
5. **Plan** — Run `speckit-plan`. Use Context7 for current, version-appropriate
   library and API documentation. Resolve all research items and constitution
   gates; produce the plan and any required `research.md`, `data-model.md`,
   `contracts/`, and `quickstart.md` artifacts.
6. **Tasks** — Run `speckit-tasks`. Tests are explicitly required by this
   repository instruction, so include risk-appropriate unit, integration,
   contract, and end-to-end test tasks. Keep tasks dependency ordered,
   organized by user story, independently testable, and in the skill's strict
   checklist format.
7. **Analyze** — Run `speckit-analyze` after task generation and before
   implementation. Analysis remains strictly read-only. This file provides
   standing user authorization to remediate its findings through the relevant
   earlier Spec Kit phase; it does not authorize editing files from inside the
   analysis step. Resolve all CRITICAL and HIGH findings, regenerate dependent
   artifacts as necessary, and rerun analysis until no such findings remain.
8. **Implement** — Run `speckit-implement` and complete every task. Follow the
   active plan and the dependency order, use test-first sequencing where the
   tasks require it, mark a task complete only after its work and verification
   succeed, and keep the implementation aligned with the spec and contracts.
9. **Verify and regress** — Run all commands required by the plan and the
   repository: formatting, linting, static analysis/type checking, unit tests,
   integration/contract tests, build, and end-to-end tests. For user-facing web
   behavior, use Playwright MCP to exercise every affected acceptance flow and
   important regression path in a running application. MCP-driven checks
   complement, rather than replace, repeatable repository-owned automated
   tests. Record failures, fix in-scope causes, and rerun affected checks.
10. **Close the loop** — Reconcile `tasks.md`, checklists, and implementation
    evidence. Confirm every requirement and success criterion has passing
    evidence. Review the final diff for unintended changes and report the
    delivered behavior, artifacts, tests run, and any genuine residual risks.

`speckit-taskstoissues` is not part of the default local lifecycle because it
creates external GitHub state. Run it only when the user requests issue
creation or issue synchronization. Likewise, do not deploy, publish, create
paid resources, rotate credentials, or perform destructive data operations
without the specific authorization those actions require.

### Autonomy and stopping rules

- Treat a request to build or change the product as authorization for the
  lifecycle above, including edits, local commands, tests, and remediation.
- Satisfy Spec Kit review gates by reviewing and iterating on the artifacts
  yourself. Do not pause merely to ask whether to proceed to the next phase.
- Do not ask the user to run `specify`, `clarify`, `plan`, `tasks`, `analyze`,
  `implement`, tests, or their hooks. Run them yourself through the installed
  skills and repository scripts.
- Make conservative, documented assumptions for non-material gaps. Pause only
  for a genuinely blocking product decision, missing secret or authorization,
  unsafe/irreversible action, or external dependency that cannot be resolved
  within the repository.
- Never skip a failed gate or test. Fix the cause when it is in scope; otherwise
  report the exact blocker and preserve truthful incomplete status.

### Research and browser tooling

- Use Context7 proactively for library/API documentation, code generation,
  setup, and configuration. Match documentation to versions in manifests and
  lockfiles. If Context7 is unavailable or lacks the source, use the primary
  vendor documentation and state the fallback.
- Use Playwright MCP for end-to-end and regression validation of web UI flows,
  including browser-visible errors and relevant console/network failures. Use
  stable user-facing roles, labels, and observable outcomes instead of brittle
  implementation details.
- MCP servers configured during a running Codex session may require a new
  session before their tools appear. Verify availability before relying on a
  server and use the closest local test fallback if a server is temporarily
  unavailable.
<!-- SPECKIT END -->
