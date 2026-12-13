# Area: Backend

> Deep architecture of the only area of the Ingest Service. Part of [01-overview.md](../../../01-overview.md). Decisions behind it: [ADRs](../../../decisions/README.md). How to write code inside it: [practice guide](practice/README.md).

## 1. Purpose and Scope

The backend accepts patient events from external systems over HTTP, processes them and stores the result in MongoDB. It is the whole service: there is no other area.

| Not its responsibility | Detail |
|---|---|
| Authentication and authorization | Out of scope ([01-overview.md §3](../../../01-overview.md#3-roles-and-permissions)) |
| User interface | There is none |
| The external system | Another system, simulated in this repository ([§5.3](#53-taking-events-the-worker)) |

What is not solved sits in [§9](#9-open-items).

## 2. Technology Stack

| Choice | Version in use | Why | Real trade-off |
|---|---|---|---|
| Node.js | 24 ([ADR 0002](../../../decisions/0002-use-nodejs-24.md)) | Longer support than 22, more mature than 26 | In Maintenance LTS, so fixes only; must move before 2028-04-30 |
| NestJS with the Express adapter | `@nestjs/*` 12 (`@nestjs/platform-express`) | Required framework. Express is the generator's default adapter | Dependency injection and decorators add ceremony for a small service. Express was not compared with Fastify |
| `@nestjs/config` | 12 | Loads environment variables and an optional `.env` file; global, the one global module the project allows ([ADR 0001](../../../decisions/0001-modular-monolith-infrastructure-and-modules.md)). `validateEnvironment` (`src/infrastructure/config/environment.ts`) checks every variable at startup with `class-validator` | The message names the variable and never prints its value; the cost is one more class to keep in step with `.env.example` and the README |
| MongoDB with `@nestjs/mongoose` and Mongoose | `mongo:8.0` ([ADR 0003](../../../decisions/0003-mongodb-standalone-without-replica-set.md)); `@nestjs/mongoose` 12, `mongoose` 9 | The Nest-supported way to connect and inject models | Mongoose is an object mapper on top of the MongoDB driver: schemas and middleware help, but they add a layer and hide driver details. Using the driver directly was not compared |
| `class-validator` and `class-transformer` | 0.15 and 0.5 | The validation Nest's `ValidationPipe` uses: the event is checked against a class with decorators, and the pipe needs both packages | Rules live in decorators, so a rule that the decorators cannot express (a date that exists, with a time zone) needs two combined. The pipe removes some keys from `data` (see [§4.4](#44-exceptions-to-stored-as-sent)) |
| `@nestjs/terminus` | 12 | Health check with a ready-made MongoDB (Mongoose) ping indicator ([ADR 0005](../../../decisions/0005-separate-liveness-from-readiness.md)) | One more dependency, used by a single route (`healthz`) |
| Vitest and Supertest | Vitest 4, Supertest 7 | Vitest is the runner the NestJS 12 generator uses; Supertest calls the HTTP server in-process. Mocked tests need no Docker or database | A mock does not prove that the real database behaves as assumed (see [§7](#7-testing)) |
| TypeScript | 6 (`^6.0.2`) | `@nestjs/cli` 12 depends on TypeScript `~6.0.2`, so 7 is not an option for the build today | One major behind the latest. See the type-aware lint note below |
| ES modules | `"type": "module"`, `module: nodenext` | Standard JavaScript module system; the project was scaffolded with it | Relative imports need the `.js` suffix, as in `src/main.ts` |
| oxlint | 1.x, with `--type-aware` through `oxlint-tsgolint` | Fast, and type-aware rules such as `no-floating-promises` catch unawaited promises | Type-aware rule coverage is documented as incomplete, and `oxlint-tsgolint` follows TypeScript 7 rules while the build uses 6 ([oxc docs](https://oxc.rs/docs/guide/usage/linter/type-aware.html)). The two can disagree. Checked on the decorated event code: lint passes and no false result was seen, but that is one module, not proof |
| Prettier | 3 (`singleQuote`, `trailingComma: all`) | Removes formatting discussion | `npm run format` only writes; there is no check mode in a script |

Other settings: `experimentalDecorators` and `emitDecoratorMetadata` are on because NestJS dependency injection needs them. Lint and format cover `src/` and `scripts/`, spec files included.

## 3. Modules / Internal Organization

### 3.1 Dependency rules

From [ADR 0001](../../../decisions/0001-modular-monolith-infrastructure-and-modules.md), [ADR 0012](../../../decisions/0012-one-module-per-business-subject.md), [ADR 0017](../../../decisions/0017-nest-module-only-where-there-is-a-provider.md) and [ADR 0018](../../../decisions/0018-keep-operations-inside-the-events-module.md).

| Rule | Checked by |
|---|---|
| `src/infrastructure/` is technology; `src/modules/` is behaviour, one module per business subject | Review |
| Dependencies go only from `modules/` to `infrastructure/`, never the reverse | `npm run lint` |
| A module never imports another module, nor its files | `npm run lint` |
| Inside a module, a folder does not import `ingestion/`, `processing/` or `operations/`; shared code goes through `storage/` | `npm run lint` |
| Imports are explicit; only configuration is global | Review |
| `AppModule` only composes modules | Review |

The lint check is `no-restricted-imports` in `.oxlintrc.json`. It matches relative paths; a dynamic `import()` is not checked.

### 3.2 Startup

| File | What it does |
|---|---|
| `src/main.ts` | Creates the application from `AppModule`, applies `configureApp` and listens on `PORT` (default `3000`) |
| `src/app.setup.ts` | `configureApp`, shared with the tests: URI versioning, the global `ValidationPipe` and shutdown hooks |
| `src/app.module.ts` | `AppModule` imports `ConfigModule` (global, with `validateEnvironment`), `HealthModule` and `EventsModule` |

### 3.3 Infrastructure

A folder has a Nest module only when it has a provider to inject ([ADR 0017](../../../decisions/0017-nest-module-only-where-there-is-a-provider.md)).

| Folder of `src/infrastructure/` | Holds |
|---|---|
| `config/` | `validateEnvironment` and the class of the variables. Plain files, no Nest module |
| `database/` | `DatabaseModule`, the MongoDB connection ([§4.1](#41-connection)) |
| `external-system/` | `ExternalSystemModule`. `ExternalSystem` is an abstract class bound to `SimulatedExternalSystem`, which waits `EXTERNAL_SYSTEM_DELAY_MS` and answers `{ result: 'ok' }`, or fails in `EXTERNAL_SYSTEM_FAILURE_RATE` of the calls (default 0, to provoke failures) |
| `logging/` | `describeError` and `getErrorName`, which read the name and code of an error and never its message. Plain functions, no Nest module |

### 3.4 Modules

`health` is a module because the application offers it, with its own routes. It is flat: a controller and the module.

`events` is one subject: receiving and processing change the same document. `events.module.ts` sits at the root, there is one folder per responsibility, and unit specs sit next to the file they test.

| Folder of `src/modules/events/` | Responsibility |
|---|---|
| `ingestion/` | Controller, request validation, identity of the event and the service that stores it and turns a storage failure into `503` |
| `processing/` | `EventWorker` (keeps up to `WORKER_CONCURRENCY` running), `EventSelector` (recovers an abandoned event first, else chooses the next patient and event), `EventProcessor` (one call with a timeout, and its recording), `FailureHandler` (retry or `failed`), `retryDelayInMilliseconds` and `isOutOfOrder` |
| `storage/` | The only folder that knows Mongoose: the schema, the indexes, `EventsRepository` (`store`), `EventQueue` (find ready patients, take the earliest event of a patient), `EventRecovery` (take over an expired lease), `EventResults` (latest processed, record the result with the token), `EventFailures` (schedule a retry, mark `failed`), `EventRequeue` (`failed` back to `pending`), `EventStatistics` (counts) and `createLease` |
| `operations/` | `OperationsController` (`GET /v1/events/stats`, `POST /v1/events/:id/retry`) and `OperationsService` |
| `e2e/` | Tests of the module against a real MongoDB |

`ingestion/`, `processing/` and `operations/` use `storage/` and do not know each other. Why the operations routes are a folder here and not a module: [ADR 0018](../../../decisions/0018-keep-operations-inside-the-events-module.md).

```mermaid
flowchart TD
    Main[main.ts] --> App[AppModule]
    App --> Config[ConfigModule, global]
    App --> Health[modules/health: HealthModule]
    App --> Events[modules/events: EventsModule]
    Events --> Ing[ingestion]
    Events --> Proc[processing]
    Events --> Ops[operations]
    Ing --> Sto[storage]
    Proc --> Sto
    Ops --> Sto
    Health -->|imports| Db[infrastructure/database: DatabaseModule]
    Events -->|imports| Db
    Events -->|imports| Ext[infrastructure/external-system: ExternalSystemModule]
    Db --> Mongo[[MongoDB]]
```

## 4. Persistence and Data

### 4.1 Connection

`DatabaseModule` opens the connection with `MongooseModule.forRootAsync`, reading `MONGODB_URI`. It sets the write concern (`majority`, journal), three time limits of 1 s, `bufferCommands: false` and `autoIndex: false`. The reasons and measurements are in [ADR 0004](../../../decisions/0004-acknowledge-events-after-durable-write.md).

### 4.2 Collection `events`

One document per accepted event, no version key.

| Field | Type | Notes |
|---|---|---|
| `_id` | string | SHA-256 of the content (64 hex characters), computed by the service. It is the `id` returned to the sender ([ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md)) |
| `patientId` | string | As sent |
| `type` | string | As sent |
| `data` | object | As sent, including `{}` and keys with `$` or `.` |
| `ts` | date | The sender's time, converted from RFC 3339 |
| `receivedAt` | date | The server's time when the event was accepted the first time. A repeat does not change it |
| `duplicates` | number | Times the same event arrived again after the first. 0 for an event sent once |
| `status` | string | `pending`, `processing`, `processed` or `failed` ([§5.4](#54-event-states)). A repeat never changes it |
| `startedAt` | date | When a worker took the event, the last time. Absent while `pending` |
| `attempts` | number | Times a worker took the event, failed attempts and dead workers included. 0 again after a retry |
| `lastError` | string | Name of the error of the last failed attempt, never its message ([ADR 0008](../../../decisions/0008-keep-clinical-data-out-of-logs-and-errors.md)) |
| `failedAt` | date | When the event was given up |
| `leaseExpiresAt` | date | Until when the worker owns the event. Absent while `pending` |
| `leaseToken` | string | Unique code of the lease. Only its holder can record the result |
| `processedAt` | date | When the processing finished. Absent until then |
| `outcome` | object | What the external system answered. Absent until then |
| `outOfOrder` | boolean | Saved with `outcome`: a newer event of the patient was already processed. Absent until processed |

The schema sets `minimize: false` ([ADR 0007](../../../decisions/0007-refuse-input-instead-of-changing-it.md)).

### 4.3 Indexes

From [ADR 0014](../../../decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md), [ADR 0015](../../../decisions/0015-call-at-least-once-record-the-outcome-once.md) and [ADR 0016](../../../decisions/0016-retry-then-hold-the-patient-of-a-failed-event.md).

| Index | Purpose |
|---|---|
| `_id`, unique (kept by MongoDB) | Refuses a second copy of an event |
| `one_busy_event_per_patient`: `patientId`, unique, only where `status` is `processing` or `failed` | One event at a time per patient, across instances, and a failed event holds its patient |
| `patient_status_ts_id`: `patientId`, `status`, `ts`, `_id` | Earliest pending event of a patient, latest processed one |
| `pending_by_patient_and_arrival`: `patientId`, `receivedAt`, only where `status` is `pending` | Lists patients that waited the ordering window, one entry per patient |
| `processing_by_lease_expiry`: `leaseExpiresAt`, only where `status` is `processing` | Finds events whose worker died or whose retry is due |
| `pending_by_arrival`: `receivedAt`, only where `status` is `pending` | Counts pending events and finds the oldest, for the statistics |

`EventsRepository` creates them in `onModuleInit` and waits for them, so a failure stops the application ([ADR 0013](../../../decisions/0013-queue-in-mongodb-worker-in-the-app.md)).

### 4.4 Exceptions to "stored as sent"

| What changes | Record |
|---|---|
| `ts` is kept in milliseconds. The identity of an event still uses the digits below the millisecond | [ADR 0007](../../../decisions/0007-refuse-input-instead-of-changing-it.md) |
| The keys `__proto__` and `constructor` are removed from `data` by NestJS | [ADR 0007](../../../decisions/0007-refuse-input-instead-of-changing-it.md) |
| JSON numbers beyond the safe precision of JavaScript are rounded when the body is parsed, for example `12345678901234567890` becomes `12345678901234567000` | [ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md) |

### 4.5 Startup failures

| Case | Behaviour |
|---|---|
| A missing or empty `MONGODB_URI`, like any invalid variable | Startup stops at once with a message naming the variable ([§6](#6-security)) |
| MongoDB unreachable | The application retries and exits with code 1 after about 34 s, measured with an unresolvable host and the 1 s limits. It does not listen on its port meanwhile |

## 5. Communication with Other Areas

The backend is the only area, so there is no area-to-area communication. What it talks to outside itself:

| Party | Direction | How |
|---|---|---|
| External senders | In | HTTP, `POST /events` |
| People who run the service | In | HTTP, the operations routes under `/v1/events` |
| Docker Compose | In | HTTP, `GET /v1/healthz` |
| External system (simulated) | Out | One call per event, from the worker |
| MongoDB | Out | Storage and queue ([§4](#4-persistence-and-data)) |

### 5.1 Routes

Any other request returns `404`. Versioning is set in `src/app.setup.ts`, which `main.ts` and the tests both call ([ADR 0006](../../../decisions/0006-version-in-the-url-declared-by-each-controller.md)).

| Route | Purpose | Answers |
|---|---|---|
| `POST /events`, `POST /v1/events` | Accept one event, one controller for both | `202`, `400`, `413`, `503` |
| `GET /v1/livez` | Liveness, checks no dependency ([ADR 0005](../../../decisions/0005-separate-liveness-from-readiness.md)) | `200` |
| `GET /v1/healthz` | Readiness, pings MongoDB. The Compose health check of `api` calls it | `200`, `503` |
| `GET /v1/events/stats` | State of the queue ([§5.8](#58-operations-routes)) | `200` |
| `POST /v1/events/:id/retry` | Retry a failed event ([§5.8](#58-operations-routes)) | `202`, `404`, `409` |

Fields, rules and response table of the event routes are in the [README](../../../../README.md#events), and examples of all routes in the [README](../../../../README.md#api).

### 5.2 Accepting an event

1. `ValidationPipe` checks the body; an invalid or unknown field gets `400` ([ADR 0007](../../../decisions/0007-refuse-input-instead-of-changing-it.md)).
2. `IngestService` computes the identity of the event and stores it.
3. The answer is `202` with the `id`, only after the write was confirmed in the journal ([ADR 0004](../../../decisions/0004-acknowledge-events-after-durable-write.md)). If it cannot be confirmed, `503`.
4. A repeat gets `202` with the same `id`: the repository inserts, and on error 11000 it adds 1 to `duplicates` and waits for that update before answering ([ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md), rules for senders in the [README](../../../../README.md#duplicates)).

### 5.3 Taking events (the worker)

A worker starts with the application (`onApplicationBootstrap`) and runs a loop ([ADR 0013](../../../decisions/0013-queue-in-mongodb-worker-in-the-app.md), [ADR 0014](../../../decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md)).

1. When fewer than `WORKER_CONCURRENCY` events are running, it asks `EventSelector` for the next one.
2. The selector first looks for an abandoned event or a due retry ([§5.5](#55-lease-and-recovery)).
3. Otherwise it uses a list of up to 100 ready patients (free, with a pending event that waited `ORDERING_WINDOW_MS`), one by one, as a hint.
4. For each, `EventQueue` takes the patient's earliest pending event (`ts`, then `_id`) with one atomic `findOneAndUpdate` that sets `processing`, `startedAt` and the lease. A duplicate key error from the unique index means the patient is busy, and the next patient is tried.
5. With nothing ready, the worker waits `WORKER_POLL_INTERVAL_MS`. A failure to take an event is logged and the loop goes on.

`EventProcessor` then makes the call, cancelled after `EXTERNAL_SYSTEM_TIMEOUT_MS`, and records the result. It never rejects: a failed call or a failed recording is logged with the event id and the error name and code ([ADR 0008](../../../decisions/0008-keep-clinical-data-out-of-logs-and-errors.md)) and goes to `FailureHandler` ([§5.6](#56-failures-and-retry)).

### 5.4 Event states

```mermaid
stateDiagram-v2
    [*] --> pending: stored, 202 sent
    pending --> processing: taken if the patient has no event processing (unique index) and one event waited the window
    processing --> processed: external system answered, outcome and outOfOrder saved
    processing --> processing: worker died, or the call failed with attempts left: lease expires when the retry is due, taken again, attempts + 1
    processing --> failed: the call failed at MAX_ATTEMPTS, or the event was taken too many times
    failed --> pending: POST /v1/events/:id/retry
```

| State | Meaning | Holds its patient |
|---|---|---|
| `pending` | Stored, waiting | No |
| `processing` | Taken by a worker, or waiting for its retry time | Yes |
| `processed` | The answer is saved | No |
| `failed` | Every attempt failed | Yes, until a retry |

### 5.5 Lease and recovery

Before looking for pending events, the selector asks `EventRecovery` for an event in `processing` whose lease expired and takes it over in one atomic update that replaces the lease ([ADR 0015](../../../decisions/0015-call-at-least-once-record-the-outcome-once.md)). The status never leaves `processing`, so the patient stays busy and its order holds. `LEASE_DURATION_MS` must be longer than the call timeout, which `validateEnvironment` checks. The result is written only with the current token:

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

### 5.6 Failures and retry

A failed call, a timeout or a result that cannot be recorded goes to `FailureHandler` ([ADR 0016](../../../decisions/0016-retry-then-hold-the-patient-of-a-failed-event.md)).

| Case | What happens |
|---|---|
| Attempts left | `lastError` gets the error name and `leaseExpiresAt` the time of the next attempt. The event stays `processing`, its patient stays busy and the same recovery takes it again when it is due |
| Wait between attempts | Starts at `RETRY_DELAY_MS`, doubles each attempt and stops at 5 minutes |
| `MAX_ATTEMPTS` reached | The event becomes `failed`. The unique index covers `failed`, so the patient's later events wait for a retry |
| Event taken more than `MAX_ATTEMPTS` times (workers that died) | Marked `failed` without calling the external system |

### 5.7 Shutdown

The worker stops taking events (`onModuleDestroy`) and, in `beforeApplicationShutdown`, waits up to 10 s for the running ones, so their writes still have a connection (Mongoose closes in `onApplicationShutdown`). What is still running is left to its lease.

### 5.8 Operations routes

| Route | Behaviour |
|---|---|
| `GET /v1/events/stats` | Counts of `pending`, `processing` and `failed`, and the age of the oldest pending event. `processed` is not counted because the count would outgrow the 1 s limit |
| `POST /v1/events/:id/retry` | Puts a `failed` event back to `pending` with no attempts: `202`; `404` if the event is unknown, `409` if it is not `failed` |

Neither maps a database failure: the answer is Nest's default `500`, not `503`, and Nest logs the whole error ([§6](#6-security)).

### 5.9 Limits of processing

| Limit | Record |
|---|---|
| At most 12 events per minute per patient (5 s per call, one at a time) | [ADR 0014](../../../decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md) |
| A patient's earliest pending event is taken only once one of its pending events has waited 2 s (the ordering window) | [ADR 0014](../../../decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md) |
| A late event is flagged `outOfOrder` but does not correct what was processed | [ADR 0014](../../../decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md) |
| The external call happens at least once, so it may repeat; the outcome is recorded once | [ADR 0015](../../../decisions/0015-call-at-least-once-record-the-outcome-once.md) |

## 6. Security

| Topic | How it is today |
|---|---|
| Authentication and authorization | Out of scope |
| Operations routes | No authentication: anyone who can reach the API can read the counts and requeue a failed event. They carry no patient data, and this is not acceptable outside local execution |
| Clinical data | Events are clinical data and are kept out of logs and error answers ([ADR 0008](../../../decisions/0008-keep-clinical-data-out-of-logs-and-errors.md)). The logs of the background processing identify the event by its `id` ([ADR 0019](../../../decisions/0019-log-the-event-id-in-background-processing.md)) |
| Unhandled errors | An error that no code catches, as on the operations routes, is logged whole by Nest's default handler, message included. Those queries carry no event content, but the rule of ADR 0008 is not enforced there |
| Request size | Bodies are limited to 100 kB, the Express default |
| Container | The process runs as the non-root `node` user ([§8](#8-deploy-and-environments)) |
| Configuration | Environment variables, validated at startup: `PORT`, `MONGODB_URI`, `WORKER_CONCURRENCY`, `WORKER_POLL_INTERVAL_MS`, `EXTERNAL_SYSTEM_DELAY_MS`, `ORDERING_WINDOW_MS`, `LEASE_DURATION_MS`, `EXTERNAL_SYSTEM_TIMEOUT_MS`, `RETRY_DELAY_MS`, `MAX_ATTEMPTS`, `EXTERNAL_SYSTEM_FAILURE_RATE`. Defaults and meaning in the [README](../../../../README.md#configuration). `.env` is git-ignored and `.env.example` has local values |
| Database | The `mongo` container in Compose has no authentication and is published only on `127.0.0.1:27017`, so it is reachable from the local machine only. That is acceptable for local execution and is not a setup for any shared environment |

## 7. Testing

### 7.1 Commands

| Command | Runs | Needs |
|---|---|---|
| `npm test` | 182 tests with mocks, including the specs of the demonstration in `scripts/demo/`. Spec files sit next to the code (`*.spec.ts`) and are excluded from the build | Nothing |
| `npm run test:e2e` | 31 tests of duplicates, processing, ordering, recovery and failures, with the shared setup in `e2e-harness.ts` ([ADR 0011](../../../decisions/0011-test-duplicates-against-a-real-mongodb.md)) | The Compose `mongo` |
| `npm run build`, `npm run lint`, `npm run typecheck` | Compile; lint and module boundaries; types of `src/` and `scripts/` without building | Nothing |
| `npm run demo` | A check of the whole system under load ([§7.4](#74-demonstration)) | Docker, Node.js 24 |

Why mocks, and what they leave unproven: [ADR 0009](../../../decisions/0009-test-with-mocks.md); how the real database is used: [ADR 0011](../../../decisions/0011-test-duplicates-against-a-real-mongodb.md); which behaviour needs it: [ADR 0020](../../../decisions/0020-test-against-mongodb-what-depends-on-it.md).

### 7.2 Specs with mocks

Route tests call the application over HTTP. The repository, the model and the external system are mocked and return or throw.

| Spec | Covers |
|---|---|
| `src/modules/health/health.controller.spec.ts` | `GET /v1/livez` returns `200` while the mocked ping is down, without calling it; `GET /v1/healthz` returns `200` when the ping is up and `503` when it is down. `MongooseHealthIndicator` is mocked |
| `src/modules/events/ingestion/event-identity.spec.ts` | The identity is a SHA-256 hex digest. It is the same when only the key order, the time zone or the notation of `ts` differ. It differs for any other change, including digits of `ts` below the millisecond and the order of an array. Deeply nested data does not throw |
| `src/modules/events/ingestion/events.controller.spec.ts` | `202` with the `id` (a 64-character hash) on both addresses; the same `id` for the same event sent again and another `id` for another event; `data` stored untouched; each reason for `400` and nothing stored; the answer does not echo the values sent; `503` when storing fails; the failure log has no `patientId` or `data` |
| `src/modules/events/processing/event-worker.spec.ts` | At most `WORKER_CONCURRENCY` events at once; the next event is taken without waiting for the first; the poll wait when nothing is pending; a running event is awaited at shutdown up to the limit; the loop survives a database error and a failing event, and logs only names and codes; it stops at shutdown while waiting for events or for a slot |
| `src/modules/events/storage/event-recovery.spec.ts`, `event-results.spec.ts` | An expired lease is taken over with a new token and one more attempt; a result is recorded only with the current token and `false` is returned when the lease was lost |
| `src/modules/events/processing/event-selector.spec.ts` | An expired lease is tried before pending events; the ready patients are used one by one before searching again; every take checks again in the database; a busy patient is skipped; one search per call |
| `src/modules/events/processing/failure-handler.spec.ts`, `retry-delay.spec.ts` | The wait doubles up to 5 minutes; a retry is scheduled while attempts are left and `failed` after the last; an event taken too many times is failed without a call; only the error name is saved; a lost lease is warned and not overwritten; a failing write does not reject |
| `src/modules/events/storage/event-failures.spec.ts`, `event-requeue.spec.ts`, `event-statistics.spec.ts` | Retry and `failed` only with the current token; requeue resets attempts and error and answers `requeued`, `not-failed` or `not-found`; the counts use the chosen indexes and `processed` is not counted |
| `src/modules/events/operations/operations.controller.spec.ts`, `operations.service.spec.ts` | `200`, `202`, `404` and `409`; the routes exist only under `/v1`; the answer has no patient data |
| `src/modules/events/storage/event-queue.spec.ts` | A take of a busy patient (duplicate key error) answers `null`; the earliest event is taken even when only a newer one waited; other errors are thrown |
| `src/modules/events/processing/out-of-order.spec.ts` | An event is out of order only after a newer one of the patient; ties are broken by `_id` |
| `src/modules/events/processing/event-processor.spec.ts` | The out-of-order flag is saved with the outcome; the event is sent with its id and the answer is recorded; a failed call or failed recording does not reject; the log has the id, the error name and code, and nothing else |
| `src/infrastructure/config/environment.spec.ts` | Defaults, conversion of numbers, a message that never prints an invalid value, and a lease that is not longer than the call timeout is refused |
| `src/infrastructure/external-system/simulated-external-system.spec.ts` | Answers only after the configured delay, and rejects when cancelled |

### 7.3 Specs with a real MongoDB

They are in `src/modules/events/e2e/` (excluded from the build), use a database of their own per run, dropped at the end, and read `E2E_MONGODB_URL` (default `mongodb://127.0.0.1:27017`).

| Spec | Covers |
|---|---|
| `failure-handling.e2e-spec.ts` | With a small `RETRY_DELAY_MS` and `MAX_ATTEMPTS`: a temporary failure ends `processed` after a retry; a permanent one ends `failed` with only the error name, the patient's later events wait and another patient goes on; `retry` puts it back and the patient's events run in order; `404` and `409`. The full 20-minute schedule with default waits was not run |
| `crash-recovery.e2e-spec.ts` | An abandoned event is processed with `attempts: 2`; a valid lease is not taken; a worker that lost its lease cannot record (removing the token from the filter makes this fail); two instances racing for an abandoned event call the system once; a later event does not pass an abandoned one; closing the application leaves nothing in `processing` |
| `patient-ordering.e2e-spec.ts` | With a small `ORDERING_WINDOW_MS`: shuffled events of a patient run in `ts` order; three instances never run two events of a patient together; other patients run while one has a backlog; a late event is processed and flagged; a tie of `ts` is broken by `_id`; the earliest event goes first when only a newer one waited |
| `event-processing.e2e-spec.ts` | With a fake external system: the five indexes of [§4.3](#43-indexes) exist once the application is up; an event goes from `pending` to `processed` with `outcome`, `startedAt` and `processedAt`; a send is answered fast while every slot is busy; two instances on one database call the external system once per event. Not covered by any automated test: the 1000-events-in-60-s run (measured by hand, in [ADR 0013](../../../decisions/0013-queue-in-mongodb-worker-in-the-app.md)) |
| `duplicate-events.e2e-spec.ts` | 50 simultaneous sends give 50 `202`, one `id`, one document and `duplicates: 49`; the first arrival is left untouched by a repeat; a different notation of the same event is one document; a different `patientId`, `type`, `ts`, `data` or array order, or a difference below the millisecond, gives separate documents. The failure of the `duplicates` update is not covered |

### 7.4 Demonstration

`npm run demo` is not a test suite. It runs `scripts/demo/` on the host, in the Compose project `ingest-demo` (`docker-compose.demo.yml`: MongoDB in memory and two instances of the API, on ports 3101, 3102 and 27117).

| Step | What it does |
|---|---|
| Load | Sends events from 200 patients at 1,000 per minute, repeating and reordering some |
| Crash | Kills one instance with `SIGKILL` under load |
| Verification | Waits for the queue to empty and compares the database with what the sender knows: one document per event, all processed, no two events of a patient at the same time, the late events flagged, events recovered after the crash |
| End | A failed check makes the command exit with code 1. The environment is removed in every case unless `--keep` is given |

`traffic-plan.spec.ts` and `verification.spec.ts` test the plan and the checks with `npm test`. The [README](../../../../README.md#see-it-hold-up) has a run and its options.

## 8. Deploy and Environments

Only local execution exists; there is no pipeline and no other environment.

| Piece | How it is |
|---|---|
| `Dockerfile` | Two stages on `node:24-alpine`. The build stage runs `npm ci` and `npm run build`. The runtime stage runs `npm ci --omit=dev`, copies `dist/`, switches to the `node` user and starts `node dist/main.js` directly, without npm in between |
| `docker-compose.yml`, `api` | Built from the `Dockerfile`, port `3000:3000`, `init: true` so that the container exits promptly on `SIGTERM`, `stop_grace_period: 15s` (longer than the 10 s drain) and `restart: unless-stopped`, `MONGODB_URI=mongodb://mongo:27017/ingest`. `depends_on` waits for `mongo` to be healthy. Health check in [§8.1](#81-health-check-and-restart) |
| `docker-compose.yml`, `mongo` | `mongo:8.0`, standalone, port published on `127.0.0.1:27017` only, data in the named volume `mongo-data`, health check that pings the server through `mongosh`: every 30 s after startup and every 2 s during the 30 s start period (5 s timeout, 10 retries). `docker compose down -v` also deletes the volume |
| `docker-compose.demo.yml` | Environment of `npm run demo`: project `ingest-demo`, a standalone file (so it does not merge with the ports of `docker-compose.yml`), the image built once by `api-1` and reused by `api-2`, MongoDB with `tmpfs` as data. Removed by the demonstration itself |
| `.dockerignore` | Excludes dependencies, build output, coverage, `.env`, `.git`, `.github/`, `.claude/`, `docs/`, Markdown, `scripts/` and the Docker files from the build context |
| Run without Docker | `docker compose up -d mongo`, copy `.env.example` to `.env`, then `npm ci` and `npm run start:dev`, on Node 24 ([README](../../../../README.md#run-it)) |

### 8.1 Health check and restart

| Aspect | Behaviour |
|---|---|
| Check of `api` | busybox `wget` on `/v1/healthz`: every 30 s after startup and every 2 s during the 30 s start period, 5 s timeout, 3 retries |
| Observed by hand | `docker compose up --build --wait` returns when both containers are healthy; with MongoDB stopped the API container becomes `unhealthy` and is not restarted |
| Delay to `unhealthy` | After startup it can take about 90 s (3 retries at 30 s), while the route itself answers `503` at once |
| `SIGTERM` | The shutdown hooks of `src/app.setup.ts` let the worker finish running events ([§5.7](#57-shutdown)), then the application closes the MongoDB connection |
| Restart | `restart: unless-stopped` restarts a process that died inside the container, but not a container stopped by hand, including `docker kill` ([ADR 0015](../../../decisions/0015-call-at-least-once-record-the-outcome-once.md)) |

## 9. Open Items

- **Clocks.** The lease uses each machine's clock, so machines must agree within a few seconds. Out-of-memory kills and a host reboot were not tested. Is a clock check needed before a shared environment?
- **Throughput per patient.** One event at a time at 5 s per call is 12 events per minute per patient, and more instances do not help. Group the events of a patient in one call to the external system? See [ADR 0014](../../../decisions/0014-process-one-event-at-a-time-per-patient-in-ts-order.md).
- **Deeply nested `data`.** `data` nested about 250 levels deep is refused by MongoDB and answered with `503`, so the sender would retry forever, although `400` would be right. 150 levels are accepted. Should the depth be limited with a `400`?
- **Failure of the `duplicates` update.** The path where that update fails and should lead to `503` is not covered by any check. See [ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md).
- **Out-of-order events downstream.** An `outOfOrder` event does not correct what was processed. Is a flag enough, or must the external system be told to correct?
- **Operations routes.** `GET /v1/events/stats` and `POST /v1/events/:id/retry` have no authentication. Which one protects them before a shared environment?
- **Database failure on the operations routes.** It answers `500` and Nest logs the whole error, while the event routes answer `503` and log only name and code. Map it to `503` with the same logging?
- **Retention and growth.** At 1,000 events per minute the collection grows by about 1.44 million events per day, and nothing deletes processed events. Archive or delete them after a period, and shard by patient later?
- **Untested failure modes.** The full retry schedule with the default waits (about 20 minutes), out-of-memory kills and a host reboot were not run. Are they worth a longer test?
- **Retry of many failed events.** After an outage longer than about 20 minutes each blocked patient needs one `retry` of its failed event. Is a retry of all failed events needed?
- **Size of the statistics.** The count of pending events takes about 100 ms per 160,000 and would pass the 1 s limit near a million. Keep a counter, or accept the limit?
