# Area: Backend

> Deep architecture of the only area of the Ingest Service. Part of [01-overview.md](../../../01-overview.md). Decisions behind it: [ADRs](../../../decisions/README.md).

**State of this document.** Today the backend connects to MongoDB and exposes two routes, `GET /v1/livez` and `GET /v1/healthz`. It stores nothing: no schema, collection or index. Tests use mocks, no database. It runs in Docker with a MongoDB container. What is not built yet is marked as planned, or sits in [§9](#9-open-items) as an open question.

## 1. Purpose and Scope

The backend accepts patient events from external systems over HTTP, processes them and stores the result in MongoDB. It is the whole service: there is no other area, no user interface and no authentication ([01-overview.md §3](../../../01-overview.md#3-roles-and-permissions)).

Nothing of this behaviour exists yet. The design of ingestion (what an event is, how duplicates, order and failures are handled) is not decided; the questions are in [§9](#9-open-items).

## 2. Technology Stack

| Choice | Version in use | Why | Real trade-off |
|---|---|---|---|
| Node.js | 24 ([ADR 0002](../../../decisions/0002-use-nodejs-24.md)) | Longer support than 22, more mature than 26 | In Maintenance LTS, so fixes only; must move before 2028-04-30 |
| NestJS with the Express adapter | `@nestjs/*` 12 (`@nestjs/platform-express`) | Required framework. Express is the generator's default adapter | Dependency injection and decorators add ceremony for a small service. Express was not compared with Fastify |
| `@nestjs/config` | 12 | Loads environment variables and an optional `.env` file; global, the one global module the project allows ([ADR 0001](../../../decisions/0001-modular-monolith-infrastructure-and-modules.md)) | There is no central validation: the only required variable, `MONGODB_URI`, is read with `getOrThrow` in the database module, which rejects a missing value but not an empty one |
| MongoDB with `@nestjs/mongoose` and Mongoose | `mongo:8.0` ([ADR 0003](../../../decisions/0003-mongodb-standalone-without-replica-set.md)); `@nestjs/mongoose` 12, `mongoose` 9 | The Nest-supported way to connect and inject models | Mongoose is an object mapper on top of the MongoDB driver: schemas and middleware help, but they add a layer and hide driver details. Using the driver directly was not compared |
| `@nestjs/terminus` | 12 | Health check with a ready-made MongoDB (Mongoose) ping indicator | One more dependency, used by a single route (`healthz`) |
| Vitest and Supertest | Vitest 4, Supertest 7 | Vitest is the runner the NestJS 12 generator uses; Supertest calls the HTTP server in-process. Mocked tests need no Docker or database | A mock does not prove that the real database behaves as assumed (see [§7](#7-testing)) |
| TypeScript | 6 (`^6.0.2`) | `@nestjs/cli` 12 depends on TypeScript `~6.0.2`, so 7 is not an option for the build today | One major behind the latest. See the type-aware lint note below |
| ES modules | `"type": "module"`, `module: nodenext` | Standard JavaScript module system; the project was scaffolded with it | Relative imports need the `.js` suffix, as in `src/main.ts` |
| oxlint | 1.x, with `--type-aware` through `oxlint-tsgolint` | Fast, and type-aware rules such as `no-floating-promises` catch unawaited promises | Type-aware rule coverage is documented as incomplete, and `oxlint-tsgolint` follows TypeScript 7 rules while the build uses 6 ([oxc docs](https://oxc.rs/docs/guide/usage/linter/type-aware.html)). The two can disagree |
| Prettier | 3 (`singleQuote`, `trailingComma: all`) | Removes formatting discussion | `npm run format` only writes; there is no check mode in a script, and it covers `src/**/*.ts` only |

Other settings: `experimentalDecorators` and `emitDecoratorMetadata` are on because NestJS dependency injection needs them. Lint and format cover `src/` only, which includes the spec files.

## 3. Modules / Internal Organization

Rules are in [ADR 0001](../../../decisions/0001-modular-monolith-infrastructure-and-modules.md). In short: `src/infrastructure/` is technology, one Nest module each; `src/modules/` is behaviour; dependencies go only from `modules/` to `infrastructure/`; imports are explicit; only configuration is global; `AppModule` composes.

**Today:** `src/main.ts` creates the application from `AppModule`, applies `configureApp` from `src/app.setup.ts` (URI versioning and shutdown hooks, shared with the tests) and listens on `PORT` (default `3000`). `AppModule` imports `ConfigModule` (global) and `HealthModule` only. `HealthModule` imports `DatabaseModule` explicitly. `src/infrastructure/database/` and `src/modules/health/` exist.

```mermaid
flowchart TD
    Main[main.ts] --> App[AppModule]
    App --> Config[ConfigModule, global]
    App --> Health[modules/health: HealthModule]
    Health -->|imports| Db[infrastructure/database: DatabaseModule]
    Db --> Mongo[[MongoDB]]
```

## 4. Persistence and Data

`DatabaseModule` opens the connection with `MongooseModule.forRootAsync`, reading `MONGODB_URI`. That is all: no schema, collection or index exists, and nothing is stored. Write concern is not set explicitly ([ADR 0003](../../../decisions/0003-mongodb-standalone-without-replica-set.md)). A missing `MONGODB_URI` stops startup at once with a message naming the variable. An empty one is rejected by the driver as an invalid connection string, after the library's retries (25 s measured).

If MongoDB is unreachable at startup, the application retries with the library's default settings and exits with code 1 after about 5 minutes (313 s measured with an unresolvable host). It does not listen on its port meanwhile, and the retry log showed neither the URI nor the password in that test. The retry limit is the library default, not a project decision.

## 5. Communication with Other Areas

The backend is the only area, so there is no area-to-area communication. External senders will call it over HTTP. The only routes are `GET /v1/livez` and `GET /v1/healthz`; any other request returns `404`. It calls no external system.

`GET /v1/livez` is liveness: it answers `200` while the process runs and checks no dependency, because restarting the API does not fix an unavailable database. `GET /v1/healthz` is readiness: it pings MongoDB with a 2 s timeout and returns `200` when it answers, `503` otherwise. Observed manually on the running Compose stack, not by the tests: `503` at once when MongoDB is stopped, and after the 2 s timeout when it is frozen; it returns to `200` by itself within about 10 s of MongoDB coming back. The body contains no connection string. The Compose health check of `api` calls `/v1/healthz`. Nothing calls `/v1/livez` yet; it is there for an orchestrator.

Versioning: Nest's URI versioning is enabled in `src/app.setup.ts`, which `main.ts` and the health test both call, so the test exercises the real route. Each controller declares its version explicitly; there is no default version, so `/healthz` without a version returns `404`. Trade-off: the version is part of every URL, so changing it changes the address for callers.

## 6. Security

Authentication and authorization are out of scope. The container process runs as the non-root `node` user ([§8](#8-deploy-and-environments)). Configuration comes from environment variables (`PORT`, `MONGODB_URI`); `.env` is git-ignored and `.env.example` has local values. The `mongo` container in Compose has no authentication and is published only on `127.0.0.1:27017`, so it is reachable from the local machine only. That is acceptable for local execution and is not a setup for any shared environment.

## 7. Testing

`npm test` runs Vitest. Spec files sit next to the code (`*.spec.ts`) and are excluded from the build. The three current tests in `src/modules/health/health.controller.spec.ts` call the routes over HTTP on a module whose `MongooseHealthIndicator` is mocked: `GET /v1/livez` returns `200` while the mocked ping is down, without calling it; `GET /v1/healthz` returns `200` when the ping is up and `503` when it is down. They need no Docker or database and run in under a second. Limit: a mock does not prove that the real ping, the connection or any database behaviour works; that was checked manually only ([§5](#5-communication-with-other-areas)). The other checks are `npm run build` and `npm run lint`.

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
- **Event endpoint version.** The required ingestion endpoint is `POST /events`, without a version. Serve it on both `/events` and `/v1/events`, or on only one of them? Decide when ingestion is built.
- **What makes two events the same?** The payload (`patientId`, `type`, `data`, `ts`) has no identifier. Hash of its content (a retry with a changed `ts` looks new), or a key supplied by the sender (the payload has none today)?
- **Late events.** If an event arrives after a newer one of the same patient was processed, wait a short window before processing, or process it anyway and mark it out of order?
- **Failed events.** Does a permanently failed event block that patient's next events (protects the sequence) or are they skipped (keeps availability, may give a wrong state)?
- **Logging.** May `data` and `patientId`, which are clinical data, appear in logs, or only an internal event id?
- **Type-aware lint versus TypeScript 6.** `oxlint-tsgolint` follows TypeScript 7 rules. Unverified: whether it handles this project's `experimentalDecorators` and `emitDecoratorMetadata` settings without false results. Check with the first decorated code, and decide whether to keep `--type-aware` if it does not.
