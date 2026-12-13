# Ingest Service Documentation — Index

> Single entry point for all project documentation. If you don't know where to start, begin with [01-overview.md](01-overview.md).

## What's here

```text
docs/
├── README.md                 ← this index: "where to go for each question"
├── 01-overview.md            ← purpose, area, decisions that apply to the whole service
├── standards/                ← conventions readable by anyone on the team
├── decisions/                ← ADRs (Architecture Decision Records)
├── architecture/             ← structured architecture; c4/backend/ holds the backend document
├── features/                 ← user stories/journeys (structure + templates, no journey yet)
└── research/                 ← market/technical research (no entry yet)
```

## 1. How to Navigate

Documentation goes from **product vision** → **structured architecture** → **journey** → **feature**, with a side track of **decisions** and **conventions**. Each layer answers a different question:

| Question | Where to go |
|---|---|
| "What is the Ingest Service, why does it exist, what are its areas/modules?" | [01-overview.md](01-overview.md) |
| "How is the system organized as a whole — containers, use cases, data, permissions?" | [architecture/](architecture/) |
| "What are the user story, rules, permissions and test scenarios of a specific feature?" | [features/](features/) |
| "Why did we decide X instead of Y, and what does that imply?" | [decisions/](decisions/) |
| "What is the naming/diagram/documentation convention of the project?" | [standards/](standards/) |
| "How is an area/module organized internally (stack, modules, deploy)?" | `architecture/c4/<area>/architecture.md` |
| "How do I write code within this architecture, day to day?" | `architecture/c4/<area>/practice/` — sibling folder of the `architecture.md` of the same area |
| "What market/technical research has been done on a topic?" | [research/](research/) |

## 2. The Layers

### 2.1 Overview and Deep Architecture per Area

[01-overview.md](01-overview.md) + `architecture/c4/<area>/architecture.md` are the **source of technical depth per area** — stack, modules, persistence, testing, deploy.

| Document | Covers |
|---|---|
| [01-overview.md](01-overview.md) | Purpose, areas/modules, roles/permissions, timeline, relationship between areas |
| [architecture/c4/backend/architecture.md](architecture/c4/backend/architecture.md) | Deep architecture of the backend, the only area. Further areas get their own `architecture/c4/<area>/architecture.md` |

### 2.2 Architecture (`architecture/`) — Structured Cross-Area View

C4, use cases, data, security — structured level, complementary (not a substitute) to the deep per-area architecture in §2.1. See [architecture/README.md](architecture/README.md).

### 2.3 Journeys and Features (`features/`)

The actual content of each journey/feature (user story, rules, permissions, scenarios, diagrams) lives in [features/](features/README.md). See [standards/feature-template.md](standards/feature-template.md) for the full structure of a feature.

### 2.4 Decisions (`decisions/`) — ADRs

Formal record of architectural/convention decisions, in Context/Decision/Consequences format: [decisions/README.md](decisions/README.md) lists the accepted ones.

### 2.5 Conventions (`standards/`) — Readable Reference for Anyone on the Team

Convention documentation (not agent instructions — those live in `.claude/skills/`). See [standards/documentation.md](standards/documentation.md) as the starting point.

### 2.6 Research (`research/`) — Raw Material

Market, benchmark and technical studies done without any commitment to becoming work. See [research/README.md](research/README.md).

### 2.7 Practice Guides per Area (`architecture/c4/<area>/practice/`)

"How to write code", not "what we decided and why" (that is the `architecture.md` in §2.1, the sibling of each `practice/`). Each has its own `README.md` route map. None exists yet: the backend has two modules, one of them small, too little to set patterns.

## 3. General Conventions

Content in English, English kebab-case for folder and file names, every diagram in Mermaid — detailed in [standards/documentation.md](standards/documentation.md) and [standards/naming-conventions.md](standards/naming-conventions.md).

## 4. Open Items

- **Additional folders possible, not created** because their real content is 100% specific to each product: `product/` (personas, glossary, confirmed business rules, current prioritization per journey — business view without architecture detail), `domains/` (grouping by business domain, between journey and code module), `legal/` (publishable legal documents), `visual-identity/` (brand assets). Create them only when the project actually needs them — it is not mandatory to replicate the whole taxonomy at once.
