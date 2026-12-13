# Code Style

## Readable, step by step

Give each step a named intermediate variable instead of nesting calls. From `ingestion/event-identity.ts`:

```ts
const instantInMilliseconds = Date.parse(event.ts);
const digitsBelowMillisecond = getDigitsBelowMillisecond(event.ts);
```

The same applies to conditions (`hasAttemptsLeft`, `wasRecorded`, `leaseOutlastsTimeout`) and to Mongoose filters and updates (`stillLeased`, `markAsProcessed`). The cost is more lines.

A public method reads as a list of steps and delegates each to a small private method (`EventSelector.takeNext`, `EventWorker.runLoop`).

## Naming

| Element | Convention | Example |
|---|---|---|
| File | kebab-case; a suffix for Nest and test roles (`.module`, `.controller`, `.service`, `.repository`, `.dto`, `.schema`, `.spec`, `.e2e-spec`) | `events.controller.ts`, `event-queue.ts` |
| Class, type, interface | PascalCase | `FailureHandler`, `TakenEvent` |
| Module-level constant | `SCREAMING_SNAKE_CASE` | `PATIENTS_PER_SEARCH` |
| Duration | The unit in the name | `LEASE_DURATION_MS`, `timeoutInMilliseconds` |
| Boolean | A question (`is`, `has`, `was`, `should`) | `isDuplicateKeyError`, `wasScheduled` |

Formatting is Prettier's (`npm run format`): single quotes, trailing commas.

## Comments and TSDoc

- Comments are few and say what the code cannot show: why `minimize: false`, why a `hint`, why a write is awaited.
- No ADR references in code.
- TSDoc documents exported functions, classes with a role that is not obvious and public methods, with `@param`, `@returns` and `@throws` when they add something.

**Where the code does not fully keep this:** many private helpers, the route handlers (`create`, `getStats`, `retry`), `bootstrap` in `main.ts` and a few classes (`EventsRepository`, `IngestService`, the DTO) have no TSDoc.

## Configuration

A new variable:

1. Add it to `EnvironmentVariables` in `src/infrastructure/config/environment.ts`, with its validators and default. A rule between two variables goes in `validateEnvironment`.
2. Add it to `.env.example` and to the table in the [README](../../../../../README.md#configuration).
3. Read it once, in the constructor, with `config.getOrThrow<number>('NAME')`, into a `private readonly` field.

A value that no one needs to change stays a named constant next to its use (`SHUTDOWN_DRAIN_LIMIT_MS`, `LONGEST_DELAY_MS`).

## Small pure functions

A rule with no input or output of its own is a function in its own file, tested without mocks of Nest: `retry-delay.ts`, `out-of-order.ts`, `lease.ts`.
