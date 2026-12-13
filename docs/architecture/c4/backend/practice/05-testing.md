# Testing

What each spec covers is in [architecture.md §7](../architecture.md#7-testing).

## Which kind

The criterion is [ADR 0020](../../../../decisions/0020-test-against-mongodb-what-depends-on-it.md).

| The behaviour... | Test |
|---|---|
| Is logic, routing or an error path | `*.spec.ts` next to the file, with mocks (`npm test`) |
| Depends on MongoDB itself: a unique index, concurrent updates, order across instances, recovery | `*.e2e-spec.ts` in `src/modules/events/e2e/` (`npm run test:e2e`) |

## With mocks

- A route test builds a testing module with the controller and service, replaces the storage class with `useValue`, calls `configureApp` and uses Supertest, so the real pipe and versioning run.
- A class without HTTP is built with `new`, with `vi.fn()` objects for its dependencies and a fake `ConfigService` with `getOrThrow`.
- Time-based logic uses `vi.useFakeTimers()`. The timers of `node:timers/promises` are not covered by them, so the simulated external system is tested with real timers.
- Where a log matters, spy on `Logger` and assert that no clinical value appears.

The casts `as unknown as` keep the mocks short, and also let a mock drift from the real signature without the compiler noticing.

## With a real MongoDB

- Start with `createHarness(environment, replacements)` from `e2e-harness.ts`: a database of its own, as many application instances as needed, dropped at the end.
- Shorten the waits through environment variables, and replace the external system with a fake that can be held or made to fail.
- Wait for background work with `vi.waitFor` and `WAIT`, not with a fixed sleep.
- Check that the test can fail: break the guarantee once (for example, make the index not unique) and see it go red.

These tests need `docker compose up -d mongo` and nothing runs them automatically, because there is no continuous integration yet.
