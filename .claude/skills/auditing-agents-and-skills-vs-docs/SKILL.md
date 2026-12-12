---
name: auditing-agents-and-skills-vs-docs
description: Audits every `.claude/agents/*.md` and `.claude/skills/*/SKILL.md` (plus the `.claude/` index, if there is one) against the current state of `docs/` — a path/`§N` section that no longer exists, a reference to another agent/skill that does not exist, inconsistency between files that describe the same flow (e.g. the order of steps in an orchestration), and an agent/skill missing from the general index. Use it after any reorganization of `docs/` (merging/renaming a section, migrating a convention, a new ADR) to find what was left behind, or periodically as a health check of the `.claude/` catalog.
argument-hint: [scope: agents|skills|all — default: all] [--fix — applies the fixes found] [--pr — creates a branch and opens a PR with the fixes, implies --fix]
allowed-tools: [Read, Grep, Glob, Edit, Write, Bash, Agent, AskUserQuestion]
---

Command: compare what `.claude/agents/*.md` and `.claude/skills/*/SKILL.md` state about `docs/` (path, `§N` section, convention, orchestration sequence) against what `docs/` actually contains today, and return the findings categorized — without inventing anything not verified by a real `Read`/`Grep`/`Glob`.

## Step 1 — Find out what changed recently (the "new documentation")

Before looking for anything stale, know what to compare against:

- `git log --oneline -15 -- docs/ .claude/` to see the most recent commits/PRs that touched documentation or agents/skills.
- `docs/decisions/README.md` (the ADR table) — read the 2-3 most recent ADRs in full. A migration/merge/rename recorded there is the kind of change that most often leaves stale references behind (e.g. a folder merged into another, a renamed file, a replaced convention).
- If an ADR explicitly says "every reference to X was rewritten" or "a sweep was done", treat that as a hypothesis to confirm, not as a fact — a migration may declare the sweep complete and still leave residue.

The output of this step is a short list of "known stale patterns" for this round. **Do not reuse this list from a previous round** — redo this step, because the next ADR will introduce a different stale pattern.

## Step 2 — Establish the current scope

`ls .claude/agents/` and `ls .claude/skills/` (plus `.claude/skills/_shared/` for the shared reference documents) — always fresh, never from memory of a previous session. If the `argument-hint` restricted the scope to `agents` or `skills`, use only that subset; otherwise, both, plus any index of `.claude/` that the project maintains.

## Step 3 — Split the work

If the total scope exceeds ~8-10 files, parallelize with `Agent` (`subagent_type: "fork"`), one fork per logical group — never one fork per individual file (too much overhead) nor a single fork for everything (does not use parallelism). Group by shared flow, not alphabetically (e.g. "the agents that share the same per-area architecture reference", "the participants of a specific orchestration", "the remaining skills + the index").

Each fork prompt must be self-contained (the fork does not have your context): the exact list of files in the group, the stale patterns from Step 1, and the instruction never to speculate — every finding must come from a real `Read`/`Grep`/`Glob` performed inside the fork itself.

**Never let a fork spawn its own sub-fork.** If a group's scope looks too large for a single fork, split it into more groups in Step 3 instead of letting a fork decide to parallelize on its own.

After launching the forks, **do not poll** — the completion notification arrives automatically when each one finishes. Do not use `ScheduleWakeup` or `sleep`/repeated checks just to wait for a fork you launched yourself.

## Step 4 — What to check in each file

For each agent/skill in the group, read the whole file and check:

1. **Every `docs/...` path cited exists** (`Glob`/`Read`) — including any of the stale patterns from Step 1.
2. **Every `§N` anchor cited exists in the target file** — `Grep` for the heading `## N. <same text or topic>` in the destination; a recent renumbering is the most common cause of a wrong anchor (it does not have to be a whole stale path — only the number may have changed).
3. **Every agent/skill mentioned by name exists** — check against the `ls` of Step 2, do not assume.
4. **The `tools:`/`allowed-tools:` list in the frontmatter matches what the body instructs** — an agent that instructs "use the skill X" must have `Skill` in its tool list; an agent that never mentions `Bash` should not have a `Bash` scope larger than necessary (the inverse — more tools than needed — is less serious than too few tools, but still worth reporting as an improvement).
5. **The frontmatter description does not contradict the body** — stated scope vs. real scope, especially after a merge/split of an agent.

## Step 5 — Cross-file checks

Taken individually, a file may pass everything in Step 4 and still disagree with another file about the same fact. Whenever two or more files describe the same thing (an orchestration sequence, a naming convention, a status enum), identify which is the **declared single source of truth** (usually a document in `_shared/` or `docs/standards/` that describes itself as such) and treat any other file that diverges from it as a finding — not the two versions as equally valid. When there is no declared single source, but two concrete files disagree, record the divergence even without knowing which side is right — flagging the inconsistency is already the value of the audit; deciding which side is correct may be the user's call.

## Step 6 — Check the `.claude/` index (if there is one)

Besides everything in Steps 4/5, if the project keeps an index/README inside `.claude/`:

- Every agent in `.claude/agents/*.md` appears in the catalog, and vice versa.
- Every skill in `.claude/skills/*/SKILL.md` (except `_shared/`) appears in the catalog, and vice versa.
- The diagram/prose of the end-to-end flow still reflects the real orchestration described by the agents involved (see Step 5) — a new agent participating in an existing orchestration is the kind of change most often left out of the diagram.

## Step 7 — Consolidate and report

A single list, each finding with: file + line (when applicable), the specific problem, and the evidence (what was read/generated that confirms it). Three categories, always in this order:

1. **Broken or stale link/reference** — a path/anchor/name that no longer exists.
2. **Content inconsistency** — two files disagreeing, or a file contradicting itself (frontmatter vs. body).
3. **Suggested improvement** — breaks nothing, but reduces clarity or duplicates information that already lives somewhere else.

Never report a finding that was not confirmed by an actual read — "it seems that" is not a finding, it is a hypothesis to verify before reporting.

## Step 8 — Fix (`--fix`) and open a PR (`--pr`)

Only if explicitly requested (`--fix`/`--pr`, or the user confirming after seeing the Step 7 report):

1. Apply each fix with `Edit`, one at a time, against the exact text as read — never against the reported finding from memory (the file may have changed between Step 7 and now, especially if another fork touched it).
2. Re-verify with a final `Grep` for the same stale patterns from Step 1 across all of `docs/` and `.claude/` — confirm no occurrence is left before reporting as complete.
3. If `--pr`: never commit or push directly to the main branch. Create a new branch (`chore/...`, a name describing the audit), `git add` only the files of this fix (never `-A`/`.` — check `git status` first so no unrelated change gets included), commit describing what was fixed and why, `git push -u origin <branch>`, and `gh pr create` with the categorized Step 7 summary in the PR body.

## Inviolable rules

- Every Step 7 finding must have been confirmed by a real `Read`/`Grep`/`Glob` — by you or by a fork you launched, never extrapolated.
- Never edit a file outside the scope of this audit (`.claude/agents/`, `.claude/skills/`, and the `docs/` they reference) even if a finding seems to suggest a larger change — flag it as a gap for the user to decide; do not expand the scope on your own.
- `docs/features/**` follows its own convention (see `_shared/docs-features-conventions.md`) and is not the main target of this audit — if an agent/skill of the user-story flow cites something stale about `docs/features/`, it is a valid finding (e.g. a file removed by the convention), but do not go through the content of an individual feature itself, only the convention the agents/skills declare they follow.
- Never force-push or skip review on the Step 8 PR — it is a normal PR like any other in this project.
