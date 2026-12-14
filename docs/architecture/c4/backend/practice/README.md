# Practice Guide — Backend

How to write code inside the [architecture](../architecture.md): only what that document does not say. It describes this repository's code; if the two disagree, the architecture document wins.

## Where new code goes

The rules are in [architecture.md §3](../architecture.md#3-modules--internal-organization).

| You are adding | It goes to |
|---|---|
| Configuration | `src/config/` |
| The database connection | `src/database/` |
| A client of another system | `src/integrations/<system>/` |
| A helper with no business rule, used in several places | `src/common/` |
| A route of events, and what it does | `events.controller.ts` and `events.service.ts` in `src/modules/events/`, the body in `dto/` |
| What the worker does | `src/modules/events/processing/` |
| A query | `src/modules/events/repositories/` |
| A field or an index | `src/modules/events/schemas/` |
| A new business subject | A new feature module in `src/modules/`, composed by `AppModule` |

- A module lists what it uses in `imports`; no `@Global()` module of our own.
- A provider with more than one possible implementation is an abstract class used as the token, as `ExternalSystem`.
- The e2e harness uses a dynamic `import()` to set the environment before loading `AppModule`. Do not copy it into application code.

## Style

- **Named steps.** Give each step a named variable instead of nesting calls, also for conditions (`hasAttemptsLeft`, `leaseOutlastsTimeout`) and Mongoose filters and updates (`markAsProcessed`).
- A public method reads as a list of steps and delegates each to a small private method (`EventSelector.takeNext`).
- A rule with no input or output of its own is a pure function in its own file, tested without Nest (`retry-delay.ts`, `out-of-order.ts`).

| Element | Convention | Example |
|---|---|---|
| File | kebab-case, with a role suffix (`.module`, `.controller`, `.service`, `.repository`, `.dto`, `.schema`, `.spec`, `.e2e-spec`) | `events.controller.ts` |
| Class, type | PascalCase | `FailureHandler` |
| Constant | `SCREAMING_SNAKE_CASE` | `PATIENTS_PER_SEARCH` |
| Duration | Unit in the name | `LEASE_DURATION_MS` |
| Boolean | A question (`is`, `has`, `was`) | `wasScheduled` |

- Comments are few and say what the code cannot (why `minimize: false`, why a `hint`). No ADR references.
- TSDoc documents exported functions, classes whose role is not obvious and public methods. Not fully kept: many private helpers, the route handlers, `bootstrap` and a few classes (`EventsRepository`, `EventsService`, the DTO) have none.

## Configuration

1. Add the variable to `EnvironmentVariables` in `src/config/environment.ts`, with validators and default. A rule between two variables goes in `validateEnvironment`.
2. Add it to `.env.example` and to the [README](../../../../../README.md#configuration).
3. Read it once, in the constructor, with `config.getOrThrow<number>('NAME')`.

A value nobody needs to change stays a named constant next to its use.

## Persistence

- The service and `processing/` never see a model: they call `EventsRepository`, `EventQueue` or `EventResults`.
- Change state with one guarded update: put the expected state in the filter and check what matched. Never read, decide and then write. Each operation touches one document.

```ts
const stillLeased = this.stillLeased(eventId, leaseToken);
const result = await this.model.updateOne(stillLeased, markAsProcessed);

return result.matchedCount === 1;
```

- Every write of a worker filters by `leaseToken`.
- A method returns what happened (`boolean`, `null`, `'requeued' | 'not-failed' | 'not-found'`) and throws only when MongoDB does not answer or confirm.
- A unique index is the guarantee: catch error 11000 with `isDuplicateKeyError` and rethrow the rest.
- Declare an index in `schemas/event.schema.ts` with a name and a comment, and assert it in `test/event-processing.e2e-spec.ts`. Changing its options needs a new name, or the application does not start on an existing database; the old index is not dropped.
- Operations are cut at 1 s, so each query needs an index. Add a `hint` where MongoDB does not choose it. Read with `select` and `lean` when only values are needed.

## Errors and logging

| Case | How |
|---|---|
| Invalid input | Decorators on the DTO; do not validate again in the service |
| Storage failed while accepting | Catch, log, throw `ServiceUnavailableException` with a fixed message |
| Business outcome (unknown event, not failed) | The repository returns a value; the service turns it into `NotFoundException` or `ConflictException` |
| Background work | No path may reject: catch everything (`EventProcessor`, `FailureHandler`, the loop of `EventWorker`) |

One Nest `Logger` per class; describe an error with `describeError`, never its message; store only `getErrorName`. What may be logged: [ADR 0005](../../../../decisions/0005-keep-clinical-data-out-of-logs.md). The retry route has no error handling: do not copy it, follow the event route.

## Testing

Which kind of test: [architecture.md §7](../architecture.md#7-testing).

With mocks:

- A route test builds a testing module with the controller and service, replaces the repository classes with `useValue`, calls `configureApp` and uses Supertest, so the real pipe runs.
- A class without HTTP is built with `new`, with `vi.fn()` objects and a fake `ConfigService`.
- Use `vi.useFakeTimers()` for time. It does not cover `node:timers/promises`, so the simulated system is tested with real timers.
- Where a log matters, spy on `Logger` and assert that no clinical value appears.
- The `as unknown as` casts keep mocks short, and let a mock drift from the real signature unnoticed.

With a real MongoDB:

- Start with `createHarness(environment, replacements)` from `test/e2e-harness.ts`.
- Shorten waits through environment variables; replace the external system with a fake that can be held or made to fail.
- Wait with `vi.waitFor` and `WAIT`, not with a fixed sleep.
- Check that the test can fail: break the guarantee once and see it go red.

## Open Items

- Should TSDoc also be required on private helpers and route handlers?
