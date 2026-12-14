# 0007 — Keep the queue in MongoDB, with the worker inside the application

> Status: Accepted · Date: 2026-12-13

## Context

Each event takes about 5 s in an external system, about 1,000 events arrive per minute, and the sender must be answered at once after a durable write ([ADR 0003](0003-acknowledge-after-durable-write.md)). Accepted events need somewhere to wait.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| The `events` collection is the queue; the worker runs in the application (chosen) | One write accepts and enqueues, so nothing is stored and not queued. No new component | Workers poll, and queue and storage share one database |
| A broker next to MongoDB | Push instead of polling, scales further | Two writes per event, so a stop between them loses or doubles it. One more service |
| Queue in MongoDB, worker as a separate process | Scales and fails apart from the API | Two entry points to run, for a load one process handles |

## Decision

An event is stored as `pending` in `events`. Each instance takes events with an atomic `findOneAndUpdate` and runs up to `WORKER_CONCURRENCY` (200) at once. When nothing is ready it waits `WORKER_POLL_INTERVAL_MS` (500 ms).

## Consequences

- Capacity is `200 * 60 / 5 = 2400` events per minute per instance. The call is waiting, not computing, so one Node.js process holds 200 of them.
- More instances share the queue safely.
- The repository creates the indexes in `onModuleInit` and waits, so a failure stops the application.
- Running the worker apart from the API needs a split of the `events` module ([ADR 0001](0001-modular-monolith-with-module-boundaries.md)).
- At a much higher volume, a broker partitioned by `patientId` would pay off.
