# Architecture — Structured View

> Living document. Complements, does not replace, [../01-overview.md](../01-overview.md).

## 1. Purpose

`docs/architecture/` organizes the product's architecture by **structured level** (C4, use cases, sequences, data, integrations, security, deployment), instead of by area of work:

| Question | Where to answer it |
|---|---|
| "How is area X organized internally — modules, events, persistence, components, in depth?" | `c4/<area>/architecture.md` (one per real area of the project) |
| "Which systems talk to the product, and how, in an overall view?" | `c4/c1-system-context.md`, `c4/c2-containers.md` (create when the project reaches that level of maturity) |
| "Which use cases does the product cover, end to end?" | `use-cases/use-case-map.md` |
| "Who can do what, in any area of the product?" | `security/permissions-matrix.md` |
| "What is the conceptual data model of the whole product?" | `data/conceptual-model.md` |
| "How do I write day-to-day code within this architecture?" | `c4/<area>/practice/` (sibling of the `architecture.md` of the same area) |

## 2. The Levels

Inspired by the [C4 model](https://c4model.com/introduction) (Context → Container → Component → Code), adapted to the project's reality:

| Level | Folder | Content | Status |
|---|---|---|---|
| **Context (C1)** | `c4/c1-system-context.md` | The product as a single system, actors and external systems around it | Not created |
| **Containers (C2)** | `c4/c2-containers.md` | The internal areas/modules and how they communicate | Not created |
| **Deep architecture + Components (C3)** per area | `c4/<area>/architecture.md` | Full architecture per real area of the project | [backend](c4/backend/architecture.md) written; it is the only area |
| **Practice guide** per area | `c4/<area>/practice/` | "How to write code today" — naming, folder structure, testing pattern | Not created: the backend has one small module, too little to set patterns |
| **Use cases** | `use-cases/use-case-map.md` | Map of journeys/features at use-case level | Not created |
| **Sequences** | `sequences/README.md` | Sequence diagrams of critical flows, end to end | Not created |
| **Data** | `data/conceptual-model.md` | Conceptual model of the product's entities | Not created |
| **Integrations** | `integrations/README.md` | Catalog of external integrations | Not created |
| **Security** | `security/permissions-matrix.md` | RBAC permissions matrix | Not created |
| **Deployment** | `deployment/README.md` | Environments, real topology diagram and availability | Not created |

Not every project needs to fill every level from the start — grow this list as real complexity justifies it, and record what does not exist yet under "Open Items" instead of creating an empty placeholder.

## 3. Conventions

Same discipline as [../01-overview.md](../01-overview.md) — see [../standards/documentation.md](../standards/documentation.md) for the full version: numbered sections `## N.`, cross-references by `§N`, every diagram in Mermaid (never ASCII), honest trade-offs, every external claim verified, and a final "Open Items" section with a concrete question, never a vague "TBD".

## 4. Open Items

- **C4 "Code" level deliberately out of scope by default** — use it only when a complex part really requires it, not as a standard next level to fill for every area/component.
- **Cross-area levels not created** (C1, C2, use cases, sequences, data, integrations, security, deployment): with one area and two small routes, they would only repeat [01-overview.md](../01-overview.md). Create each when it has content of its own; C2 is the first candidate, when the service grows beyond one application and one database.
