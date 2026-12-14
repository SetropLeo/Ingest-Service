# Decisions (ADRs)

| # | Decision | Status | Date |
|---|---|---|---|
| [0001](0001-modular-monolith-with-module-boundaries.md) | A modular monolith where modules never import each other | Superseded by [0011](0011-nestjs-feature-modules-with-layers.md) | 2026-12-13 |
| [0002](0002-mongodb-standalone.md) | Run MongoDB as a standalone instance, without a replica set | Accepted | 2026-12-12 |
| [0003](0003-acknowledge-after-durable-write.md) | Answer `202` only after a durable write | Accepted | 2026-12-12 |
| [0004](0004-refuse-input-instead-of-changing-it.md) | Refuse invalid input instead of changing it | Accepted | 2026-12-13 |
| [0005](0005-keep-clinical-data-out-of-logs.md) | Keep clinical data out of logs and error answers | Accepted | 2026-12-13 |
| [0006](0006-identify-an-event-by-its-content.md) | Identify an event by its content | Accepted | 2026-12-13 |
| [0007](0007-queue-in-mongodb-worker-in-the-app.md) | Keep the queue in MongoDB, with the worker inside the application | Accepted | 2026-12-13 |
| [0008](0008-one-event-per-patient-in-ts-order.md) | Process one event at a time per patient, in `ts` order | Accepted | 2026-12-13 |
| [0009](0009-call-at-least-once-record-once.md) | Call the external system at least once and record the outcome once | Accepted | 2026-12-13 |
| [0010](0010-retry-then-hold-the-patient.md) | Retry with growing waits, then hold the patient of a failed event | Accepted | 2026-12-13 |
| [0011](0011-nestjs-feature-modules-with-layers.md) | NestJS feature modules with controller, service and repository layers | Accepted, supersedes [0001](0001-modular-monolith-with-module-boundaries.md) | 2026-12-14 |

These records were consolidated once, on 2026-12-14, before delivery: each states the final decision. Earlier drafts are in the Git history.

## Rules

- **An accepted ADR is not edited.** A change is recorded in a new ADR that links to the old one, and the Status column of this index shows the relation.
- Numbers are sequential and never reused.
- Open an ADR when a decision reverses an earlier one, or matters for how the service behaves or is defended. Minor tool choices stay in the [architecture document](../architecture/c4/backend/architecture.md#2-technology-stack).
- Start from [_adr-template.md](_adr-template.md). Open questions go in [backend architecture §9](../architecture/c4/backend/architecture.md#9-open-items), not in the ADR.
- Code comments do not cite ADRs.
