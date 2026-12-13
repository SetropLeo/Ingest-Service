# Overview — Ingest Service

> Living document. Entry point of the documentation — see [README.md](README.md) for the full navigation map.

## 1. Purpose

The Ingest Service is the entry point for patient events sent by external systems (such as health record systems and monitoring devices). It accepts them over HTTP, processes them and stores the result in MongoDB so that the rest of a platform can rely on it. The data is clinical: an event must not be silently lost or counted twice, which is what the design has to guarantee.

**Current state:** a NestJS application that runs in Docker next to a MongoDB container. It accepts events on `POST /events` (also `POST /v1/events`) and answers `202` only after they are written to disk. It also has `GET /v1/livez` and `GET /v1/healthz`. Each accepted event is then processed in the background: a worker inside the application takes it from the `events` collection, which is also the queue, and sends it to a simulated external system that takes 5 s ([ADR 0013](decisions/0013-queue-in-mongodb-worker-in-the-app.md)). The events of one patient run one at a time, in `ts` order; a late event is processed and flagged `outOfOrder` ([ADR 0014](decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md)). An event taken by a worker that dies is taken again when its 30 s lease expires, so the external call happens at least once and the outcome is recorded once ([ADR 0015](decisions/0015-call-at-least-once-record-the-outcome-once.md)). A failed call is retried with waits that double from 5 s to 5 minutes; after 10 attempts the event becomes `failed` and holds its patient until someone calls `POST /v1/events/:id/retry`. `GET /v1/events/stats` shows the queue ([ADR 0016](decisions/0016-retry-then-hold-the-patient-of-a-failed-event.md)). An event is identified by its content, so a repeat is stored once and counted ([ADR 0010](decisions/0010-identify-an-event-by-its-content.md)). `npm run demo` starts two instances in Docker, sends 1,000 events per minute, kills one instance under load and checks the result against what was sent. `npm test` uses mocks, with no database; the tests that need a real MongoDB (duplicates, processing, ordering, recovery and failures) run with `npm run test:e2e`.

## 2. Areas/Modules

There is one area.

| Area | Responsibility | Document |
|---|---|---|
| Backend | The whole service: HTTP entry point, processing and storage | [architecture/c4/backend/architecture.md](architecture/c4/backend/architecture.md) |

Infrastructure decisions that apply to the whole service:

| Decision | Record |
|---|---|
| Code organization: `infrastructure/` separate from `modules/` | [ADR 0001](decisions/0001-modular-monolith-infrastructure-and-modules.md) |
| Runtime: Node.js 24 | [ADR 0002](decisions/0002-use-nodejs-24.md) |
| Database: MongoDB standalone, no replica set | [ADR 0003](decisions/0003-mongodb-standalone-without-replica-set.md) |
| Answer an event only after a durable write | [ADR 0004](decisions/0004-acknowledge-events-after-durable-write.md) |
| Health routes: liveness separate from readiness | [ADR 0005](decisions/0005-separate-liveness-from-readiness.md) |
| Version in the URL, declared by each controller | [ADR 0006](decisions/0006-version-in-the-url-declared-by-each-controller.md) |
| Refuse invalid input instead of changing it | [ADR 0007](decisions/0007-refuse-input-instead-of-changing-it.md) |
| Keep clinical data out of logs and error answers | [ADR 0008](decisions/0008-keep-clinical-data-out-of-logs-and-errors.md) |
| Test with mocks, without a real database | [ADR 0009](decisions/0009-test-with-mocks.md) |
| Identify an event by its content, so a repeat is stored once | [ADR 0010](decisions/0010-identify-an-event-by-its-content.md) |
| Test duplicates against a real MongoDB (changes ADR 0009 in part) | [ADR 0011](decisions/0011-test-duplicates-against-a-real-mongodb.md) |
| One module per business subject; modules never import each other (completes ADR 0001) | [ADR 0012](decisions/0012-one-module-per-business-subject.md) |
| Queue in MongoDB, worker inside the application | [ADR 0013](decisions/0013-queue-in-mongodb-worker-in-the-app.md) |
| One event at a time per patient, in `ts` order (changes ADR 0013 in part; extends ADR 0011) | [ADR 0014](decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md) |
| Call at least once, record the outcome once: lease, fencing, timeout, graceful shutdown (changes ADR 0013 in part) | [ADR 0015](decisions/0015-call-at-least-once-record-the-outcome-once.md) |
| Retry with growing waits, then hold the patient of a failed event; two operations routes (changes ADR 0014 and ADR 0015 in part) | [ADR 0016](decisions/0016-retry-then-hold-the-patient-of-a-failed-event.md) |

## 3. Roles and Permissions

There are no roles. Authentication and authorization are out of scope: callers are external systems and the service does not identify them. The two operations routes under `/v1/events` ([ADR 0016](decisions/0016-retry-then-hold-the-patient-of-a-failed-event.md)) are therefore open to anyone who can reach the service.

## 4. Timeline

| Date | Event |
|---|---|
| 2026-12-12 | Project initialised: empty NestJS application on Node 24, run with Docker. ADRs 0001 and 0002 accepted |
| 2026-12-12 | Database step: MongoDB in Compose, connection module in the application. ADR 0003 accepted |
| 2026-12-12 | Health check step: `GET /v1/livez`, `GET /v1/healthz`, a Compose health check and the first tests, with mocks |
| 2026-12-12 | Event step: `POST /events` validates and stores events with a durable write, `503` when MongoDB fails. ADR 0004 accepted |
| 2026-12-13 | ADRs 0005 to 0009 accepted: health routes, versioning, input refusal, clinical data in logs, tests with mocks |
| 2026-12-13 | Deduplication step: an event is identified by the SHA-256 of its content, a repeat is counted in `duplicates`, and duplicate handling is tested against a real MongoDB with `npm run test:e2e`. ADRs 0010 and 0011 accepted; ADR 0011 changes ADR 0009 in part |
| 2026-12-13 | Processing step: the `events` module (ingestion, processing, storage), a worker with 200 events at once, central validation of the environment, lint rules for module boundaries. ADRs 0012 and 0013 accepted; ADR 0012 completes ADR 0001 |
| 2026-12-13 | Ordering step: one event at a time per patient in `ts` order, a 2 s ordering window, late events flagged `outOfOrder`, a unique partial index as the guarantee. ADR 0014 accepted; it changes ADR 0013 in part |
| 2026-12-13 | Recovery step: a 30 s lease with a token, takeover of abandoned events, a 15 s call timeout, a 10 s drain at shutdown, `restart: unless-stopped` in Compose. ADR 0015 accepted; it changes ADR 0013 in part |
| 2026-12-13 | Failure step: retries with doubling waits (10 attempts, about 20 minutes), `failed` status that holds the patient, `GET /v1/events/stats` and `POST /v1/events/:id/retry`. ADR 0016 accepted; it changes ADRs 0014 and 0015 in part |
| 2026-12-13 | Demonstration step: `npm run demo` runs two instances in its own Compose project, sends 1,000 events per minute from 200 patients with repeats, late events and a `SIGKILL` of one instance, and verifies the database. `npm run typecheck` added |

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
| `architecture/c4/backend/practice/` | Not created: two modules, one of them small, give too little to set patterns |
| `architecture/c4/c1-system-context.md`, `c2-containers.md` and the other levels listed in [architecture/README.md §2](architecture/README.md#2-the-levels) | Not created. With one application container and one database container, they would add little until the service has more to show |

## 7. Open Items

- The open design questions (authentication of the operations routes, retry of many failed events, per-patient throughput, clocks) are in [backend architecture §9](architecture/c4/backend/architecture.md#9-open-items). They were not duplicated here.
