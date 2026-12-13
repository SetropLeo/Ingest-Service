---
name: docs-locating-context
description: Finds the documentation in docs/ that is relevant to a request (bug, feature, improvement, question) and returns a briefing with the files to read, in order, and the rules and decisions that constrain the change. Follows the routing of the docs/README.md index and goes deeper by layer only when the request requires it. Read-only. Use it before investigating code, before writing the description of a change, or before delegating a change to an agent.
argument-hint: <request or question in natural language>
allowed-tools: [Read, Glob, Grep]
---

Single role: given a request, find what the documentation already says about it. It does not edit anything, invoke agents or create tasks. The documentation describes the state at the time it was written: treat it as context to check against the code, not as absolute truth. Where the text marks an "Open Items" entry, pass it on in the briefing instead of rounding it off.

## Routing (cheapest to deepest)

Stop as soon as the request is answered. Read the next layer only if information is missing.

| Step | Read | When |
|---|---|---|
| 1 | `docs/README.md` (index) and `docs/01-overview.md` | Always, unless you already know the affected area or module. Section 2 of the overview maps area → code. |
| 2 | `docs/features/README.md` (journey catalog) → `<journey>/overview.md` → `<feature>/README.md`, `rules.md`, `permissions.md` | Request about visible behavior, a business rule, or who can do what. Rule IDs are `<PREFIX>-Rxx`. |
| 3 | `docs/architecture/c4/<area>/architecture.md` (use the `§N` anchors) | Request about how a module is built internally. |
| 4 | `docs/decisions/README.md` → the relevant ADR | Before changing something that looks deliberately odd. An accepted ADR is never reversed silently. |
| 5 | `docs/architecture/c4/<area>/practice/README.md` → numbered file | How to write the code inside the architecture (patterns, tests, errors). |
| 6 | `docs/architecture/c4/c1-system-context.md`, `c2-containers.md`, `docs/features/system-map.md` (each only if it exists) | Request that crosses services or journeys. |
| 7 | `docs/standards/` | Naming, diagram and documentation conventions. |
| 8 | `docs/roadmap/README.md`, `docs/research/README.md` | Only if the request is about a product idea, its priority or new research. |
| 9 | Code in `src/` and the infrastructure files at the root (`Dockerfile`, `docker-compose.yml`) | Last layer: confirm what the documentation claims. |

Shortcut: `Grep` the key term (event name, route, stored key, rule ID) across `docs/` before opening whole files.

## Output briefing

Return a short briefing:
1. **Affected area(s)** and related journey/feature(s), with their paths.
2. **Files read**, in order, with one line on what each gave.
3. **Rules and decisions that constrain the change** (IDs `…-Rxx`, ADR `NNNN`), quoted, not paraphrased from memory.
4. **Documents likely to become outdated** if the request is implemented (so the implementing agent can ask the user whether to trigger `docs-architect`).
5. **Gaps**: what the documentation does not answer, "Open Items" that touch the request, and any conflict between documentation and code that you noticed.
6. If you found nothing relevant, say so explicitly.
