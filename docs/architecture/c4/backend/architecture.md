# Area: Backend

> Deep architecture of the only area of the Ingest Service. Part of [01-overview.md](../../../01-overview.md). Decisions behind it: [ADRs](../../../decisions/README.md).

**State of this document.** Today the backend accepts events and stores them in MongoDB, and exposes `GET /v1/livez` and `GET /v1/healthz`. Stored events are not processed, duplicates are not detected, and there is no index. Tests use mocks, no database. It runs in Docker with a MongoDB container. What is not built yet is marked as planned, or sits in [§9](#9-open-items) as an open question.

## 1. Purpose and Scope

The backend accepts patient events from external systems over HTTP, processes them and stores the result in MongoDB. It is the whole service: there is no other area, no user interface and no authentication ([01-overview.md §3](../../../01-overview.md#3-roles-and-permissions)).

Only acceptance and storage exist today ([§5](#5-communication-with-other-areas)). Processing is not built, and the design of duplicates, order and failures is not decided; the questions are in [§9](#9-open-items).

## 2. Technology Stack

| Choice | Version in use | Why | Real trade-off |
|---|---|---|---|
| Node.js | 24 ([ADR 0002](../../../decisions/0002-use-nodejs-24.md)) | Longer support than 22, more mature than 26 | In Maintenance LTS, so fixes only; must move before 2028-04-30 |
| NestJS with the Express adapter | `@nestjs/*` 12 (`@nestjs/platform-express`) | Required framework. Express is the generator's default adapter | Dependency injection and decorators add ceremony for a small service. Express was not compared with Fastify |
| `@nestjs/config` | 12 | Loads environment variables and an optional `.env` file; global, the one global module the project allows ([ADR 0001](../../../decisions/0001-modular-monolith-infrastructure-and-modules.md)) | There is no central validation: the only required variable, `MONGODB_URI`, is read with `getOrThrow` in the database module, which rejects a missing value but not an empty one |
| MongoDB with `@nestjs/mongoose` and Mongoose | `mongo:8.0` ([ADR 0003](../../../decisions/0003-mongodb-standalone-without-replica-set.md)); `@nestjs/mongoose` 12, `mongoose` 9 | The Nest-supported way to connect and inject models | Mongoose is an object mapper on top of the MongoDB driver: schemas and middleware help, but they add a layer and hide driver details. Using the driver directly was not compared |
| `class-validator` and `class-transformer` | 0.15 and 0.5 | The validation Nest's `ValidationPipe` uses: the event is checked against a class with decorators, and the pipe needs both packages | Rules live in decorators, so a rule that the decorators cannot express (a date that exists, with a time zone) needs two combined. The pipe removes some keys from `data` (see [§4](#4-persistence-and-data)) |
| `@nestjs/terminus` | 12 | Health check with a ready-made MongoDB (Mongoose) ping indicator | One more dependency, used by a single route (`healthz`) |
| Vitest and Supertest | Vitest 4, Supertest 7 | Vitest is the runner the NestJS 12 generator uses; Supertest calls the HTTP server in-process. Mocked tests need no Docker or database | A mock does not prove that the real database behaves as assumed (see [§7](#7-testing)) |
| TypeScript | 6 (`^6.0.2`) | `@nestjs/cli` 12 depends on TypeScript `~6.0.2`, so 7 is not an option for the build today | One major behind the latest. See the type-aware lint note below |
| ES modules | `"type": "module"`, `module: nodenext` | Standard JavaScript module system; the project was scaffolded with it | Relative imports need the `.js` suffix, as in `src/main.ts` |
| oxlint | 1.x, with `--type-aware` through `oxlint-tsgolint` | Fast, and type-aware rules such as `no-floating-promises` catch unawaited promises | Type-aware rule coverage is documented as incomplete, and `oxlint-tsgolint` follows TypeScript 7 rules while the build uses 6 ([oxc docs](https://oxc.rs/docs/guide/usage/linter/type-aware.html)). The two can disagree. Checked on the decorated event code: lint passes and no false result was seen, but that is one module, not proof |
| Prettier | 3 (`singleQuote`, `trailingComma: all`) | Removes formatting discussion | `npm run format` only writes; there is no check mode in a script, and it covers `src/**/*.ts` only |

Other settings: `experimentalDecorators` and `emitDecoratorMetadata` are on because NestJS dependency injection needs them. Lint and format cover `src/` only, which includes the spec files.

## 3. Modules / Internal Organization

Rules are in [ADR 0001](../../../decisions/0001-modular-monolith-infrastructure-and-modules.md). In short: `src/infrastructure/` is technology, one Nest module each; `src/modules/` is behaviour; dependencies go only from `modules/` to `infrastructure/`; imports are explicit; only configuration is global; `AppModule` composes.

**Today:** `src/main.ts` creates the application from `AppModule`, applies `configureApp` from `src/app.setup.ts` (URI versioning and shutdown hooks, shared with the tests) and listens on `PORT` (default `3000`). `configureApp` also installs the global `ValidationPipe`. `AppModule` imports `ConfigModule` (global), `HealthModule` and `IngestModule`. Both modules import `DatabaseModule` explicitly. `src/infrastructure/database/`, `src/modules/health/` and `src/modules/ingest/` exist.

`src/modules/ingest/` has one responsibility per file: `events.controller.ts` receives and answers, `ingest.service.ts` converts the event and turns a storage failure into `503`, `events.repository.ts` is the only file that knows Mongoose, `dto/create-event.dto.ts` holds the validation rules and `schemas/event.schema.ts` the stored shape.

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

`DatabaseModule` opens the connection with `MongooseModule.forRootAsync`, reading `MONGODB_URI`. It sets the write concern and the time limits described in [ADR 0004](../../../decisions/0004-acknowledge-events-after-durable-write.md): `w: majority` with `journal: true`, `bufferCommands: false`, and 1 s each for server selection, connection and socket.

**Collection `events`**, one document per accepted event, no version key:

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | Created by MongoDB. Its string form is the `id` returned to the sender |
| `patientId` | string | As sent |
| `type` | string | As sent |
| `data` | object | As sent, including `{}` and keys with `$` or `.` |
| `ts` | date | The sender's time, converted from RFC 3339 |
| `receivedAt` | date | The server's time when the event was accepted |

The schema sets `minimize: false`. Without it Mongoose drops empty objects when saving, so `data: {}` or a nested `{}` would be stored without them and without warning. There is no index yet. Indexes and the `status` of an event belong to later steps.

Known limits of what is stored:

- `ts` is kept in milliseconds. A finer precision in the request is truncated. This matters when two events of one patient differ by less than a millisecond.
- Keys named `__proto__` and `constructor` inside `data` are removed by Nest's `ValidationPipe` before the code sees them. There is no option to turn this off, so such an event is stored without those keys.

A missing `MONGODB_URI` stops startup at once with a message naming the variable. An empty one is rejected by the driver as an invalid connection string, after the library's retries (25 s measured).

If MongoDB is unreachable at startup, the application retries and exits with code 1 after about 34 s, measured with an unresolvable host and the 1 s limits above. Before those limits were set it took about 5 minutes (313 s). It does not listen on its port meanwhile.

## 5. Communication with Other Areas

The backend is the only area, so there is no area-to-area communication. External senders call it over HTTP. The routes are `POST /events`, `POST /v1/events`, `GET /v1/livez` and `GET /v1/healthz`; any other request returns `404`. It calls no external system.

**Event endpoint.** `POST /events` accepts one event and answers `202` with its `id` only after the write was confirmed in the journal ([ADR 0004](../../../decisions/0004-acknowledge-events-after-durable-write.md)). It is served on two addresses: `/events` because the required contract has no version, and `/v1/events` because the project convention puts a version in every URL (see Versioning below). Both are the same controller, declared with the versions `1` and neutral. Trade-off: two addresses for one operation, and callers may use either. The fields, rules and response table (`202`, `400`, `413`, `503`) are in the [README](../../../../README.md#events) and are not repeated here. Unknown fields are refused, because ignoring them would drop information silently, and a `ts` without a time zone is refused, because it would be read in the server's zone and could change the order of events.

`GET /v1/livez` is liveness: it answers `200` while the process runs and checks no dependency, because restarting the API does not fix an unavailable database. `GET /v1/healthz` is readiness: it pings MongoDB with a 2 s timeout and returns `200` when it answers, `503` otherwise. Observed manually on the running Compose stack, not by the tests: `503` at once when MongoDB is stopped, and after the 2 s timeout when it is frozen; it returns to `200` by itself within about 10 s of MongoDB coming back. The body contains no connection string. The Compose health check of `api` calls `/v1/healthz`. Nothing calls `/v1/livez` yet; it is there for an orchestrator.

Versioning: Nest's URI versioning is enabled in `src/app.setup.ts`, which `main.ts` and the tests both call, so the tests exercise the real routes. Each controller declares its version explicitly; there is no default version, so `/healthz` without a version returns `404`. The events controller is the exception by choice, as described above. Trade-off: the version is part of every URL, so changing it changes the address for callers.

## 6. Security

Authentication and authorization are out of scope. The container process runs as the non-root `node` user ([§8](#8-deploy-and-environments)). Configuration comes from environment variables (`PORT`, `MONGODB_URI`); `.env` is git-ignored and `.env.example` has local values. The `mongo` container in Compose has no authentication and is published only on `127.0.0.1:27017`, so it is reachable from the local machine only. That is acceptable for local execution and is not a setup for any shared environment.

Events are clinical data. Logs must not contain `patientId` or `data`. When storing fails, the service logs only the error name and code, because driver and Mongoose messages can include document values. A `400` answer names the invalid fields and never repeats the values sent. Request bodies are limited to 100 kB, the Express default.

## 7. Testing

`npm test` runs Vitest. Spec files sit next to the code (`*.spec.ts`) and are excluded from the build. Tests call the routes over HTTP and need no Docker or database. They run in about a second (27 tests).

| Spec | Covers |
|---|---|
| `src/modules/health/health.controller.spec.ts` | `GET /v1/livez` returns `200` while the mocked ping is down, without calling it; `GET /v1/healthz` returns `200` when the ping is up and `503` when it is down. `MongooseHealthIndicator` is mocked |
| `src/modules/ingest/events.controller.spec.ts` | `202` with the `id` on both addresses; `data` stored untouched; each reason for `400` and nothing stored; the answer does not echo the values sent; `503` when storing fails; the failure log has no `patientId` or `data` |

In the event tests the repository is mocked and returns an id or throws. Limit: a mock does not prove that the real connection, the write concern, the time limits or the stored document behave as assumed. Those were checked by hand against a real MongoDB in Docker, and the measurements are in [ADR 0004](../../../decisions/0004-acknowledge-events-after-durable-write.md): events survive a `SIGKILL` of MongoDB, `503` within seconds with MongoDB stopped or frozen. The ping and the health routes were also checked by hand ([§5](#5-communication-with-other-areas)). Nothing in the repository repeats these checks. The other checks are `npm run build` and `npm run lint`.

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
- **Tests against a real MongoDB.** Unique indexes and concurrent updates cannot be demonstrated with mocks. When deduplication is built, do those few tests run against a real MongoDB (needs Docker, slower), or are they left out and the risk documented?
- **What makes two events the same?** The payload (`patientId`, `type`, `data`, `ts`) has no identifier. Hash of its content (a retry with a changed `ts` looks new), or a key supplied by the sender (the payload has none today)?
- **Late events.** If an event arrives after a newer one of the same patient was processed, wait a short window before processing, or process it anyway and mark it out of order?
- **Failed events.** Does a permanently failed event block that patient's next events (protects the sequence) or are they skipped (keeps availability, may give a wrong state)?
