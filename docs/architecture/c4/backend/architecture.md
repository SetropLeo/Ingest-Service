# Area: Backend

> Deep architecture of the only area of the Ingest Service. Part of [01-overview.md](../../../01-overview.md). Decisions behind it: [ADRs](../../../decisions/README.md).

**State of this document.** Today the backend connects to MongoDB and does nothing else: no application modules, no routes, no tests, no schema. It runs in Docker with a MongoDB container. What is not built yet is marked as planned, or sits in [§9](#9-open-items) as an open question.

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
| TypeScript | 6 (`^6.0.2`) | `@nestjs/cli` 12 depends on TypeScript `~6.0.2`, so 7 is not an option for the build today | One major behind the latest. See the type-aware lint note below |
| ES modules | `"type": "module"`, `module: nodenext` | Standard JavaScript module system; the project was scaffolded with it | Relative imports need the `.js` suffix, as in `src/main.ts` |
| oxlint | 1.x, with `--type-aware` through `oxlint-tsgolint` | Fast, and type-aware rules such as `no-floating-promises` catch unawaited promises | Type-aware rule coverage is documented as incomplete, and `oxlint-tsgolint` follows TypeScript 7 rules while the build uses 6 ([oxc docs](https://oxc.rs/docs/guide/usage/linter/type-aware.html)). The two can disagree |
| Prettier | 3 (`singleQuote`, `trailingComma: all`) | Removes formatting discussion | `npm run format` only writes; there is no check mode in a script, and it covers `src/**/*.ts` only |

Other settings: `experimentalDecorators` and `emitDecoratorMetadata` are on because NestJS dependency injection needs them. Lint runs on `src/` only.

## 3. Modules / Internal Organization

Rules are in [ADR 0001](../../../decisions/0001-modular-monolith-infrastructure-and-modules.md). In short: `src/infrastructure/` is technology, one Nest module each; `src/modules/` is behaviour; dependencies go only from `modules/` to `infrastructure/`; imports are explicit; only configuration is global; `AppModule` composes.

**Today:** `src/main.ts` creates the application from `AppModule`, enables shutdown hooks and listens on `PORT` (default `3000`). `AppModule` imports `ConfigModule` (global) and `DatabaseModule`. `src/infrastructure/database/` exists. `src/modules/` does not; it is created with the first application module.

Solid lines exist now; dashed lines and dashed boxes are planned, not implemented.

```mermaid
flowchart TD
    Main[main.ts] --> App[AppModule]
    App --> Config[ConfigModule, global]
    App --> Db[infrastructure/database: DatabaseModule]
    App -.->|composes| Mods[src/modules/]
    Mods -.->|imports| Db
    Db --> Mongo[[MongoDB]]

    classDef planned stroke-dasharray: 5 5
    class Mods planned
```

## 4. Persistence and Data

`DatabaseModule` opens the connection with `MongooseModule.forRootAsync`, reading `MONGODB_URI`. That is all: no schema, collection or index exists, and nothing is stored. Write concern is not set explicitly ([ADR 0003](../../../decisions/0003-mongodb-standalone-without-replica-set.md)). A missing `MONGODB_URI` stops startup at once with a message naming the variable. An empty one is rejected by the driver as an invalid connection string, after the library's retries (25 s measured).

If MongoDB is unreachable at startup, the application retries with the library's default settings and exits with code 1 after about 5 minutes (313 s measured with an unresolvable host). It does not listen on its port meanwhile, and the retry log showed neither the URI nor the password in that test. The retry limit is the library default, not a project decision.

## 5. Communication with Other Areas

The backend is the only area, so there is no area-to-area communication. External senders will call it over HTTP, but it exposes no routes yet, so any request returns `404`. It calls no external system.

## 6. Security

Authentication and authorization are out of scope. The container process runs as the non-root `node` user ([§8](#8-deploy-and-environments)). Configuration comes from environment variables (`PORT`, `MONGODB_URI`); `.env` is git-ignored and `.env.example` has local values. The `mongo` container in Compose has no authentication and is published only on `127.0.0.1:27017`, so it is reachable from the local machine only. That is acceptable for local execution and is not a setup for any shared environment.

## 7. Testing

There are no tests, no test runner and no test script. The checks that exist today are `npm run build` and `npm run lint`.

## 8. Deploy and Environments

Only local execution exists; there is no pipeline and no other environment.

| Piece | How it is today |
|---|---|
| `Dockerfile` | Two stages on `node:24-alpine`. The build stage runs `npm ci` and `npm run build`. The runtime stage runs `npm ci --omit=dev`, copies `dist/`, switches to the `node` user and starts `node dist/main.js` directly, without npm in between |
| `docker-compose.yml`, `api` | Built from the `Dockerfile`, port `3000:3000`, `init: true` so that the container exits promptly on `SIGTERM`, `MONGODB_URI=mongodb://mongo:27017/ingest`. `depends_on` waits for `mongo` to be healthy |
| `docker-compose.yml`, `mongo` | `mongo:8.0`, standalone, port published on `127.0.0.1:27017` only, data in the named volume `mongo-data`, health check that pings the server through `mongosh` every 5 s (10 retries, 10 s start period) |
| `.dockerignore` | Excludes dependencies, build output, Markdown, `docs/`, `.claude/` and Docker files from the build context |
| Run without Docker | `docker compose up -d mongo`, copy `.env.example` to `.env`, then `npm ci` and `npm run start:dev`, on Node 24 ([README](../../../../README.md)) |

Nest shutdown hooks are enabled in `main.ts`, so on `SIGTERM` the application closes the MongoDB connection before exiting. `docker compose down -v` also deletes the data volume.

## 9. Open Items

- **Queue for accepted events.** Keep the queue in MongoDB (one write accepts and enqueues, but workers must poll) or use a dedicated broker (scales further, but adds a component and a loss window between its write and the database write)?
- **What makes two events the same?** The payload (`patientId`, `type`, `data`, `ts`) has no identifier. Hash of its content (a retry with a changed `ts` looks new), or a key supplied by the sender (the payload has none today)?
- **Late events.** If an event arrives after a newer one of the same patient was processed, wait a short window before processing, or process it anyway and mark it out of order?
- **Failed events.** Does a permanently failed event block that patient's next events (protects the sequence) or are they skipped (keeps availability, may give a wrong state)?
- **Logging.** May `data` and `patientId`, which are clinical data, appear in logs, or only an internal event id?
- **Type-aware lint versus TypeScript 6.** `oxlint-tsgolint` follows TypeScript 7 rules. Unverified: whether it handles this project's `experimentalDecorators` and `emitDecoratorMetadata` settings without false results. Check with the first decorated code, and decide whether to keep `--type-aware` if it does not.
