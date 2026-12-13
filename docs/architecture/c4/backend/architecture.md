# Area: Backend

> Deep architecture of the only area of the Ingest Service. Part of [01-overview.md](../../../01-overview.md). Decisions behind it: [ADRs](../../../decisions/README.md).

**State of this document.** Today the backend accepts events and stores them in MongoDB, and exposes `GET /v1/livez` and `GET /v1/healthz`. Stored events are not processed. An event is identified by its content and a repeat is stored once ([ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md)). The only index is the one on `_id`. `npm test` uses mocks, no database; the duplicate tests use a real MongoDB. It runs in Docker with a MongoDB container. What is not built yet is marked as planned, or sits in [§9](#9-open-items) as an open question.

## 1. Purpose and Scope

The backend accepts patient events from external systems over HTTP, processes them and stores the result in MongoDB. It is the whole service: there is no other area, no user interface and no authentication ([01-overview.md §3](../../../01-overview.md#3-roles-and-permissions)).

Only acceptance and storage exist today ([§5](#5-communication-with-other-areas)). Processing is not built, and the design of order and failures is not decided; the questions are in [§9](#9-open-items).

## 2. Technology Stack

| Choice | Version in use | Why | Real trade-off |
|---|---|---|---|
| Node.js | 24 ([ADR 0002](../../../decisions/0002-use-nodejs-24.md)) | Longer support than 22, more mature than 26 | In Maintenance LTS, so fixes only; must move before 2028-04-30 |
| NestJS with the Express adapter | `@nestjs/*` 12 (`@nestjs/platform-express`) | Required framework. Express is the generator's default adapter | Dependency injection and decorators add ceremony for a small service. Express was not compared with Fastify |
| `@nestjs/config` | 12 | Loads environment variables and an optional `.env` file; global, the one global module the project allows ([ADR 0001](../../../decisions/0001-modular-monolith-infrastructure-and-modules.md)) | There is no central validation: the only required variable, `MONGODB_URI`, is read with `getOrThrow` in the database module, which rejects a missing value but not an empty one |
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

Rules are in [ADR 0001](../../../decisions/0001-modular-monolith-infrastructure-and-modules.md). In short: `src/infrastructure/` is technology, one Nest module each; `src/modules/` is behaviour; dependencies go only from `modules/` to `infrastructure/`; imports are explicit; only configuration is global; `AppModule` composes.

**Today:** `src/main.ts` creates the application from `AppModule`, applies `configureApp` from `src/app.setup.ts` (URI versioning and shutdown hooks, shared with the tests) and listens on `PORT` (default `3000`). `configureApp` also installs the global `ValidationPipe`. `AppModule` imports `ConfigModule` (global), `HealthModule` and `IngestModule`. Both modules import `DatabaseModule` explicitly. `src/infrastructure/database/`, `src/modules/health/` and `src/modules/ingest/` exist.

`src/modules/ingest/` has one folder per responsibility, with `ingest.module.ts` at the root. Unit specs sit next to the file they test.

| Folder | Responsibility |
|---|---|
| `controllers/` | Receives the request and answers. No rules |
| `dto/` | Validation rules of the request |
| `services/` | Converts the request into an event, asks for storage and turns a storage failure into `503` |
| `identity/` | Derives the identity of an event from its content |
| `repositories/` | The only folder that talks to MongoDB. Stores an event once and counts repeats |
| `schemas/` | The stored shape |
| `e2e/` | Tests of the module against a real MongoDB |

```mermaid
flowchart TD
    Main[main.ts] --> App[AppModule]
    App --> Config[ConfigModule, global]
    App --> Health[modules/health: HealthModule]
    App --> Ingest[modules/ingest: IngestModule]
    Health -->|imports| Db[infrastructure/database: DatabaseModule]
    Ingest -->|imports| Db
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

The schema sets `minimize: false` ([ADR 0007](../../../decisions/0007-refuse-input-instead-of-changing-it.md)). The only index is the unique one MongoDB keeps on `_id`; it is what refuses a second copy of an event. Other indexes and the `status` of an event belong to later steps. Documents stored before the deduplication step have an ObjectId as `_id`.

Three exceptions to "stored as sent":

- `ts` is kept in milliseconds ([ADR 0007](../../../decisions/0007-refuse-input-instead-of-changing-it.md)). The identity of an event still uses the digits below the millisecond.
- The keys `__proto__` and `constructor` are removed from `data` by NestJS ([ADR 0007](../../../decisions/0007-refuse-input-instead-of-changing-it.md)).
- JSON numbers beyond the safe precision of JavaScript are rounded when the body is parsed, for example `12345678901234567890` becomes `12345678901234567000` ([ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md)).

A missing `MONGODB_URI` stops startup at once with a message naming the variable. An empty one is rejected by the driver as an invalid connection string, after the library's retries (25 s measured).

If MongoDB is unreachable at startup, the application retries and exits with code 1 after about 34 s, measured with an unresolvable host and the 1 s limits above. Before those limits were set it took about 5 minutes (313 s). It does not listen on its port meanwhile.

## 5. Communication with Other Areas

The backend is the only area, so there is no area-to-area communication. External senders call it over HTTP. The routes are `POST /events`, `POST /v1/events`, `GET /v1/livez` and `GET /v1/healthz`; any other request returns `404`. It calls no external system.

**Event endpoint.** `POST /events` accepts one event and answers `202` with its `id` only after the write was confirmed in the journal ([ADR 0004](../../../decisions/0004-acknowledge-events-after-durable-write.md)). It is served on `/events` and `/v1/events` by one controller ([ADR 0006](../../../decisions/0006-version-in-the-url-declared-by-each-controller.md)). A repeat of an event gets `202` with the same `id`: the repository inserts, and on error 11000 it adds 1 to `duplicates` and waits for that update before answering ([ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md)). The fields, rules and response table (`202`, `400`, `413`, `503`) are in the [README](../../../../README.md#events), and the rules for duplicates are in the [README](../../../../README.md#duplicates); the refusal rules are in [ADR 0007](../../../decisions/0007-refuse-input-instead-of-changing-it.md).

`GET /v1/livez` and `GET /v1/healthz` are liveness and readiness ([ADR 0005](../../../decisions/0005-separate-liveness-from-readiness.md)). The Compose health check of `api` calls `/v1/healthz`.

Versioning is set in `src/app.setup.ts`, which `main.ts` and the tests both call ([ADR 0006](../../../decisions/0006-version-in-the-url-declared-by-each-controller.md)).

## 6. Security

Authentication and authorization are out of scope. The container process runs as the non-root `node` user ([§8](#8-deploy-and-environments)). Configuration comes from environment variables (`PORT`, `MONGODB_URI`); `.env` is git-ignored and `.env.example` has local values. The `mongo` container in Compose has no authentication and is published only on `127.0.0.1:27017`, so it is reachable from the local machine only. That is acceptable for local execution and is not a setup for any shared environment.

Events are clinical data and are kept out of logs and error answers ([ADR 0008](../../../decisions/0008-keep-clinical-data-out-of-logs-and-errors.md)). Request bodies are limited to 100 kB, the Express default.

## 7. Testing

`npm test` runs Vitest. Spec files sit next to the code (`*.spec.ts`) and are excluded from the build. Tests call the routes over HTTP and need no Docker or database. They run in about a second (48 tests). `npm run test:e2e` is separate and runs the duplicate tests against a real MongoDB ([ADR 0011](../../../decisions/0011-test-duplicates-against-a-real-mongodb.md)).

| Spec | Covers |
|---|---|
| `src/modules/health/health.controller.spec.ts` | `GET /v1/livez` returns `200` while the mocked ping is down, without calling it; `GET /v1/healthz` returns `200` when the ping is up and `503` when it is down. `MongooseHealthIndicator` is mocked |
| `src/modules/ingest/identity/event-identity.spec.ts` | The identity is a SHA-256 hex digest. It is the same when only the key order, the time zone or the notation of `ts` differ. It differs for any other change, including digits of `ts` below the millisecond and the order of an array. Deeply nested data does not throw |
| `src/modules/ingest/controllers/events.controller.spec.ts` | `202` with the `id` (a 64-character hash) on both addresses; the same `id` for the same event sent again and another `id` for another event; `data` stored untouched; each reason for `400` and nothing stored; the answer does not echo the values sent; `503` when storing fails; the failure log has no `patientId` or `data` |

In the event tests the repository is mocked and returns or throws.

`npm run test:e2e` runs `src/modules/ingest/e2e/duplicate-events.e2e-spec.ts` (excluded from the build) against a real MongoDB. It needs the Compose `mongo`, uses a database of its own per run, dropped at the end, and reads `E2E_MONGODB_URL` (default `mongodb://127.0.0.1:27017`).

| Spec | Covers |
|---|---|
| `src/modules/ingest/e2e/duplicate-events.e2e-spec.ts` | 50 simultaneous sends give 50 `202`, one `id`, one document and `duplicates: 49`; the first arrival is left untouched by a repeat; a different notation of the same event is one document; a different `patientId`, `type`, `ts`, `data` or array order, or a difference below the millisecond, gives separate documents. The failure of the `duplicates` update is not covered |

Why mocks elsewhere, and what they leave unproven: [ADR 0009](../../../decisions/0009-test-with-mocks.md); why duplicates are the exception: [ADR 0011](../../../decisions/0011-test-duplicates-against-a-real-mongodb.md). The other checks are `npm run build` and `npm run lint`.

## 8. Deploy and Environments

Only local execution exists; there is no pipeline and no other environment.

| Piece | How it is today |
|---|---|
| `Dockerfile` | Two stages on `node:24-alpine`. The build stage runs `npm ci` and `npm run build`. The runtime stage runs `npm ci --omit=dev`, copies `dist/`, switches to the `node` user and starts `node dist/main.js` directly, without npm in between |
| `docker-compose.yml`, `api` | Built from the `Dockerfile`, port `3000:3000`, `init: true` so that the container exits promptly on `SIGTERM`, `MONGODB_URI=mongodb://mongo:27017/ingest`. `depends_on` waits for `mongo` to be healthy. Health check through busybox `wget` on `/v1/healthz`: every 30 s after startup and every 2 s during the 30 s start period, 5 s timeout, 3 retries. Observed manually: `docker compose up --build --wait` returns when both containers are healthy; with MongoDB stopped the API container becomes `unhealthy` and is not restarted. Consequence of the interval: after startup it can take about 90 s (3 retries at 30 s) to be marked `unhealthy`, while the route itself answers `503` at once |
| `docker-compose.yml`, `mongo` | `mongo:8.0`, standalone, port published on `127.0.0.1:27017` only, data in the named volume `mongo-data`, health check that pings the server through `mongosh`: every 30 s after startup and every 2 s during the 30 s start period (5 s timeout, 10 retries) |
| `.dockerignore` | Excludes dependencies, build output, Markdown, `docs/`, `.claude/` and Docker files from the build context |
| Run without Docker | `docker compose up -d mongo`, copy `.env.example` to `.env`, then `npm ci` and `npm run start:dev`, on Node 24 ([README](../../../../README.md)) |

Nest shutdown hooks are enabled in `src/app.setup.ts`, so on `SIGTERM` the application closes the MongoDB connection before exiting. `docker compose down -v` also deletes the data volume.

## 9. Open Items

- **Queue for accepted events.** Keep the queue in MongoDB (one write accepts and enqueues, but workers must poll) or use a dedicated broker (scales further, but adds a component and a loss window between its write and the database write)?
- **Ordering tests.** When ordering is built, do its tests run against a real MongoDB (needs Docker, slower), or are they left out and the risk documented? See [ADR 0009](../../../decisions/0009-test-with-mocks.md) and [ADR 0011](../../../decisions/0011-test-duplicates-against-a-real-mongodb.md).
- **Deeply nested `data`.** `data` nested about 250 levels deep is refused by MongoDB and answered with `503`, so the sender would retry forever, although `400` would be right. 150 levels are accepted. Should the depth be limited with a `400`?
- **Failure of the `duplicates` update.** The path where that update fails and should lead to `503` is not covered by any check. See [ADR 0010](../../../decisions/0010-identify-an-event-by-its-content.md).
- **Late events.** If an event arrives after a newer one of the same patient was processed, wait a short window before processing, or process it anyway and mark it out of order?
- **Failed events.** Does a permanently failed event block that patient's next events (protects the sequence) or are they skipped (keeps availability, may give a wrong state)?
