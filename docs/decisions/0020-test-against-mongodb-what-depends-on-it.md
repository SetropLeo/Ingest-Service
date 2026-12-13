# 0020 — Test against a real MongoDB whatever depends on MongoDB itself

> Status: Accepted · Date: 2026-12-13

## Context

[ADR 0009](0009-test-with-mocks.md) chose mocks. [ADR 0011](0011-test-duplicates-against-a-real-mongodb.md) made duplicate handling an exception and said that everything else stays mocked, and [ADR 0014](0014-process-one-event-at-a-time-per-patient-in-ts-order.md) added the ordering tests. The specs in `src/modules/events/e2e/` now also cover the background processing, recovery after an abandoned or lost lease, and failures with retry. Those additions have no record. They depend on the same thing as the first two: a unique index, atomic updates and queries that a mock cannot prove. This ADR records the criterion after the fact.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Real MongoDB for whatever depends on the database itself; mocks for logic, routing and error paths (chosen) | One criterion instead of a list of exceptions. The guarantees of the service are checked by a test | More tests need Docker, are slower and run by a separate command |
| Only duplicates and ordering on a real database, as ADR 0011 and ADR 0014 say | Fewer tests need Docker | Recovery and retry rest on filters and updates that a mock only echoes back |
| Every test on a real database | One way of testing | `npm test` would need Docker, which ADR 0009 avoided |

## Decision

A behaviour that depends on MongoDB itself (a unique index, concurrent updates, order across instances, recovery, the state changes of a retry) is tested against a real MongoDB with `npm run test:e2e`. Logic, routing and error paths are tested with mocks by `npm test`. How the e2e run works stays as in [ADR 0011](0011-test-duplicates-against-a-real-mongodb.md).

## Consequences

- Changes [ADR 0011](0011-test-duplicates-against-a-real-mongodb.md) in part, and through it [ADR 0009](0009-test-with-mocks.md): "everything else stays mocked" no longer holds.
- The external system is still replaced in these tests, so they prove nothing about a real one.
- Nothing runs `npm run test:e2e` automatically, because there is no continuous integration.
- Write concern, time limits and the health routes are not covered by either command.

## Open Items

- Should `npm run test:e2e` run on every change once continuous integration exists?
