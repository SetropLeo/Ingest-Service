# CLAUDE.md — Ingest Service

Ingest Service: the data ingestion service of this project. This file covers **orchestration**: how to read a request, where to look for context in the documentation, and which agent or skill does what, in what order. It does not describe the architecture; that lives in `docs/`.

## Core rule: delegate, never execute by hand

For any task that changes something in this repository (documentation, the `.claude/` configuration, this file, or code), the versioned `.claude/` setup is the source of truth. Changes follow the same flow: branch → commit → pull request, following [`pr-conventions.md`](.claude/skills/_shared/pr-conventions.md). Nothing is committed or pushed directly to `master`.

| Agent | Covers |
|---|---|
| [`backend-developer`](.claude/agents/backend-developer.md) | Implements a bug fix, feature or improvement whose category and description are defined, validates it, commits and opens the pull request against `master` |
| [`docs-architect`](.claude/agents/docs-architect.md) | Architecture documentation: `docs/01-overview.md`, `docs/architecture/**`, `docs/decisions/**`, `docs/standards/**`, `docs/roadmap/**`, `docs/research/**` |

The `description` of each agent and skill already triggers it from a natural-language request. This file documents only the **order in which they are chained**, which no `description` covers alone.

**Do not trust the continuation between agents blindly.** After an agent returns, check its report: confirm that the documentation was consulted and that any divergence between the documentation and the code was reported. If something is missing, run the next step manually before considering the task done.

## First step of every request: locate yourself in the documentation

Before investigating code, opening a branch or delegating, find out what the documentation already says. Start from [`docs/README.md`](docs/README.md).

### Routing map (cheapest to deepest; stop when the request is answered)

| Question / request | Where to read |
|---|---|
| I don't know which area or module | [`docs/README.md`](docs/README.md), then [`docs/01-overview.md`](docs/01-overview.md) §2 |
| Visible behavior, business rule, who can do what | [`docs/features/README.md`](docs/features/README.md) (journey catalog; no journey yet) → `<journey>/overview.md` → `<feature>/{README,rules,permissions}.md` |
| How two journeys relate | `docs/features/system-map.md` and `<journey>/diagrams/interactions.md` (created by `docs-features-diagramming` once journeys exist) |
| How an area is built internally | `docs/architecture/c4/<area>/architecture.md` (use the `§N` anchors) |
| System context and containers | [`docs/architecture/`](docs/architecture/) (C1 and C2 when they exist) |
| Why something is the way it is (and whether it can change) | [`docs/decisions/README.md`](docs/decisions/README.md) → ADR `NNNN` |
| How to write code inside the architecture | `docs/architecture/c4/<area>/practice/README.md` → numbered file (today: [backend practice guide](docs/architecture/c4/backend/practice/README.md)) |
| Naming, diagram and documentation conventions | [`docs/standards/`](docs/standards/) |
| Product ideas not yet formalized, and their priority | [`docs/roadmap/README.md`](docs/roadmap/README.md) |
| Market or technology research done before an idea | [`docs/research/README.md`](docs/research/README.md) |
| Confirm what the documentation claims | the code |

The documentation describes the state in which it was written. When it disagrees with the code, the code wins and the divergence goes into the report. An accepted ADR is never reversed silently: ask the user first.

## Flows

Each flow is a chain of existing agents and skills. Never reimplement the orchestration by hand. Trigger each piece by name, in the order given.

### Flow A: architecture documentation
1. `docs-architect` writes or updates documents in `docs/architecture/`, `docs/decisions/` and `docs/standards/`. It follows its own conventions and reports what it changed.
2. `backend-developer` with category `docs`: creates the branch from `origin/master` over the files already written, commits them and opens the pull request against `master`. It does not rewrite the content of the documents.

### Flow B: new user story (capability that does not exist yet)
1. `docs-features-scaffold-journey`: creates the journey in `docs/features/` if it does not exist yet, and the folder with its catalog when it is missing.
2. `general-writing-user-story`: writes the feature files (README, user story, rules, permissions, analytics, flow text).
3. `docs-features-diagramming`: adds the Mermaid diagrams.

Follow [`docs-features-conventions.md`](.claude/skills/_shared/docs-features-conventions.md). Changes to `docs/features/` are never edited by hand outside these skills.

### Flow C: code change, from a natural-language request
1. `general-triaging-new-requests`: classifies the request (category and context in the documentation) and asks the user whether to implement it now or follow the manual process.
2. If the user chooses to implement now: `general-interviewing-feature-spec` (only for a complex request) turns the request into a spec, and then `backend-developer` receives the category and the description.
3. `backend-developer`: reads the documentation with `docs-locating-context`, investigates the code, creates the branch from `origin/master`, implements, validates, commits and opens the pull request against `master`. It asks the user before triggering `docs-architect` when the change touches something documented.

The category (`bug`, `feature`, `improvement`, `docs` or `chore`) and the description of the change are required input for `backend-developer`.

### Flow D: audit of the `.claude/` catalog
After reorganizing `docs/`, or periodically: skill `auditing-agents-and-skills-vs-docs` (read-only unless `--fix` or `--pr` is requested).

### Flow E: roadmap triage (ideas in `docs/roadmap/`)
1. `docs-architect`, with the skill `doc-roadmap-triage`: orders the pending ideas, writes or expands the matching documentation, updates `docs/roadmap/priorities.md` and returns the issue content.
2. Someone opens the issue by hand (there is no task tracker integration). A new end-to-end capability follows Flow B instead.
3. The documentation written in step 1 goes to a pull request as in step 2 of Flow A.

## Integrations

None. There is no task tracker or chat integration in this repository. The Git hook is described below.

## Git hook

`.claude/hooks/block-git-add-all.js`, registered in `.claude/settings.json`, blocks `git add -A`, `git add --all` and `git add .`. Always add files explicitly. The hook requires `node` on the PATH.

## Open items

- Define continuous integration (no workflow exists yet).
