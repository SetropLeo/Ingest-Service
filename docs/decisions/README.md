# Decisions (ADRs) — Index

> Architecture Decision Records — formal record of the project's architecture/convention decisions, in Context/Decision/Consequences format. See [../standards/documentation.md](../standards/documentation.md) for when to open a new ADR instead of just editing an area/architecture document. New ADRs start from [_adr-template.md](_adr-template.md).

## ADRs

| # | Title | Status | Date |
|---|---|---|---|
| [0001](0001-modular-monolith-infrastructure-and-modules.md) | Organize the code as a modular monolith with `infrastructure/` separate from `modules/` | Accepted, completed by [0012](0012-one-module-per-business-subject.md), changed in part by [0017](0017-nest-module-only-where-there-is-a-provider.md) | 2026-12-12 |
| [0002](0002-use-nodejs-24.md) | Use Node.js 24 | Accepted | 2026-12-12 |
| [0003](0003-mongodb-standalone-without-replica-set.md) | Run MongoDB as a standalone instance, without a replica set | Accepted | 2026-12-12 |
| [0004](0004-acknowledge-events-after-durable-write.md) | Acknowledge an event only after a durable write | Accepted | 2026-12-12 |
| [0005](0005-separate-liveness-from-readiness.md) | Separate liveness from readiness in the health routes | Accepted | 2026-12-13 |
| [0006](0006-version-in-the-url-declared-by-each-controller.md) | Put the version in the URL, declared by each controller | Accepted | 2026-12-13 |
| [0007](0007-refuse-input-instead-of-changing-it.md) | Refuse invalid input instead of silently changing it | Accepted | 2026-12-13 |
| [0008](0008-keep-clinical-data-out-of-logs-and-errors.md) | Keep clinical data out of logs and error answers | Accepted, changed in part by [0019](0019-log-the-event-id-in-background-processing.md) | 2026-12-13 |
| [0009](0009-test-with-mocks.md) | Test with mocks, without a real database | Accepted, changed in part by [0011](0011-test-duplicates-against-a-real-mongodb.md) and [0020](0020-test-against-mongodb-what-depends-on-it.md) | 2026-12-13 |
| [0010](0010-identify-an-event-by-its-content.md) | Identify an event by its content | Accepted | 2026-12-13 |
| [0011](0011-test-duplicates-against-a-real-mongodb.md) | Test duplicates against a real MongoDB | Accepted, extended by [0014](0014-process-one-event-at-a-time-per-patient-in-ts-order.md), changed in part by [0020](0020-test-against-mongodb-what-depends-on-it.md) | 2026-12-13 |
| [0012](0012-one-module-per-business-subject.md) | One module per business subject, and modules never import each other | Accepted, completed by [0018](0018-keep-operations-inside-the-events-module.md) | 2026-12-13 |
| [0013](0013-queue-in-mongodb-worker-in-the-app.md) | Keep the queue in MongoDB, with the worker inside the application | Accepted, changed in part by [0014](0014-process-one-event-at-a-time-per-patient-in-ts-order.md) and [0015](0015-call-at-least-once-record-the-outcome-once.md) | 2026-12-13 |
| [0014](0014-process-one-event-at-a-time-per-patient-in-ts-order.md) | Process one event at a time per patient, in `ts` order | Accepted, changed in part by [0016](0016-retry-then-hold-the-patient-of-a-failed-event.md) | 2026-12-13 |
| [0015](0015-call-at-least-once-record-the-outcome-once.md) | Call the external system at least once and record the outcome once | Accepted, changed in part by [0016](0016-retry-then-hold-the-patient-of-a-failed-event.md) | 2026-12-13 |
| [0016](0016-retry-then-hold-the-patient-of-a-failed-event.md) | Retry with growing waits, then hold the patient of an event that failed for good | Accepted | 2026-12-13 |
| [0017](0017-nest-module-only-where-there-is-a-provider.md) | Give an infrastructure folder a Nest module only when it has a provider to share | Accepted | 2026-12-13 |
| [0018](0018-keep-operations-inside-the-events-module.md) | Keep the operations routes inside the `events` module, as a fourth folder | Accepted | 2026-12-13 |
| [0019](0019-log-the-event-id-in-background-processing.md) | Identify the event by its id in the logs of the background processing | Accepted | 2026-12-13 |
| [0020](0020-test-against-mongodb-what-depends-on-it.md) | Test against a real MongoDB whatever depends on MongoDB itself | Accepted | 2026-12-13 |

## When to Open an ADR

- A decision that changes the structure/convention of the documentation itself, not just the content of a specific area.
- An architectural decision that **reverses or replaces** a previous decision already documented — the ADR makes that change traceable, instead of a silent edit that erases the reason for the old decision.
- A decision that affects more than one area and has no single natural owner in one `architecture.md`.
- A decision that matters for how the service behaves or how it is defended, even when it belongs to a single area.

Minor tool and setting choices stay in the area document (`../architecture/c4/<area>/architecture.md`) with their rationale: they do not need an ADR. Example: TypeScript 6, ESM, oxlint and Prettier are recorded in [backend architecture §2](../architecture/c4/backend/architecture.md#2-technology-stack). Code comments do not cite ADRs: a comment explains only what the code cannot show, and functions are documented with TSDoc.

## Numbering

Sequential, never reused — an ADR is never renumbered.

## Accepted ADRs Are Not Edited

An accepted ADR is never edited: not its text, title, status, counts or open items. When something changes, a new ADR records the change and links to the old one. The old ADR stays as it was written, and this index shows the relation in the Status column (for example "Accepted, changed in part by 0011"). The index is not an ADR and is kept current. An ADR that is still unmerged can be finished before it is published; after that it is frozen too.
