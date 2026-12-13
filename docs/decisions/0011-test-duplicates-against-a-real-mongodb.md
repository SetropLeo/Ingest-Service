# 0011 — Test duplicates against a real MongoDB

> Status: Accepted · Date: 2026-12-13

## Context

[ADR 0009](0009-test-with-mocks.md) decided that tests use mocks, without a real database. It also left open whether the tests of deduplication would use a real MongoDB. Duplicate handling ([ADR 0010](0010-identify-an-event-by-its-content.md)) depends on two things a mock cannot prove: that MongoDB refuses a second document with the same `_id`, and that simultaneous sends end in one document. This ADR changes ADR 0009 in part: it answers that open item for deduplication.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| The Compose MongoDB, with a database of its own per run (chosen) | Real behaviour. No new dependency, since `mongo` already exists in Compose | Needs Docker, and a command run by hand |
| Mocks only, with manual checks | `npm test` stays fast and runs anywhere | Nothing in the repository repeats the check. A change can break deduplication with no failing test |
| Real MongoDB through Testcontainers | Starts its own container, so no state is shared | A new dependency. Needs Docker and is slower |
| In-memory server (`mongodb-memory-server`) | No Docker | It runs a real `mongod` binary that it downloads, so it needs network on the first run |

## Decision

Duplicate handling is tested against a real MongoDB with `npm run test:e2e`. Everything else, and `npm test`, stays mocked as in ADR 0009.

How it runs:

- `npm run test:e2e` is a separate command. It needs the Compose `mongo` (`docker compose up -d mongo`).
- Each run creates a database of its own and drops it at the end. It never uses `ingest`.
- The address comes from `E2E_MONGODB_URL`, default `mongodb://127.0.0.1:27017`.
- If MongoDB is not reachable, the run fails with an error that says so. It does not skip.
- The e2e spec files (`*.e2e-spec.ts`) are excluded from the build and from `npm test`.

## Consequences

- The unique `_id` and the simultaneous sends are now checked by a test: 50 simultaneous sends give one document and `duplicates: 49`.
- The e2e tests need Docker, are slower than `npm test`, and must be run separately. There is no continuous integration yet, so nothing runs them automatically.
- Write concern, time limits and the health routes are still checked only by hand, as in ADR 0009.
- The failure of the `duplicates` update is not covered ([ADR 0010](0010-identify-an-event-by-its-content.md)).

## Open Items

- Whether the tests of ordering, when it is built, will also run against a real MongoDB.
