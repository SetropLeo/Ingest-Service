---
name: doc-practice-guide
description: Process for creating or updating a code best-practice guide per area in `docs/architecture/c4/<area>/practice/` — distinct from the architecture documentation (`docs/architecture/c4/<area>/architecture.md`, which uses the skill doc-area-architecture and lives in the sibling folder). Covers the two research modes (mining an external documentation site, and reviewing a real reference codebase), the discipline of honest triage, and keeping the route-map of the guide's README in sync. Use whenever you are going to write or substantially review any file in `docs/architecture/c4/<area>/practice/`, or when extending this pattern to a new area.
---

# Writing or updating a practice guide

## What this is, and what it is not

A practice guide (`docs/architecture/c4/<area>/practice/`) answers "how do I write this code today" — naming convention, folder structure detail, error-handling pattern, concrete library usage. It is **not** where architecture decisions live — those belong to the sibling `architecture.md` in the parent folder (`docs/architecture/c4/<area>/architecture.md`), owned by the skill `doc-area-architecture`. Every practice guide README states explicitly: if the guide ever contradicts the `architecture.md`, the `architecture.md` wins and the guide is corrected, never the other way around. Keep this invariant true.

## 1. Load the context first

Read the corresponding `docs/architecture/c4/<area>/architecture.md` in full (in the parent folder of the guide you are going to edit) — the guide exists to detail what that document has already decided, not to re-decide it. Read the guide, `practice/README.md`, to pick up its tone and structure before adding anything. If a sibling guide already exists for another area (e.g. you are starting the guide of a new area and the guide of another area already exists), read that one as well — content that is reusable and framework-agnostic (principles, naming convention, a pattern that is not specific to a stack) should be **reused and adapted**, not re-researched from scratch. Say explicitly, in the new guide, what was reused vs. newly researched.

## 2. Two research modes — use the right one, and be honest about which

**Mode A — mining an external documentation source** (e.g. another company's or project's guide). For each piece of content considered:
- Judge its applicability explicitly: adopted as is, adapted (same principle, different tool/API), or explicitly rejected (does not transfer, or the project has already solved the same problem more rigorously). Never silently skip something without recording why — a future reader needs to know it was considered and discarded, not ignored.
- A source that appears to match the project's vocabulary may still describe something fundamentally different. Check what the source actually is before assuming that matching vocabulary means the content transfers.
- **The same page mined for one area may deserve a completely different verdict for another.** Content marked "not applicable" for one area may become fully applicable when the same source is mined later for a different area. Do not assume a previous guide's rejection holds forever — reassess applicability for the area that is actually in front of you now.

**Mode B — reviewing a real reference codebase** (a working implementation, ideally validated in production). For each pattern considered:
- Verify it is actually in active use, not dead/orphaned code — check whether the tool/config that should run it actually reaches the code (a `rootDir` that excludes the test folder, an outdated import path, a test file that matches no discovery pattern). An honest "there is no pattern to copy here, and here is the evidence" is worth more than inventing a polish that does not exist.
- Verify that a pattern is real production practice, not scaffold boilerplate left untouched.
- Flag real anti-patterns found with the same rigor as flagging a good pattern — a bug caught is worth exactly as much as recording a good pattern, perhaps more, because the temptation is to copy the code wholesale without noticing the flaw.
- Never expose secrets when reviewing. Skip `.env*`, key/credential folders, and anything else that looks like it stores real credentials — read code, not configuration values.

## 3. Structure

- One file per area, `practice/README.md`, holding only what the area document does not say, with the rule "the area document wins on conflict".
- It opens with where new code goes, then groups content by what a developer needs to do, not by where the content came from.
- Say where content mined from a source or a reference codebase came from.
- Cite `§N` sections of the area document precisely.

## 4. Writing style

The same bar as `doc-area-architecture`: recommendation + one line on the why + the real trade-off, always. A pattern adopted from research with no declared trade-off reads as marketing. When a finding **contradicts** a decision the project has already made (mode A) or reveals a bug/anti-pattern (mode B), say so clearly under a heading the reader cannot miss — a "do not copy" / "explicit divergence" convention, not a caveat buried in the middle of the text.

## 5. Before finishing

1. `grep -rn 'practice/README\.md#'` across `docs/`, `.claude/` and `README.md`: a renamed heading breaks those links.
2. If what you found should change the area document, do not fix it silently here: hand it to the `doc-area-architecture` process.
