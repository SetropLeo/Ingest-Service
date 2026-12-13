# 0009 — Test with mocks, without a real database

> Status: Accepted · Date: 2026-12-13

## Context

The tests need to run fast and anywhere, including on a machine with no Docker. At the same time, the service's main promises (durable write, fast `503`) depend on a real MongoDB.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Mocks of the repository and the health ping, called through HTTP (chosen) | About one second for 27 tests. No Docker, no download. The real routes, pipe and versioning are exercised | A mock proves nothing about MongoDB |
| Real MongoDB through Testcontainers | Real behaviour | Needs Docker and is slower |
| In-memory server (`mongodb-memory-server`) | No Docker | It runs a real `mongod` binary that it downloads, so it needs network on the first run and is not a mock |
| The Compose instance | Already exists | Tests depend on state outside the code and can disturb one another |

## Decision

Tests call the routes over HTTP with the repository and the MongoDB ping mocked.

## Consequences

- Mocks do not prove unique indexes, concurrent updates, write concern or time limits. These were checked by hand against a real MongoDB in Docker, with the results in [ADR 0004](0004-acknowledge-events-after-durable-write.md) (write, failure times) and [ADR 0005](0005-separate-liveness-from-readiness.md) (health routes). Nothing in the repository repeats those checks.
- The other checks are `npm run build` and `npm run lint`.

## Open Items

- When deduplication and ordering are built: do those few tests use a real MongoDB (needs Docker, slower), or are they left out and the risk documented? Mirrored in [backend architecture §9](../architecture/c4/backend/architecture.md#9-open-items).
