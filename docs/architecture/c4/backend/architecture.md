# Area: Backend

> Deep architecture of the only area of the Ingest Service. Part of [01-overview.md](../../../01-overview.md). Decisions behind it: [ADRs](../../../decisions/README.md).

**State of this document.** Today the backend is an empty NestJS application: no modules, no routes, no tests and no database. It runs in Docker. Everything else here is marked *decided, not implemented* or sits in [§9](#9-open-items) as an open question.

## 1. Purpose and Scope

The backend accepts patient events from external systems over HTTP, processes them and stores the result in MongoDB. It is the whole service: there is no other area, no user interface and no authentication ([01-overview.md §3](../../../01-overview.md#3-roles-and-permissions)).

Nothing of this behaviour exists yet. The design of ingestion (what an event is, how duplicates, order and failures are handled) is not decided; the questions are in [§9](#9-open-items).

## 2. Technology Stack

| Choice | Version in use | Why | Real trade-off |
|---|---|---|---|
| Node.js | 24 ([ADR 0002](../../../decisions/0002-use-nodejs-24.md)) | Longer support than 22, more mature than 26 | In Maintenance LTS, so fixes only; must move before 2028-04-30 |
| NestJS with the Express adapter | `@nestjs/*` 12 (`@nestjs/platform-express`) | Required framework. Express is the generator's default adapter | Dependency injection and decorators add ceremony for a small service. Express was not compared with Fastify |
| TypeScript | 6 (`^6.0.2`) | `@nestjs/cli` 12 depends on TypeScript `~6.0.2`, so 7 is not an option for the build today | One major behind the latest. See the type-aware lint note below |
| ES modules | `"type": "module"`, `module: nodenext` | Standard JavaScript module system; the project was scaffolded with it | Relative imports need the `.js` suffix, as in `src/main.ts` |
| oxlint | 1.x, with `--type-aware` through `oxlint-tsgolint` | Fast, and type-aware rules such as `no-floating-promises` catch unawaited promises | Type-aware rule coverage is documented as incomplete, and `oxlint-tsgolint` follows TypeScript 7 rules while the build uses 6 ([oxc docs](https://oxc.rs/docs/guide/usage/linter/type-aware.html)). The two can disagree |
| Prettier | 3 (`singleQuote`, `trailingComma: all`) | Removes formatting discussion | `npm run format` only writes; there is no check mode in a script, and it covers `src/**/*.ts` only |

Other settings: `experimentalDecorators` and `emitDecoratorMetadata` are on because NestJS dependency injection needs them. Lint runs on `src/` only.

## 3. Modules / Internal Organization

Rules are in [ADR 0001](../../../decisions/0001-modular-monolith-infrastructure-and-modules.md). In short: `src/infrastructure/` is technology, one Nest module each; `src/modules/` is behaviour; dependencies go only from `modules/` to `infrastructure/`; imports are explicit; only configuration is global; `AppModule` composes.

**Today:** `src/main.ts` creates the application from `AppModule` and listens on `PORT` (default `3000`). `AppModule` is empty. Neither `src/infrastructure/` nor `src/modules/` exists; each is created with its first module.

Solid lines exist now; dashed lines and dashed boxes are planned, not implemented.

```mermaid
flowchart TD
    Main[main.ts] --> App[AppModule, empty]
    App -.->|composes| Mods[src/modules/]
    App -.->|composes| Infra[src/infrastructure/]
    Mods -.->|imports| Infra
    Infra -.-> Mongo[[MongoDB, not set up yet]]

    classDef planned stroke-dasharray: 5 5
    class Mods,Infra,Mongo planned
```

## 4. Persistence and Data

Nothing is persisted and there is no database in the repository. The service is meant to store its results in MongoDB, but nothing of that is set up or designed yet.

## 5. Communication with Other Areas

The backend is the only area, so there is no area-to-area communication. External senders will call it over HTTP, but it exposes no routes yet, so any request returns `404`. It calls no external system.

## 6. Security

Authentication and authorization are out of scope. The container process runs as the non-root `node` user ([§8](#8-deploy-and-environments)). There are no secrets and no environment configuration yet apart from `PORT`.

## 7. Testing

There are no tests, no test runner and no test script. The checks that exist today are `npm run build` and `npm run lint`.

## 8. Deploy and Environments

Only local execution exists; there is no pipeline and no other environment.

| Piece | How it is today |
|---|---|
| `Dockerfile` | Two stages on `node:24-alpine`. The build stage runs `npm ci` and `npm run build`. The runtime stage runs `npm ci --omit=dev`, copies `dist/`, switches to the `node` user and starts `node dist/main.js` directly, without npm in between |
| `docker-compose.yml` | One service, `api`, built from the `Dockerfile`, port `3000:3000`, `init: true` so that the container exits promptly on `SIGTERM`. No database, volume, environment variable or health check |
| `.dockerignore` | Excludes dependencies, build output, Markdown, `docs/`, `.claude/` and Docker files from the build context |
| Run without Docker | `npm ci` then `npm run start:dev`, on Node 24 ([README](../../../../README.md)) |

The application does not enable Nest shutdown hooks yet, since it holds no resource that needs closing.

## 9. Open Items

- **Queue for accepted events.** Keep the queue in MongoDB (one write accepts and enqueues, but workers must poll) or use a dedicated broker (scales further, but adds a component and a loss window between its write and the database write)?
- **What makes two events the same?** The payload (`patientId`, `type`, `data`, `ts`) has no identifier. Hash of its content (a retry with a changed `ts` looks new), or a key supplied by the sender (the payload has none today)?
- **Late events.** If an event arrives after a newer one of the same patient was processed, wait a short window before processing, or process it anyway and mark it out of order?
- **Failed events.** Does a permanently failed event block that patient's next events (protects the sequence) or are they skipped (keeps availability, may give a wrong state)?
- **Logging.** May `data` and `patientId`, which are clinical data, appear in logs, or only an internal event id?
- **Type-aware lint versus TypeScript 6.** `oxlint-tsgolint` follows TypeScript 7 rules. Unverified: whether it handles this project's `experimentalDecorators` and `emitDecoratorMetadata` settings without false results. Check with the first decorated code, and decide whether to keep `--type-aware` if it does not.
