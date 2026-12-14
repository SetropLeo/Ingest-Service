# Area: Backend

> How the Ingest Service is built inside. The only area. See the [documentation index](../../../README.md), the [decisions](../../../decisions/README.md) and the [practice guide](practice/README.md).

## 1. Purpose and Scope

The backend is the whole service: it accepts patient events over HTTP, processes each one and stores the result in MongoDB.
It has no user interface and no authentication or authorization. The external system it calls is simulated in this repository.
Behaviour is described per [feature](../../../features/README.md); what is not solved is in [§9](#9-open-items).

## 2. Technology Stack

| Choice | Version | Why | Trade-off |
|---|---|---|---|
| Node.js | 24 | Supported longer than 22, more mature than 26 | Maintenance LTS, fixes only; [end of life 2028-04-30](https://raw.githubusercontent.com/nodejs/Release/main/schedule.json), so move before then |
| NestJS, Express adapter | 12 | Required framework; the generator's default adapter | Ceremony for a small service. Not compared with Fastify |
| `@nestjs/config` | 12 | Loads the environment and `.env`; checked at startup with `class-validator` | One more class to keep in step with `.env.example` and the README |
| MongoDB, `@nestjs/mongoose`, Mongoose | `mongo:8.0`, 12, 9 | The Nest way to connect and inject models | A layer over the driver that hides details. The driver alone was not compared |
| `class-validator`, `class-transformer` | 0.15, 0.5 | What Nest's `ValidationPipe` uses | The pipe removes some keys from `data` ([ADR 0004](../../../decisions/0004-refuse-input-instead-of-changing-it.md)) |
| `@nestjs/terminus` | 12 | Ready-made MongoDB ping | A dependency used by one route |
| Vitest, Supertest | 4, 7 | The runner of the NestJS 12 generator; in-process HTTP | See [§7](#7-testing) |
| TypeScript, ES modules | 6, `module: nodenext` | `@nestjs/cli` 12 depends on TypeScript `~6.0.2` | One major behind. Relative imports need `.js` |
| oxlint, Prettier | 1, 3 | Fast; type-aware rules catch unawaited promises | [Type-aware linting](https://oxc.rs/docs/guide/usage/linter/type-aware.html) follows TypeScript 7 rules while the build uses 6, so the two can disagree |

## 3. Modules / Internal Organization

Standard NestJS feature modules, with controller -> service -> repository layers. The reasoning is in [ADR 0011](../../../decisions/0011-nestjs-feature-modules-with-layers.md).

| Rule | Checked by |
|---|---|
| `modules/` holds the behaviour, one feature module per business subject; `config/`, `common/`, `database/` and `integrations/` sit beside it | Review |
| Nothing outside `modules/` imports from it, except `app.module.ts` | `npm run lint` |
| A feature module never imports another module, nor its files | `npm run lint` |
| `repositories/` and `schemas/` import no controller, service or `processing/` | `npm run lint` |
| Controller and service do not import `processing/`, and `processing/` imports neither of them | `npm run lint` |
| The controller does not import `repositories/`: it goes through the service | `npm run lint` |
| Every query is in `repositories/`, and only its classes inject the model | Review |
| Imports are explicit, only configuration is global, `AppModule` only composes | Review |
| A folder outside `modules/` has a Nest module only when it has a provider to inject | Review |

The lint rule is `no-restricted-imports` in `.oxlintrc.json`. Its limits:

- It matches relative import paths. A literal dynamic `import()` is checked (tried with oxlint 1.97.0), a path computed at runtime is not.
- It covers `src/` and `scripts/`, not `test/`.
- The controller and service rules do not apply to their `*.spec.ts` files, which keep only the rule between modules.

```text
src/
├── main.ts              creates the application and listens on PORT
├── app.setup.ts         ValidationPipe and shutdown hooks, shared with the tests
├── app.module.ts        ConfigModule (global), HealthModule, EventsModule
├── config/              validateEnvironment (no Nest module)
├── common/              describeError, getErrorName: name and code, never the message
├── database/            DatabaseModule: the MongoDB connection
├── integrations/
│   └── external-system/ ExternalSystem (abstract class) and SimulatedExternalSystem
└── modules/
    ├── health/          GET /healthz
    └── events/
        ├── events.controller.ts   POST /events and POST /events/:id/retry
        ├── events.service.ts      EventsService: accepts an event, requeues a failed one
        ├── event-identity.ts      id of an event from its content
        ├── dto/                   body of POST /events
        ├── schemas/               Mongoose schema, indexes and event types
        ├── repositories/          lease, duplicate key check, and
        │                          EventsRepository (indexes, store)
        │                          EventQueue (findReadyPatients, takeEarliestOf, retakeExpired)
        │                          EventResults (findLatestProcessedOf, complete, scheduleRetry, markFailed, requeueFailed)
        └── processing/            EventWorker, EventSelector, EventProcessor, FailureHandler, retry delay, out-of-order rule
test/                    e2e tests against a real MongoDB
```

```mermaid
flowchart TD
    Main[main.ts] --> App[AppModule]
    App --> Config[ConfigModule, global]
    App --> Health[HealthModule]
    App --> Events
    subgraph Events[EventsModule]
        Ctrl[EventsController] --> Svc[EventsService]
        Svc --> Repo[repositories]
        Proc[processing] --> Repo
        Repo --> Sch[schemas]
    end
    Health --> Db[DatabaseModule]
    Events --> Db
    Events --> Ext[ExternalSystemModule]
    Db --> Mongo[[MongoDB]]
```

## 4. Persistence and Data

One collection, `events`, one document per accepted event, no version key. It is also the queue ([ADR 0007](../../../decisions/0007-queue-in-mongodb-worker-in-the-app.md)).

| Field | Type | Notes |
|---|---|---|
| `_id` | string | SHA-256 of the content; the `id` returned to the sender |
| `patientId`, `type` | string | As sent |
| `data` | object | As sent, including `{}` and keys with `$` or `.` (`minimize: false`) |
| `ts` | date | The sender's time, in milliseconds |
| `receivedAt` | date | When first accepted. A repeat does not change it |
| `duplicates` | number | Times the event arrived again |
| `status` | string | [§5.3](#53-event-states). A repeat never changes it |
| `attempts` | number | Times a worker took it, dead workers included. 0 again after a retry |
| `startedAt` | date | Last time it was taken. Absent while `pending` |
| `leaseExpiresAt`, `leaseToken` | date, string | Until when the worker owns it, and the code only its holder knows. Absent while `pending` |
| `lastError` | string | Error name of the last failed attempt, never its message |
| `failedAt`, `processedAt` | date | When it was given up, or finished |
| `outcome` | object | Answer of the external system |
| `outOfOrder` | boolean | Saved with `outcome`: a newer event of the patient was processed before |

| Index | Purpose |
|---|---|
| `_id` (kept by MongoDB) | Refuses a second copy of an event |
| `one_busy_event_per_patient`: `patientId`, unique, where `status` is `processing` or `failed` | One event at a time per patient, across instances; a failed event holds its patient |
| `patient_status_ts_id`: `patientId`, `status`, `ts`, `_id` | Earliest pending and latest processed event of a patient |
| `pending_by_patient_and_arrival`: `patientId`, `receivedAt`, where `pending` | Lists the patients that waited the ordering window, one entry each |
| `processing_by_lease_expiry`: `leaseExpiresAt`, where `processing` | Finds events whose worker died or whose retry is due |

- **Connection** (`DatabaseModule`, from `MONGODB_URI`): write concern `majority` with journal, `bufferCommands` and `autoIndex` off, three limits of 1 s ([ADR 0003](../../../decisions/0003-acknowledge-after-durable-write.md)).
- **Indexes** are created by `EventsRepository.onModuleInit` and awaited, so a failure stops the application.
- **Startup:** an invalid variable stops it at once, naming the variable. With MongoDB unreachable it exits with code 1 after about 34 s and never listens.
- **Stored differs from sent** in three cases, listed in [ADR 0004](../../../decisions/0004-refuse-input-instead-of-changing-it.md).

## 5. Communication with Other Areas

There is no other area. Outside itself, the backend is called by senders (`POST /events`, fields and responses in the [README](../../../../README.md#events)), by whoever runs the service (`POST /events/:id/retry`) and by Docker Compose (`GET /healthz`). It calls the simulated external system, once per attempt, and MongoDB ([§4](#4-persistence-and-data)).

### 5.1 Accepting an event

1. `ValidationPipe` checks the body.
2. `EventsService` computes the identity and stores the event. On a duplicate key, the repository adds 1 to `duplicates` and waits for that write ([ADR 0006](../../../decisions/0006-identify-an-event-by-its-content.md)).
3. `202` with the `id` after the write is in the journal, else `503`.

### 5.2 The worker

`EventWorker` starts with the application and keeps up to `WORKER_CONCURRENCY` events running.

1. `EventSelector` first asks for an expired lease ([§5.4](#54-lease-and-recovery)).
2. Otherwise it uses a list of up to 100 ready patients (free, with a pending event that waited `ORDERING_WINDOW_MS`). The list is only a hint, searched again once it is used up.
3. `EventQueue` takes the patient's earliest pending event (`ts`, then `_id`) with one `findOneAndUpdate`. A duplicate key error means the patient is busy.
4. `EventProcessor` calls the external system, cancelled after `EXTERNAL_SYSTEM_TIMEOUT_MS`, and records the outcome with `outOfOrder`. It never rejects.
5. With nothing ready, or after a failed take (logged), it waits `WORKER_POLL_INTERVAL_MS`.

Why this order: [ADR 0008](../../../decisions/0008-one-event-per-patient-in-ts-order.md).

### 5.3 Event states

```mermaid
stateDiagram-v2
    [*] --> pending: stored, 202 sent
    pending --> processing: patient free, ordering window passed
    processing --> processed: outcome recorded
    processing --> processing: worker died or call failed, taken again when the lease expires
    processing --> failed: MAX_ATTEMPTS used up
    failed --> pending: POST /events/:id/retry
```

`processing` covers an event waiting for its retry time. `processing` and `failed` hold the patient: none of its other events starts.

### 5.4 Lease and recovery

A take writes a lease (`LEASE_DURATION_MS`) with a new token. `EventQueue.retakeExpired` replaces an expired lease in one update; the status stays `processing`, so the patient's order holds. Every write of a worker filters by its token ([ADR 0009](../../../decisions/0009-call-at-least-once-record-once.md)).

```mermaid
sequenceDiagram
    participant A as Worker A (lost its lease)
    participant DB as MongoDB
    participant B as Worker B
    A->>DB: take event, token A
    Note over A: stalls or dies
    B->>DB: take over expired lease, token B, attempts 2
    B->>DB: record result where token = B
    A->>DB: record result where token = A
    DB-->>A: no match, refused, warning logged
```

### 5.5 Failures and retry

A failed call, a timeout or a result that cannot be recorded goes to `FailureHandler` ([ADR 0010](../../../decisions/0010-retry-then-hold-the-patient.md)).

| Case | What happens |
|---|---|
| Attempts left | `lastError` is saved and the lease is set to expire at the next attempt: `RETRY_DELAY_MS`, doubling up to 5 minutes |
| `MAX_ATTEMPTS` reached | The event becomes `failed` and holds its patient |
| Taken more than `MAX_ATTEMPTS` times (workers died) | `failed` without a call |
| The record of the failure cannot be written | Logged; taken again when the lease expires |

### 5.6 Shutdown and operations

- **Shutdown:** the worker stops taking events (`onModuleDestroy`) and waits up to 10 s for the running ones in `beforeApplicationShutdown`, before Mongoose closes. The rest is left to its lease.
- **Retry route:** `failed` back to `pending` with no attempts. `202`, `404` unknown, `409` not `failed`. A database failure there is not mapped: Nest answers `500`.

## 6. Security

| Topic | Today |
|---|---|
| Authentication | None, on any route. Not acceptable outside local execution |
| Clinical data | Kept out of logs and error answers ([ADR 0005](../../../decisions/0005-keep-clinical-data-out-of-logs.md)) |
| Request size | 100 kB, the Express default |
| Configuration | Validated at startup, values never printed; variables in the [README](../../../../README.md#configuration). `.env` is git-ignored |
| Container | Runs as the non-root `node` user |
| Database | The Compose MongoDB has no authentication and is published on `127.0.0.1` only |

## 7. Testing

The criterion: **what depends on MongoDB itself** (unique index, concurrent updates, order across instances, recovery, state changes of a retry) is tested against a real MongoDB; logic, routing and error paths are tested with mocks, so `npm test` needs no Docker. A mock proves nothing about the database, and the price of the real one is a second, slower command that needs Docker and that nothing runs automatically.

| Command | Covers | Does not cover |
|---|---|---|
| `npm test` (`*.spec.ts` next to the code) | Validation, identity, routes, worker, selector, processor, failures, retry delay, out-of-order rule, configuration, health with a mocked ping, simulated system | Any query of `repositories/` |
| `npm run test:e2e` (`test/`, needs the Compose `mongo`) | Duplicates, processing and indexes, ordering with three instances, abandoned and lost leases, failures and retry | Write concern, time limits, the health route, a failing `duplicates` update |
| `npm run build`, `lint`, `typecheck` | Compilation, lint and module boundaries, types of `src/`, `test/` and `scripts/` | Behaviour |
| [`npm run demo`](../../../../README.md#see-it-hold-up) | The whole system under load with a killed instance | A benchmark: one machine |

Each e2e run uses a database of its own, dropped at the end, at `E2E_MONGODB_URL`; it fails, without skipping, when MongoDB is not reachable. Where events are processed, the external system is a fake, so nothing is proven about a real one.

## 8. Deploy and Environments

Local execution only: no pipeline, no other environment.

| Piece | How it is |
|---|---|
| `Dockerfile` | Two stages on `node:24-alpine`; the runtime has production dependencies and `dist/`, and runs `node dist/main.js` as `node` |
| `docker-compose.yml`, `api` | Port 3000, `init: true`, `stop_grace_period: 15s`, `restart: unless-stopped`, starts after `mongo` is healthy |
| `docker-compose.yml`, `mongo` | `mongo:8.0` standalone, `127.0.0.1:27017`, data in the volume `mongo-data` |
| `docker-compose.demo.yml` | Project `ingest-demo`: two API instances on 3101 and 3102, MongoDB in memory on 27117 |

**Health check.** `GET /healthz` pings MongoDB with a 2 s limit and answers `200` or `503`. Compose calls it every 2 s during the 30 s start period and every 30 s afterwards, with 3 retries, so after startup a container can take about 90 s to be marked `unhealthy`, and it is not restarted for that. Observed by hand on an earlier version: `503` at once with MongoDB stopped, after 2 s with it frozen, and `200` within about 10 s of its return.

## 9. Open Items

| Pending | Open question |
|---|---|
| At most 12 events per minute per patient | Group a patient's events in one call to the external system? |
| `outOfOrder` corrects nothing downstream | Is a flag enough, or must the external system be told to correct? |
| Retry route has no authentication | Which one protects it before a shared environment? |
| Database failure on the retry route answers `500` and Nest logs the whole error | Map it to `503` with the logging of the event route? |
| One `retry` per blocked patient after a long outage | Is a retry of all failed events needed? |
| Lease relies on machine clocks | Is a clock check needed before a shared environment? |
| `data` nested about 250 levels gets `503` (150 are accepted) | Limit the depth and answer `400`? |
| A failing `duplicates` update is not covered by a test | How to make only that update fail against a real MongoDB? |
| Nothing deletes processed events (about 1.44 million per day at 1,000 per minute) | Archive or delete after how long, and shard by patient later? |
| Full retry schedule, out-of-memory kills and a host reboot not run | Are they worth a longer test? |
| No continuous integration | Should lint, type check, unit and e2e tests run on every change? |
