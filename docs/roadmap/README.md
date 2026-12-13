# Roadmap — Free Ideas

> Free area for product ideas that are not formalized yet: no mandatory numbered section, no fixed template, no priority order until someone analyzes them. This is the step before a feature is specified.

## 1. What this folder is for

Anyone on the team can drop in a raw idea: a proposal, a sketch, a "what if we...". It does not need to follow the structure of `docs/features/`, to be prioritized or to have any product decision made. The goal is to capture the idea before it is lost, not to deliver it ready.

## 2. How to add an idea

- One `.md` file per idea, placed directly in this folder, or in its own subfolder if it needs images or attachments. File name in English, kebab-case (see [naming-conventions.md](../standards/naming-conventions.md)).
- Free format: a paragraph or a detailed survey. No mandatory `## N.` section and no mandatory "Open Items"; those apply when the idea becomes an architecture document.
- Then add a row to `priorities.md` (columns `Idea | Order | Status | Summary | Issue`) with `Status = Idea` and `Order = —`. Triage fills in the rest. The file is created with the first idea.

## 3. Flow Until It Becomes Real Work

1. **Raw idea.** A file here and a row in `priorities.md` as `Idea`.
2. **Triage.** The skill [`doc-roadmap-triage`](../../.claude/skills/doc-roadmap-triage/SKILL.md) reads the pending ideas, orders them, writes or expands the matching documentation and prepares the issue content of each. It updates `priorities.md` with `Order` and `Status = Documented`.
3. **Issue opened** from that content, by whoever manages the work: the repository has no task tracker integration that does it. `priorities.md` gets `Status = Issue open` and the link. An idea that is a new end-to-end capability follows the flow of [`docs/features/`](../features/README.md) instead.
4. **Implementation starts only after step 3.** Nothing is implemented from an idea of this folder before it has its own documentation and an open issue (or the pull request of the feature documentation).

## 4. Open Items

- Which is the first idea? `priorities.md` is created with it.
