# Area: Backend

> Deep architecture of the only area of the Ingest Service. Part of [01-overview.md](../../../01-overview.md). Decisions behind it: [ADRs](../../../decisions/README.md).

**State of this document.** The backend accepts events, stores them in MongoDB and processes them in the background with a worker inside the application, and exposes `GET /v1/livez`, `GET /v1/healthz` and two operations routes. An event is identified by its content and a repeat is stored once ([ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md)). The `events` collection is also the queue ([ADR 0013](../../../decisions/0013-queue-in-mongodb-worker-in-the-app.md)). `npm test` uses mocks, no database; the duplicate, processing, ordering, recovery and failure tests that need a real database use a real MongoDB. It runs in Docker with a MongoDB container. What is not solved sits in [§9](#9-open-items).

## 1. Purpose and Scope

The backend accepts patient events from external systems over HTTP, processes them and stores the result in MongoDB. It is the whole service: there is no other area, no user interface and no authentication ([01-overview.md §3](../../../01-overview.md#3-roles-and-permissions)).

Acceptance, storage and processing are described in [§5](#5-communication-with-other-areas). Events of a patient run in order ([ADR 0014](../../../decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md)); a crash is recovered by a lease ([ADR 0015](../../../decisions/0015-call-at-least-once-record-the-outcome-once.md)); failed events are retried with growing waits and then hold their patient ([ADR 0016](../../../decisions/0016-retry-then-hold-the-patient-of-a-failed-event.md)); the questions are in [§9](#9-open-items).

## 2. Technology Stack

| Choice | Version in use | Why | Real trade-off |
|---|---|---|---|
| Node.js | 24 ([ADR 0002](../../../decisions/0002-use-nodejs-24.md)) | Longer support than 22, more mature than 26 | In Maintenance LTS, so fixes only; must move before 2028-04-30 |
| NestJS with the Express adapter | `@nestjs/*` 12 (`@nestjs/platform-express`) | Required framework. Express is the generator's default adapter | Dependency injection and decorators add ceremony for a small service. Express was not compared with Fastify |
| `@nestjs/config` | 12 | Loads environment variables and an optional `.env` file; global, the one global module the project allows ([ADR 0001](../../../decisions/0001-modular-monolith-infrastructure-and-modules.md)). `validateEnvironment` (`src/infrastructure/config/environment.ts`) checks every variable at startup with `class-validator` | The message names the variable and never prints its value; the cost is one more class to keep in step with `.env.example` and the README |
| MongoDB with `@nestjs/mongoose` and Mongoose | `mongo:8.0` ([ADR 0003](../../../decisions/0003-mongodb-standalone-without-replica-set.md)); `@nestjs/mongoose` 12, `mongoose` 9 | The Nest-supported way to connect and inject models | Mongoose is an object mapper on top of the MongoDB driver: schemas and middleware help, but they add a layer and hide driver details. Using the driver directly was not compared |
| `class-validator` and `class-transformer` | 0.15 and 0.5 | The validation Nest's `ValidationPipe` uses: the event is checked against a class with decorators, and the pipe needs both packages | Rules live in decorators, so a rule that the decorators cannot express (a date that exists, with a time zone) needs two combined. The pipe removes some keys from `data` (see [§4](#4-persistence-and-data)) |
| `@nestjs/terminus` | 12 | Health check with a ready-made MongoDB (Mongoose) ping indicator ([ADR 0005](../../../decisions/0005-separate-liveness-from-readiness.md)) | One more dependency, used by a single route (`healthz`) |
| Vitest and Supertest | Vitest 4, Supertest 7 | Vitest is the runner the NestJS 12 generator uses; Supertest calls the HTTP server in-process. Mocked tests need no Docker or database | A mock does not prove that the real database behaves as assumed (see [§7](#7-testing)) |
| TypeScript | 6 (`^6.0.2`) | `@nestjs/cli` 12 depends on TypeScript `~6.0.2`, so 7 is not an option for the build today | One major behind the latest. See the type-aware lint note below |
| ES modules | `"type": "module"`, `module: nodenext` | Standard JavaScript module system; the project was scaffolded with it | Relative imports need the `.js` suffix, as in `src/main.ts` |
| oxlint | 1.x, with `--type-aware` through `oxlint-tsgolint` | Fast, and type-aware rules such as `no-floating-promises` catch unawaited promises | Type-aware rule coverage is documented as incomplete, and `oxlint-tsgolint` follows TypeScript 7 rules while the build uses 6 ([oxc docs](https://oxc.rs/docs/guide/usage/linter/type-aware.html)). The two can disagree. Checked on the decorated event code: lint passes and no false result was seen, but that is one module, not proof |
| Prettier | 3 (`singleQuote`, `trailingComma: all`) | Removes formatting discussion | `npm run format` only writes; there is no check mode in a script, and it covers `src/**/*.ts` only |

Other settings: `experimentalDecorators` and `emitDecoratorMetadata` are on because NestJS dependency injection needs them. Lint and format cover `src/` only, which includes the spec files.

## 3. Modules / Internal Organization

Rules are in [ADR 0001](../../../decisions/0001-modular-monolith-infrastructure-and-modules.md) and [ADR 0012](../../../decisions/0012-one-module-per-business-subject.md). In short: `src/infrastructure/` is technology, one Nest module each; `src/modules/` is behaviour, one module per business subject; dependencies go only from `modules/` to `infrastructure/`; a module never imports another module; imports are explicit; only configuration is global; `AppModule` composes. oxlint `no-restricted-imports` in `.oxlintrc.json` fails `npm run lint` on a module importing another module, on `infrastructure/` importing a module, and on `ingestion/`, `processing/` or `operations/` importing a sibling folder. A dynamic `import()` is not checked.

`src/main.ts` creates the application from `AppModule`, applies `configureApp` from `src/app.setup.ts` (URI versioning and shutdown hooks, shared with the tests) and listens on `PORT` (default `3000`). `configureApp` also installs the global `ValidationPipe`. `AppModule` imports `ConfigModule` (global, with `validateEnvironment`), `HealthModule` and `EventsModule`. `src/infrastructure/` has `config/`, `database/`, `external-system/` and `logging/`; `src/modules/` has `health/` and `events/`.

`health` is a module because the application offers it, with its own routes. `events` is one subject: receiving and processing change the same document. It has one folder per responsibility, with `events.module.ts` at the root. Unit specs sit next to the file they test.

| Folder of `src/modules/events/` | Responsibility |
|---|---|
| `ingestion/` | Controller, request validation, identity of the event and the service that stores it and turns a storage failure into `503` |
| `processing/` | `EventWorker` (keeps up to `WORKER_CONCURRENCY` running), `EventSelector` (recovers an abandoned event first, else chooses the next patient and event), `EventProcessor` (one call with a timeout, and its recording), `FailureHandler` (retry or `failed`), `retryDelayInMilliseconds` and `isOutOfOrder` |
| `storage/` | The only folder that knows Mongoose: the schema, the indexes, `EventsRepository` (`store`), `EventQueue` (find ready patients, take the earliest event of a patient), `EventRecovery` (take over an expired lease), `EventResults` (latest processed, record the result with the token), `EventFailures` (schedule a retry, mark `failed`), `EventRequeue` (`failed` back to `pending`), `EventStatistics` (counts) and `createLease` |
| `operations/` | `OperationsController` (`GET /v1/events/stats`, `POST /v1/events/:id/retry`) and `OperationsService`. Uses `storage/` like the others |
| `e2e/` | Tests of the module against a real MongoDB |

`ingestion/`, `processing/` and `operations/` use `storage/` and do not know each other. `ExternalSystem` is an abstract class in `infrastructure/external-system/`, bound to `SimulatedExternalSystem`, which waits `EXTERNAL_SYSTEM_DELAY_MS` and answers `{ result: 'ok' }`, or fails in `EXTERNAL_SYSTEM_FAILURE_RATE` of the calls (default 0, to provoke failures).

```mermaid
flowchart TD
    Main[main.ts] --> App[AppModule]
    App --> Config[ConfigModule, global]
    App --> Health[modules/health: HealthModule]
    App --> Events[modules/events: EventsModule]
    Events --> Ing[ingestion]
    Events --> Proc[processing]
    Ing --> Sto[storage]
    Proc --> Sto
    Health -->|imports| Db[infrastructure/database: DatabaseModule]
    Events -->|imports| Db
    Events -->|imports| Ext[infrastructure/external-system: ExternalSystemModule]
    Db --> Mongo[[MongoDB]]
```

## 4. Persistence and Data

`DatabaseModule` opens the connection with `MongooseModule.forRootAsync`, reading `MONGODB_URI`. The write concern and the time limits are set there and explained in [ADR 0004](../../../decisions/0004-acknowledge-events-after-durable-write.md).

**Collection `events`**, one document per accepted event, no version key:

| Field | Type | Notes |
|---|---|---|
| `_id` | string | SHA-256 of the content (64 hex characters), computed by the service. It is the `id` returned to the sender ([ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md)) |
| `patientId` | string | As sent |
| `type` | string | As sent |
| `data` | object | As sent, including `{}` and keys with `$` or `.` |
| `ts` | date | The sender's time, converted from RFC 3339 |
| `receivedAt` | date | The server's time when the event was accepted the first time. A repeat does not change it |
| `duplicates` | number | Times the same event arrived again after the first. 0 for an event sent once |
| `status` | string | `pending` when stored, `processing` once a worker took it, `processed` when the answer is saved, `failed` when every attempt failed. A repeat never changes it |
| `startedAt` | date | When a worker took the event, the last time. Absent while `pending` |
| `attempts` | number | Times a worker took the event, failed attempts and dead workers included. 0 again after a retry |
| `lastError` | string | Name of the error of the last failed attempt, never its message ([ADR 0008](../../../decisions/0008-keep-clinical-data-out-of-logs-and-errors.md)) |
| `failedAt` | date | When the event was given up |
| `leaseExpiresAt` | date | Until when the worker owns the event. Absent while `pending` |
| `leaseToken` | string | Unique code of the lease. Only its holder can record the result |
| `processedAt` | date | When the processing finished. Absent until then |
| `outcome` | object | What the external system answered. Absent until then |
| `outOfOrder` | boolean | Saved with `outcome`: a newer event of the patient was already processed. Absent until processed |

The schema sets `minimize: false` ([ADR 0007](../../../decisions/0007-refuse-input-instead-of-changing-it.md)). Indexes ([ADR 0014](../../../decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md), [ADR 0015](../../../decisions/0015-call-at-least-once-record-the-outcome-once.md), [ADR 0016](../../../decisions/0016-retry-then-hold-the-patient-of-a-failed-event.md)):

| Index | Purpose |
|---|---|
| `_id`, unique (kept by MongoDB) | Refuses a second copy of an event |
| `one_busy_event_per_patient`: `patientId`, unique, only where `status` is `processing` or `failed` | One event at a time per patient, across instances, and a failed event holds its patient |
| `patient_status_ts_id`: `patientId`, `status`, `ts`, `_id` | Earliest pending event of a patient, latest processed one |
| `pending_by_patient_and_arrival`: `patientId`, `receivedAt`, only where `status` is `pending` | Lists patients that waited the ordering window, one entry per patient |
| `processing_by_lease_expiry`: `leaseExpiresAt`, only where `status` is `processing` | Finds events whose worker died or whose retry is due |
| `pending_by_arrival`: `receivedAt`, only where `status` is `pending` | Counts pending events and finds the oldest, for the statistics |

`EventsRepository` creates them in `onModuleInit` and waits for them, so a failure stops the application ([ADR 0013](../../../decisions/0013-queue-in-mongodb-worker-in-the-app.md)).

Three exceptions to "stored as sent":

- `ts` is kept in milliseconds ([ADR 0007](../../../decisions/0007-refuse-input-instead-of-changing-it.md)). The identity of an event still uses the digits below the millisecond.
- The keys `__proto__` and `constructor` are removed from `data` by NestJS ([ADR 0007](../../../decisions/0007-refuse-input-instead-of-changing-it.md)).
- JSON numbers beyond the safe precision of JavaScript are rounded when the body is parsed, for example `12345678901234567890` becomes `12345678901234567000` ([ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md)).

A missing or empty `MONGODB_URI`, like any invalid variable, stops startup at once with a message naming the variable ([§6](#6-security)).

If MongoDB is unreachable at startup, the application retries and exits with code 1 after about 34 s, measured with an unresolvable host and the 1 s limits above. It does not listen on its port meanwhile.

## 5. Communication with Other Areas

The backend is the only area, so there is no area-to-area communication. External senders call it over HTTP. The routes are `POST /events`, `POST /v1/events`, `GET /v1/livez`, `GET /v1/healthz`, `GET /v1/events/stats` and `POST /v1/events/:id/retry` (the last two are in [§5.1](#51-processing)); any other request returns `404`. It calls one external system, simulated, from the worker ([§5.1](#51-processing)).

**Event endpoint.** `POST /events` accepts one event and answers `202` with its `id` only after the write was confirmed in the journal ([ADR 0004](../../../decisions/0004-acknowledge-events-after-durable-write.md)). It is served on `/events` and `/v1/events` by one controller ([ADR 0006](../../../decisions/0006-version-in-the-url-declared-by-each-controller.md)). A repeat of an event gets `202` with the same `id`: the repository inserts, and on error 11000 it adds 1 to `duplicates` and waits for that update before answering ([ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md)). The fields, rules and response table (`202`, `400`, `413`, `503`) are in the [README](../../../../README.md#events), and the rules for duplicates are in the [README](../../../../README.md#duplicates); the refusal rules are in [ADR 0007](../../../decisions/0007-refuse-input-instead-of-changing-it.md).

`GET /v1/livez` and `GET /v1/healthz` are liveness and readiness ([ADR 0005](../../../decisions/0005-separate-liveness-from-readiness.md)). The Compose health check of `api` calls `/v1/healthz`.

Versioning is set in `src/app.setup.ts`, which `main.ts` and the tests both call ([ADR 0006](../../../decisions/0006-version-in-the-url-declared-by-each-controller.md)).

### 5.1 Processing

A worker starts with the application (`onApplicationBootstrap`) and runs a loop. When fewer than `WORKER_CONCURRENCY` events are running it asks `EventSelector` for the next one. The selector lists up to 100 ready patients (free, with a pending event that waited `ORDERING_WINDOW_MS`), uses them one by one as a hint, and for each asks `EventQueue` for the patient's earliest pending event (`ts`, then `_id`), taken with one atomic `findOneAndUpdate` that sets `processing` and `startedAt`. A duplicate key error from the unique index means the patient is busy, and the next patient is tried. With nothing ready it waits `WORKER_POLL_INTERVAL_MS`. A failure to take an event is logged and the loop goes on. At shutdown (`onModuleDestroy`) it stops taking events and does not wait for those running. The processor never rejects: a failed call or a failed recording is logged with the event id and the error name and code ([ADR 0008](../../../decisions/0008-keep-clinical-data-out-of-logs-and-errors.md)), and leaves the event in `processing`.

```mermaid
stateDiagram-v2
    [*] --> pending: stored, 202 sent
    pending --> processing: taken if the patient has no event processing (unique index) and one event waited the window
    processing --> processed: external system answered, outcome and outOfOrder saved
    processing --> processing: worker died, or the call failed with attempts left: lease expires when the retry is due, taken again, attempts + 1
    processing --> failed: the call failed at MAX_ATTEMPTS, or the event was taken too many times
    failed --> pending: POST /v1/events/:id/retry
```

Before looking for pending events, the selector asks `EventRecovery` for an event in `processing` whose lease expired and takes it over in one atomic update that replaces the lease. The status never leaves `processing`, so the patient stays busy and its order holds. A call is cancelled after `EXTERNAL_SYSTEM_TIMEOUT_MS`, and `LEASE_DURATION_MS` must be longer, which `validateEnvironment` checks. At shutdown the worker stops taking events and, in `beforeApplicationShutdown`, waits up to 10 s for the running ones, so their writes still have a connection (Mongoose closes in `onApplicationShutdown`). The result is written only with the current token:

```mermaid
sequenceDiagram
    participant A as Worker A (lost its lease)
    participant DB as MongoDB
    participant B as Worker B
    A->>DB: take event, token A, lease 30 s
    Note over A: stalls or dies
    B->>DB: take over expired lease, token B, attempts 2
    B->>DB: record result where token = B
    A->>DB: record result where token = A
    DB-->>A: no match, refused, warning logged
```

A failed call, a timeout or a result that cannot be recorded goes to `FailureHandler`. It saves the error name in `lastError` and sets `leaseExpiresAt` to the time of the next attempt, so the event stays `processing`, its patient stays busy and the same recovery takes it again when it is due. The wait starts at `RETRY_DELAY_MS`, doubles each attempt and stops at 5 minutes; after `MAX_ATTEMPTS` the event becomes `failed`. The unique index covers `failed`, so the patient's later events wait until `POST /v1/events/:id/retry` puts it back to `pending` (`202`; `404` if the event is unknown, `409` if it is not `failed`). `GET /v1/events/stats` returns the counts of `pending`, `processing` and `failed` and the age of the oldest pending event; `processed` is not counted because the count would outgrow the 1 s limit. Fields, status codes and examples are in the [README](../../../../README.md#api). Reasons, evidence and limits: [ADR 0016](../../../decisions/0016-retry-then-hold-the-patient-of-a-failed-event.md), [ADR 0015](../../../decisions/0015-call-at-least-once-record-the-outcome-once.md), [ADR 0013](../../../decisions/0013-queue-in-mongodb-worker-in-the-app.md) and [ADR 0014](../../../decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md): 12 events per minute per patient at most, 2 s minimum wait, and a late event is flagged `outOfOrder` but does not correct what was processed. The README describes the behaviour for a user.

## 6. Security

Authentication and authorization are out of scope. The container process runs as the non-root `node` user ([§8](#8-deploy-and-environments)). Configuration comes from environment variables, validated at startup (`PORT`, `MONGODB_URI`, `WORKER_CONCURRENCY`, `WORKER_POLL_INTERVAL_MS`, `EXTERNAL_SYSTEM_DELAY_MS`, `ORDERING_WINDOW_MS`, `LEASE_DURATION_MS`, `EXTERNAL_SYSTEM_TIMEOUT_MS`, `RETRY_DELAY_MS`, `MAX_ATTEMPTS`, `EXTERNAL_SYSTEM_FAILURE_RATE`; defaults and meaning in the [README](../../../../README.md#configuration)); `.env` is git-ignored and `.env.example` has local values. The `mongo` container in Compose has no authentication and is published only on `127.0.0.1:27017`, so it is reachable from the local machine only. That is acceptable for local execution and is not a setup for any shared environment. `GET /v1/events/stats` and `POST /v1/events/:id/retry` have no authentication either: anyone who can reach the API can read the counts and requeue a failed event. They carry no patient data, and this is not acceptable outside local execution.

Events are clinical data and are kept out of logs and error answers ([ADR 0008](../../../decisions/0008-keep-clinical-data-out-of-logs-and-errors.md)). Request bodies are limited to 100 kB, the Express default.

## 7. Testing

`npm test` runs Vitest. Spec files sit next to the code (`*.spec.ts`) and are excluded from the build. Tests call the routes over HTTP and need no Docker or database. They run in about a second (182 tests, including the specs of the demonstration in `scripts/demo/`). `npm run test:e2e` is separate and runs the tests that need a real MongoDB (duplicates, processing, ordering, recovery and failures; 31 tests, shared setup in `e2e-harness.ts`) ([ADR 0011](../../../decisions/0011-test-duplicates-against-a-real-mongodb.md)).

| Spec | Covers |
|---|---|
| `src/modules/health/health.controller.spec.ts` | `GET /v1/livez` returns `200` while the mocked ping is down, without calling it; `GET /v1/healthz` returns `200` when the ping is up and `503` when it is down. `MongooseHealthIndicator` is mocked |
| `src/modules/events/ingestion/event-identity.spec.ts` | The identity is a SHA-256 hex digest. It is the same when only the key order, the time zone or the notation of `ts` differ. It differs for any other change, including digits of `ts` below the millisecond and the order of an array. Deeply nested data does not throw |
| `src/modules/events/ingestion/events.controller.spec.ts` | `202` with the `id` (a 64-character hash) on both addresses; the same `id` for the same event sent again and another `id` for another event; `data` stored untouched; each reason for `400` and nothing stored; the answer does not echo the values sent; `503` when storing fails; the failure log has no `patientId` or `data` |
| `src/modules/events/processing/event-worker.spec.ts` | At most `WORKER_CONCURRENCY` events at once; the next event is taken without waiting for the first; the poll wait when nothing is pending; a running event is awaited at shutdown up to the limit; the loop survives a database error and a failing event, and logs only names and codes; it stops at shutdown while waiting for events or for a slot |
| `src/modules/events/storage/event-recovery.spec.ts`, `event-results.spec.ts` | An expired lease is taken over with a new token and one more attempt; a result is recorded only with the current token and `false` is returned when the lease was lost |
| `src/modules/events/processing/event-selector.spec.ts` | An expired lease is tried before pending events; The ready patients are used one by one before searching again; every take checks again in the database; a busy patient is skipped; one search per call |
| `src/modules/events/processing/failure-handler.spec.ts`, `retry-delay.spec.ts` | The wait doubles up to 5 minutes; a retry is scheduled while attempts are left and `failed` after the last; an event taken too many times is failed without a call; only the error name is saved; a lost lease is warned and not overwritten; a failing write does not reject |
| `src/modules/events/storage/event-failures.spec.ts`, `event-requeue.spec.ts`, `event-statistics.spec.ts` | Retry and `failed` only with the current token; requeue resets attempts and error and answers `requeued`, `not-failed` or `not-found`; the counts use the chosen indexes and `processed` is not counted |
| `src/modules/events/operations/operations.controller.spec.ts`, `operations.service.spec.ts` | `200`, `202`, `404` and `409`; the routes exist only under `/v1`; the answer has no patient data |
| `src/modules/events/storage/event-queue.spec.ts` | A take of a busy patient (duplicate key error) answers `null`; the earliest event is taken even when only a newer one waited; other errors are thrown |
| `src/modules/events/processing/out-of-order.spec.ts` | An event is out of order only after a newer one of the patient; ties are broken by `_id` |
| `src/modules/events/processing/event-processor.spec.ts` | The out-of-order flag is saved with the outcome; the event is sent with its id and the answer is recorded; a failed call or failed recording does not reject; the log has the id, the error name and code, and nothing else |
| `src/infrastructure/config/environment.spec.ts` | Defaults, conversion of numbers, a message that never prints an invalid value, and a lease that is not longer than the call timeout is refused |
| `src/infrastructure/external-system/simulated-external-system.spec.ts` | Answers only after the configured delay, and rejects when cancelled |

In these tests the repository and the external system are mocked and return or throw.

`npm run test:e2e` runs the specs in `src/modules/events/e2e/` (excluded from the build) against a real MongoDB. It needs the Compose `mongo`, uses a database of its own per run, dropped at the end, and reads `E2E_MONGODB_URL` (default `mongodb://127.0.0.1:27017`).

| Spec | Covers |
|---|---|
| `src/modules/events/e2e/failure-handling.e2e-spec.ts` | With a small `RETRY_DELAY_MS` and `MAX_ATTEMPTS`: a temporary failure ends `processed` after a retry; a permanent one ends `failed` with only the error name, the patient's later events wait and another patient goes on; `retry` puts it back and the patient's events run in order; `404` and `409`. The full 20-minute schedule with default waits was not run |
| `src/modules/events/e2e/crash-recovery.e2e-spec.ts` | An abandoned event is processed with `attempts: 2`; a valid lease is not taken; a worker that lost its lease cannot record (removing the token from the filter makes this fail); two instances racing for an abandoned event call the system once; a later event does not pass an abandoned one; closing the application leaves nothing in `processing` |
| `src/modules/events/e2e/patient-ordering.e2e-spec.ts` | With a small `ORDERING_WINDOW_MS`: shuffled events of a patient run in `ts` order; three instances never run two events of a patient together; other patients run while one has a backlog; a late event is processed and flagged; a tie of `ts` is broken by `_id`; the earliest event goes first when only a newer one waited |
| `src/modules/events/e2e/event-processing.e2e-spec.ts` | With a fake external system: the three indexes exist once the application is up; an event goes from `pending` to `processed` with `outcome`, `startedAt` and `processedAt`; a send is answered fast while every slot is busy; two instances on one database call the external system once per event. Not covered by any automated test: the 1000-events-in-60-s run (measured by hand, in [ADR 0013](../../../decisions/0013-queue-in-mongodb-worker-in-the-app.md)) |
| `src/modules/events/e2e/duplicate-events.e2e-spec.ts` | 50 simultaneous sends give 50 `202`, one `id`, one document and `duplicates: 49`; the first arrival is left untouched by a repeat; a different notation of the same event is one document; a different `patientId`, `type`, `ts`, `data` or array order, or a difference below the millisecond, gives separate documents. The failure of the `duplicates` update is not covered |

Why mocks elsewhere, and what they leave unproven: [ADR 0009](../../../decisions/0009-test-with-mocks.md); why duplicates are the exception: [ADR 0011](../../../decisions/0011-test-duplicates-against-a-real-mongodb.md). The other checks are `npm run build`, `npm run lint` and `npm run typecheck` (types of `src/` and `scripts/`, without building).

`npm run demo` is not a test suite but a check of the whole system under load. It runs `scripts/demo/` on the host with Node 24, in the Compose project `ingest-demo` (`docker-compose.demo.yml`: MongoDB in memory and two instances of the API, on ports 3101, 3102 and 27117). It sends events from 200 patients at 1,000 per minute, repeats and reorders some, kills one instance with `SIGKILL` under load, waits for the queue to empty and compares the database with what the sender knows (one document per event, all processed, no two events of a patient at the same time, the late events flagged, events recovered after the crash). A failed check makes the command exit with code 1, and the environment is removed in every case unless `--keep` is given. `traffic-plan.spec.ts` and `verification.spec.ts` test the plan and the checks with `npm test`. The README has a run and its options.

## 8. Deploy and Environments

Only local execution exists; there is no pipeline and no other environment.

| Piece | How it is |
|---|---|
| `Dockerfile` | Two stages on `node:24-alpine`. The build stage runs `npm ci` and `npm run build`. The runtime stage runs `npm ci --omit=dev`, copies `dist/`, switches to the `node` user and starts `node dist/main.js` directly, without npm in between |
| `docker-compose.yml`, `api` | Built from the `Dockerfile`, port `3000:3000`, `init: true` so that the container exits promptly on `SIGTERM`, `stop_grace_period: 15s` (longer than the 10 s drain) and `restart: unless-stopped`, `MONGODB_URI=mongodb://mongo:27017/ingest`. `depends_on` waits for `mongo` to be healthy. Health check through busybox `wget` on `/v1/healthz`: every 30 s after startup and every 2 s during the 30 s start period, 5 s timeout, 3 retries. Observed manually: `docker compose up --build --wait` returns when both containers are healthy; with MongoDB stopped the API container becomes `unhealthy` and is not restarted. Consequence of the interval: after startup it can take about 90 s (3 retries at 30 s) to be marked `unhealthy`, while the route itself answers `503` at once |
| `docker-compose.yml`, `mongo` | `mongo:8.0`, standalone, port published on `127.0.0.1:27017` only, data in the named volume `mongo-data`, health check that pings the server through `mongosh`: every 30 s after startup and every 2 s during the 30 s start period (5 s timeout, 10 retries) |
| `docker-compose.demo.yml` | Environment of `npm run demo`: project `ingest-demo`, a standalone file (so it does not merge with the ports of `docker-compose.yml`), the image built once by `api-1` and reused by `api-2`, MongoDB with `tmpfs` as data. Removed by the demonstration itself |
| `.dockerignore` | Excludes dependencies, build output, Markdown, `docs/`, `.claude/`, `scripts/` and Docker files from the build context |
| Run without Docker | `docker compose up -d mongo`, copy `.env.example` to `.env`, then `npm ci` and `npm run start:dev`, on Node 24 ([README](../../../../README.md)) |

Nest shutdown hooks are enabled in `src/app.setup.ts`, so on `SIGTERM` the worker finishes running events for up to 10 s and then the application closes the MongoDB connection. `restart: unless-stopped` restarts a process that died inside the container, but not a container stopped by hand, including `docker kill` ([ADR 0015](../../../decisions/0015-call-at-least-once-record-the-outcome-once.md)). `docker compose down -v` also deletes the data volume.

## 9. Open Items

- **Clocks.** The lease uses each machine's clock, so machines must agree within a few seconds. Out-of-memory kills and a host reboot were not tested. Is a clock check needed before a shared environment?
- **Throughput per patient.** One event at a time at 5 s per call is 12 events per minute per patient, and more instances do not help. Group the events of a patient in one call to the external system? See [ADR 0014](../../../decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md).
- **Deeply nested `data`.** `data` nested about 250 levels deep is refused by MongoDB and answered with `503`, so the sender would retry forever, although `400` would be right. 150 levels are accepted. Should the depth be limited with a `400`?
- **Failure of the `duplicates` update.** The path where that update fails and should lead to `503` is not covered by any check. See [ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md).
- **Out-of-order events downstream.** An `outOfOrder` event does not correct what was processed. Is a flag enough, or must the external system be told to correct?
- **Operations routes.** `GET /v1/events/stats` and `POST /v1/events/:id/retry` have no authentication. Which one protects them before a shared environment?
- **Retention and growth.** At 1,000 events per minute the collection grows by about 1.44 million events per day, and nothing deletes processed events. Archive or delete them after a period, and shard by patient later?
- **Untested failure modes.** The full retry schedule with the default waits (about 20 minutes), out-of-memory kills and a host reboot were not run. Are they worth a longer test?
- **Retry of many failed events.** After an outage longer than about 20 minutes each blocked patient needs one `retry` of its failed event. Is a retry of all failed events needed?
- **Size of the statistics.** The count of pending events takes about 100 ms per 160,000 and would pass the 1 s limit near a million. Keep a counter, or accept the limit?
