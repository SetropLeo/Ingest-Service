# 0004 — Acknowledge an event only after a durable write

> Status: Accepted · Date: 2026-12-12

## Context

The data is clinical, so an event that was answered with success must not be lost. The sender decides what to do from the HTTP answer: after a success it forgets the event, after a failure it can send it again. The service therefore has to choose when to answer. The service runs one MongoDB instance without a replica set ([ADR 0003](0003-mongodb-standalone-without-replica-set.md)), which left the write concern open. The endpoint is described in [backend architecture §5](../architecture/c4/backend/architecture.md#5-communication-with-other-areas).

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Answer `202` after MongoDB confirmed the write in its on-disk journal, answer `503` fast when it cannot (chosen) | An event answered with `202` survives a crash of the process or of MongoDB. The sender is told when to retry | Slower than the options below. Every write waits for the journal. A `503` can still hide a stored event (see Consequences) |
| Answer before storing | Fastest | The event is lost if the process dies after the answer |
| Keep accepted events in an in-memory queue and store them later | Fast, and absorbs short slowdowns of the database | Same loss as above: the memory is gone when the process dies |
| Write without waiting for the journal | Faster than waiting for the journal | MongoDB flushes the journal at intervals, so a crash can lose the last writes, which were already answered with `202`. The window is small, but it is a loss |
| A dedicated broker in front of the database | Takes load off the database | One more component to run. The question of the queue for processing is still open ([backend architecture §9](../architecture/c4/backend/architecture.md#9-open-items)), so it is not decided here |

## Decision

`POST /events` answers `202` only after MongoDB confirmed the write in its on-disk journal (`w: majority`, `journal: true`). When MongoDB is stopped or does not answer in time, it answers `503` and the sender retries.

## Consequences

All figures were measured on one development machine, by hand, against a real MongoDB in Docker. The tests use mocks and do not repeat them.

- **Durability.** 20 events were answered with `202` and MongoDB was killed with `SIGKILL` right after. All 20 were there after the restart.
- **Fast failure.** `503` came in about 1 s with MongoDB stopped. With MongoDB frozen it came in about 1 s typically and 3.5 s at worst. The driver has no working limit for a whole operation: `timeoutMS` has no effect in the installed driver 7.9.1 (its own source marks it as such), so three limits of 1 s each are set: server selection, connection and socket. The worst case is more than one limit because an operation can pass through more than one stage. `bufferCommands` is off, so Mongoose does not hold an operation while disconnected.
- **A `503` does not mean the event was not stored.** With MongoDB frozen, one event answered with `503` was stored when MongoDB came back. The sender's retry then creates a duplicate. Deduplication does not exist yet ([backend architecture §9](../architecture/c4/backend/architecture.md#9-open-items)).
- **The 1 s socket limit applies to every operation on this connection**, not only to inserts. An index build or a heavy query above 1 s fails. Keep it in mind when indexes are added.
- **Startup.** With MongoDB unreachable at startup, the application now gives up after about 34 s, not about 5 minutes, because the same limits apply to the first connection.
- **Throughput, as an indication and not a benchmark.** 2000 requests with 20 in parallel: all `202` in 1.9 s, p50 15 ms, p99 180 ms. The required rate is about 17 events per second.
- On a single node, `w: majority` adds no replication; the wait is for the journal ([ADR 0003](0003-mongodb-standalone-without-replica-set.md)). Durability also depends on the Compose volume keeping the data.
- This resolves the write-concern item of ADR 0003.

## Open Items

- Whether a retried event can be recognised, so that a `503` followed by a retry does not store it twice: see [backend architecture §9](../architecture/c4/backend/architecture.md#9-open-items), "What makes two events the same?".
