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
- **Fast failure.** `503` came in about 1 s with MongoDB stopped. With MongoDB frozen it came in about 1 s typically and 3.5 s at worst. The settings are in the table below. The driver has no working limit for a whole operation: `timeoutMS` has no effect in the installed driver 7.9.1 (its own source marks it as such), so three limits are set, one per stage. The worst case is more than one limit because an operation can pass through more than one stage.

  | Option | What it does | Default | Set to |
  |---|---|---|---|
  | `writeConcern.w` | How many nodes must confirm the write. `majority` on one node is the node itself | `1` in the driver | `majority` |
  | `writeConcern.journal` | The write is confirmed only after it reached the on-disk journal | Not set: the server decides, and the journal is flushed at intervals | `true` |
  | `bufferCommands` (Mongoose) | While disconnected, Mongoose holds operations until the connection returns | On | `false`, so an operation fails at once |
  | `serverSelectionTimeoutMS` | How long the driver looks for a usable server before failing | 30 s | 1 s |
  | `connectTimeoutMS` | How long one attempt to open a connection may take | 30 s | 1 s |
  | `socketTimeoutMS` | How long an open connection may stay silent while an operation waits | 0 (no limit) | 1 s |

  Defaults are from the [driver connection options](https://www.mongodb.com/docs/drivers/node/current/connect/connection-options/) and the [Mongoose connection guide](https://mongoosejs.com/docs/connections.html).

  Why 1 s: it was the value that kept the worst case short. With 3 s per stage one request took 9.5 s and another did not return in 30 s. With 1.5 s the worst was 4.9 s. With 1 s it was 3.5 s. Lower values were not tried, and the time a sender waits before it gives up is not known, so 1 s is a measured compromise and not a derived number.
- **No hard limit per request was added.** The worst case measured is 3.5 s, and a hard limit would need more code (a timeout around each call, and handling of the operation that keeps running underneath). Revisit it if a stage is found that the three limits do not cover.
- **A `503` does not mean the event was not stored.** With MongoDB frozen, one event answered with `503` was stored when MongoDB came back. The sender's retry then creates a duplicate. Deduplication does not exist yet ([backend architecture §9](../architecture/c4/backend/architecture.md#9-open-items)).
- **The 1 s socket limit applies to every operation on this connection**, not only to inserts. An index build or a heavy query above 1 s fails. Keep it in mind when indexes are added.
- **Startup.** With MongoDB unreachable at startup, the application now gives up after about 34 s, not about 5 minutes, because the same limits apply to the first connection.
- **Throughput, as an indication and not a benchmark.** 2000 requests with 20 in parallel: all `202` in 1.9 s, p50 15 ms, p99 180 ms. The required rate is about 17 events per second.
- On a single node, `w: majority` adds no replication; the wait is for the journal ([ADR 0003](0003-mongodb-standalone-without-replica-set.md)). Durability also depends on the Compose volume keeping the data.
- This resolves the write-concern item of ADR 0003.

## Open Items

- Whether a retried event can be recognised, so that a `503` followed by a retry does not store it twice: see [backend architecture §9](../architecture/c4/backend/architecture.md#9-open-items), "What makes two events the same?".
