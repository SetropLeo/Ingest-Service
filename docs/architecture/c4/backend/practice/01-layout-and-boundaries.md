# Layout and Boundaries

The rules and why they exist are in [architecture.md §3](../architecture.md#3-modules--internal-organization). This file is how to apply them.

## Where new code goes

| You are adding... | It goes to... |
|---|---|
| Something about a technology (a connection, a client, logging, configuration) | `src/infrastructure/<technology>/` |
| Code that two modules both need | `src/infrastructure/`, as long as it holds no business rule. A module never imports another. Add a Nest module there only if there is a provider to inject ([ADR 0017](../../../../decisions/0017-nest-module-only-where-there-is-a-provider.md)) |
| Behaviour of events | A folder of `src/modules/events/`. `events` is one module: do not split receiving from processing |
| A new business subject | A new module in `src/modules/`, composed by `AppModule` only |
| A health route | `src/modules/health/`, which stays a module |

Inside `events`, choose the folder by responsibility:

| Folder | Put here |
|---|---|
| `ingestion/` | What happens between the request and the stored event |
| `processing/` | What the worker does with a stored event |
| `operations/` | Routes for the people who run the service ([ADR 0018](../../../../decisions/0018-keep-operations-inside-the-events-module.md)) |
| `storage/` | Every query, the schema and the indexes. Nothing else imports Mongoose models |

## Imports

- Relative imports end in `.js`, as ES modules require.
- A module lists what it uses in its `imports`; no `@Global()` module of our own.
- A provider with more than one possible implementation is an abstract class used as the injection token, as `ExternalSystem`:

```ts
providers: [{ provide: ExternalSystem, useClass: SimulatedExternalSystem }],
exports: [ExternalSystem],
```

`npm run lint` fails on a module importing a module, on `infrastructure/` importing a module and on a folder importing `ingestion/`, `processing/` or `operations/`. It does not see a dynamic `import()`: the e2e harness uses one to load `AppModule` after setting the environment, which is test setup and not a pattern to copy into `src/`.

## Trade-off

One `events` module keeps the rules of the event in one place, but it will grow, and running the worker apart from the API needs a split first ([ADR 0012](../../../../decisions/0012-one-module-per-business-subject.md)).
