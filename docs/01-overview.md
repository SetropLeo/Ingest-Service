# Overview — Ingest Service

> Living document. Entry point of the documentation — see [README.md](README.md) for the full navigation map.

## 1. Purpose

The Ingest Service is the entry point for patient events that external systems, such as health record systems and monitoring devices, send over HTTP: it accepts them, processes each one and stores the result in MongoDB so that the rest of a platform can rely on it. The data is clinical, so an event must not be silently lost or counted twice.

## 2. Areas/Modules

There is one area.

| Area | Responsibility | Document |
|---|---|---|
| Backend | The whole service: HTTP entry point, processing and storage | [architecture/c4/backend/architecture.md](architecture/c4/backend/architecture.md) |

Infrastructure decisions that apply to the whole service:

| Decision | Record |
|---|---|
| One NestJS application, a modular monolith: technology in `infrastructure/`, behaviour in `modules/`, and modules never import each other | [ADR 0001](decisions/0001-modular-monolith-infrastructure-and-modules.md), [ADR 0012](decisions/0012-one-module-per-business-subject.md), [ADR 0017](decisions/0017-nest-module-only-where-there-is-a-provider.md), [ADR 0018](decisions/0018-keep-operations-inside-the-events-module.md) |
| Runtime: Node.js 24 | [ADR 0002](decisions/0002-use-nodejs-24.md) |
| One standalone MongoDB, which stores the events and is also the queue; the worker runs inside the application | [ADR 0003](decisions/0003-mongodb-standalone-without-replica-set.md), [ADR 0013](decisions/0013-queue-in-mongodb-worker-in-the-app.md) |

Every decision, with the relations between them, is in the [decisions index](decisions/README.md).

## 3. Roles and Permissions

There are no roles. Authentication and authorization are out of scope: callers are external systems and the service does not identify them. The two operations routes under `/v1/events` ([ADR 0016](decisions/0016-retry-then-hold-the-patient-of-a-failed-event.md)) are therefore open to anyone who can reach the service.

## 4. Timeline

| Date | Milestone |
|---|---|
| 2026-12-12 | Project started. Events accepted and stored with a durable write |
| 2026-12-13 | Deduplication, background processing with per-patient order, crash recovery, retries and a demonstration under load |
| 2026-12-13 | Documentation template adopted |

**Current state:** the service runs locally in Docker next to a MongoDB container, and the external system it calls is simulated. What it does is in [backend architecture §5](architecture/c4/backend/architecture.md#5-communication-with-other-areas), and what is not solved is in [§9](architecture/c4/backend/architecture.md#9-open-items).

## 5. Relationship Between Areas

The backend is the only area. Events are accepted and stored in MongoDB, and processed by a worker in the same application.

```mermaid
flowchart TD
    Senders((External senders)) -->|HTTP, POST /events| Backend[Backend]
    Backend -->|stores events, 202 after journal write| Mongo[[MongoDB]]
    Backend -->|worker takes pending events| Mongo
    Backend -->|one call per event, 5 s| External[Simulated external system]
```

## 6. Next Documents

| Document | When |
|---|---|
| `architecture/c4/c1-system-context.md`, `c2-containers.md` and the other levels listed in [architecture/README.md §2](architecture/README.md#2-the-levels) | Not created. With one application container and one database container, they would add little until the service has more to show |
| `roadmap/priorities.md` | With the first idea in [roadmap/](roadmap/README.md) |

## 7. Open Items

- The open design questions (authentication of the operations routes, retry of many failed events, per-patient throughput, clocks) are in [backend architecture §9](architecture/c4/backend/architecture.md#9-open-items). They were not duplicated here.
