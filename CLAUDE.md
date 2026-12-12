# CLAUDE.md — Ingest Service

Ingest Service: the data ingestion service of this project. This file covers **orchestration**: how to read a request, where to look for context in the documentation, and which agent or skill does what, in what order. It does not describe the architecture; that lives in `docs/`.

## Core rule: delegate, never execute by hand

For any task that changes something in this repository (documentation, the `.claude/` configuration, this file, or code once a stack exists), the versioned `.claude/` setup is the source of truth. Changes follow the same flow: branch → commit → pull request, following [`pr-conventions.md`](.claude/skills/_shared/pr-conventions.md). Nothing is committed or pushed directly to `master`.

| Agent | Covers |
|---|---|
| [`docs-architect`](.claude/agents/docs-architect.md) | Architecture documentation: `docs/01-overview.md`, `docs/architecture/**`, `docs/decisions/**`, `docs/standards/**`, `docs/research/**` |

The `description` of each agent and skill already triggers it from a natural-language request. This file documents only the **order in which they are chained**, which no `description` covers alone.

**Do not trust the continuation between agents blindly.** After an agent returns, check its report: confirm that the documentation was consulted and that any divergence between the documentation and the code was reported. If something is missing, run the next step manually before considering the task done.

## First step of every request: locate yourself in the documentation

Before investigating code, opening a branch or delegating, find out what the documentation already says. Start from [`docs/README.md`](docs/README.md).

### Routing map (cheapest to deepest; stop when the request is answered)

| Question / request | Where to read |
|---|---|
| I don't know which area or module | [`docs/README.md`](docs/README.md), then [`docs/01-overview.md`](docs/01-overview.md) §2 |
| Visible behavior, business rule, who can do what | [`docs/features/README.md`](docs/features/README.md) → `<journey>/overview.md` → `<feature>/{README,rules,permissions}.md` |
| How two journeys relate | `docs/features/system-map.md` and `<journey>/diagrams/interactions.md` (created by `docs-features-diagramming` once journeys exist) |
| How an area is built internally | `docs/architecture/c4/<area>/architecture.md` (use the `§N` anchors) |
| System context and containers | [`docs/architecture/`](docs/architecture/) (C1 and C2 when they exist) |
| Why something is the way it is (and whether it can change) | [`docs/decisions/README.md`](docs/decisions/README.md) → ADR `NNNN` |
| How to write code inside the architecture | `docs/architecture/c4/<area>/practice/README.md` → numbered file |
| Naming, diagram and documentation conventions | [`docs/standards/`](docs/standards/) |
| Market or technical research | [`docs/research/`](docs/research/) |
| Confirm what the documentation claims | the code (once it exists) |

The documentation describes the state in which it was written. When it disagrees with the code, the code wins and the divergence goes into the report. An accepted ADR is never reversed silently: ask the user first.

## Flows

Each flow is a chain of existing agents and skills. Never reimplement the orchestration by hand. Trigger each piece by name, in the order given.

### Flow A: architecture documentation
`docs-architect` writes or updates documents in `docs/architecture/`, `docs/decisions/` and `docs/standards/`. It follows its own conventions and reports what it changed.

### Flow B: new user story (capability that does not exist yet)
1. `docs-features-scaffold-journey`: creates the journey in `docs/features/` if it does not exist yet.
2. `general-writing-user-story`: writes the feature files (README, user story, rules, permissions, flow text).
3. `docs-features-diagramming`: adds the Mermaid diagrams.

Follow [`docs-features-conventions.md`](.claude/skills/_shared/docs-features-conventions.md). Changes to `docs/features/` are never edited by hand outside these skills.

### Flow C: code change
There is no implementation agent yet, because the project has no stack. Until one exists, make the change on a branch created from `origin/master`, check it as described in `pr-conventions.md`, commit only the changed files and open a pull request against `master`.

### Flow D: audit of the `.claude/` catalog
After reorganizing `docs/`, or periodically: skill `auditing-agents-and-skills-vs-docs` (read-only unless `--fix` or `--pr` is requested).

## Integrations

None. There is no task tracker or chat integration in this repository. The Git hook is described below.

## Git hook

`.claude/hooks/block-git-add-all.js`, registered in `.claude/settings.json`, blocks `git add -A`, `git add --all` and `git add .`. Always add files explicitly. The hook requires `node` on the PATH.

## Open items

- Define the stack, and with it the build, lint and test commands used in `pr-conventions.md`.
- Decide whether a code-implementation agent is needed once the stack exists.
- Define continuous integration (no workflow exists yet).
