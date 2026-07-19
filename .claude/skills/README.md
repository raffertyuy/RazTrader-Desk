# Claude Code skill stubs (do not delete)

These `SKILL.md` files are **thin stubs**, not duplicates. The canonical skill
content lives once in [`.agents/skills/`](../../.agents/skills/), which is the
tool-agnostic location read natively by Codex and referenced by Copilot through
[`AGENTS.md`](../../AGENTS.md).

Claude Code only discovers skills under `.claude/skills/<name>/SKILL.md`, so each
stub here:

- duplicates just the `name` and `description` frontmatter (Claude Code reads the
  stub's metadata for discovery), and
- imports the real instructions with a single `@../../../.agents/skills/<name>/SKILL.md`
  reference, which Claude resolves at invocation time.

This keeps one source of truth in `.agents/skills/` while making the same skills
work across Claude Code, Codex, and Copilot. When a skill is added or renamed in
`.agents/skills/`, add or rename the matching stub here (filename must be exactly
`SKILL.md`).
