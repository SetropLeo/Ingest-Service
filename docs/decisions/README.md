# Decisions (ADRs) — Index

> Architecture Decision Records — formal record of the project's architecture/convention decisions, in Context/Decision/Consequences format. See [../standards/documentation.md](../standards/documentation.md) for when to open a new ADR instead of just editing an area/architecture document. New ADRs start from [_adr-template.md](_adr-template.md).

## ADRs

| # | Title | Status | Date |
|---|---|---|---|
| [0001](0001-modular-monolith-infrastructure-and-modules.md) | Organize the code as a modular monolith with `infrastructure/` separate from `modules/` | Accepted | 2026-12-12 |
| [0002](0002-use-nodejs-24.md) | Use Node.js 24 | Accepted | 2026-12-12 |
| [0003](0003-mongodb-standalone-without-replica-set.md) | Run MongoDB as a standalone instance, without a replica set | Accepted | 2026-12-12 |
| [0004](0004-acknowledge-events-after-durable-write.md) | Acknowledge an event only after a durable write | Accepted | 2026-12-12 |

## When to Open an ADR

- A decision that changes the structure/convention of the documentation itself, not just the content of a specific area.
- An architectural decision that **reverses or replaces** a previous decision already documented — the ADR makes that change traceable, instead of a silent edit that erases the reason for the old decision.
- A decision that affects more than one area and has no single natural owner in one `architecture.md`.

Technical decisions specific to one area (e.g. "use X as the Backend's ORM") remain recorded with their full rationale inside that area's own architecture document (`../architecture/c4/<area>/architecture.md`) — they do not need their own ADR, unless the decision is reversed later and it is worth keeping the history of the change. Example: TypeScript 6, ESM, oxlint and Prettier are recorded in [backend architecture §2](../architecture/c4/backend/architecture.md#2-technology-stack), not as ADRs.

## Numbering

Sequential, never reused — an ADR is never renumbered, even if its status changes to "Superseded" by a later ADR (the old ADR stays, with a note linking to what replaced it).
