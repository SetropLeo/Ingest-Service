# 0013 — Keep the queue in MongoDB, with the worker inside the application

> Status: Accepted · Date: 2026-12-13

## Context

Each event must be sent to an external system that takes about 5 s per call. About 1000 events per minute are expected, so the processing cannot be one call at a time, and it must not slow the answer to the sender. [ADR 0004](0004-acknowledge-events-after-durable-write.md) requires a durable write before `202`. The open question in [backend architecture §9](../architecture/c4/backend/architecture.md#9-open-items) was where the queue lives.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| The `events` collection is the queue; the worker runs inside the application (chosen) | One write accepts and enqueues, so nothing can be stored and not queued. No new component | Workers ask MongoDB at intervals. Queue and storage share one database |
| A broker (queue service) next to MongoDB | Scales further, push instead of polling | A second write per event, so a stop between the two loses or doubles an event. One more service to run |
| The queue in MongoDB, the worker as a separate process | Scales and fails apart from the API | Two images or entry points to build and run, for a load one process handles |

## Decision

The queue is the `events` collection. An event is stored with `status: pending`. A worker, started with the application, takes events and sends them to the external system.

- **Take.** `findOneAndUpdate` finds the pending event with the smallest `ts` and sets `status: processing` and `startedAt` in one atomic operation, so two workers, even in two instances, never take the same event.
- **Indexes.** `{ status: 1, ts: 1 }` finds the next event without reading the collection. The repository creates indexes in `onModuleInit` and waits for them, so a failure stops the application instead of going unnoticed in the background.
- **Polling.** With nothing pending the worker waits `WORKER_POLL_INTERVAL_MS` (500 ms) before asking again. One indexed query every 500 ms per instance is far below what MongoDB handles. With a much higher volume, a broker partitioned by `patientId` would pay off.
- **Concurrency.** `WORKER_CONCURRENCY` is 200 per instance. At 5 s per call, `200 * 60 / 5 = 2400` events per minute, against 1000 expected. The call is waiting, not computing, so one Node process holds 200 of them. When a slot frees, the next event is taken at once.
- **Configuration.** All variables are validated at startup in one place (`validateEnvironment`). A missing or invalid one stops the application and the message never prints its value.

## Evidence

Measured on the worker of this branch, with a real 5 s delay and a real MongoDB:

| Test | Result |
|---|---|
| 1000 events in 60 s | 0 failures; at most 8 pending in the samples; all processed |
| 3 min at 1000 per minute (earlier, same worker code) | No backlog |
| Burst of 2000 at 2358 per minute (earlier, same worker code) | Taking an event costs about 4 ms |
| End-to-end test with two instances on one database | Each event is processed once |

These are single runs on one machine, not a statistical study. The 2358 per minute is close to the 2400 limit, as expected.

## Consequences

- Accepting an event is one write and needs no other component.
- Limits today, stated plainly:
  - There is no per-patient order: events of one patient can run at the same time and finish out of order.
  - An event stays in `processing` forever when the process stops, or when the call or the saving of its answer fails. Nothing retries it and there is no `failed` status.
  - At shutdown the worker stops taking events and does not wait for those running.
  - Events stored before `status` existed are never taken.
- Running the worker apart from the API needs a split of the `events` module ([ADR 0012](0012-one-module-per-business-subject.md)).
- `startedAt` and `processedAt` together show when an event ran, so an overlap between two events can be checked afterwards.

## Open Items

- Recovery: after how long without `processedAt` is an event in `processing` taken again, given that the external system may then receive it twice?
- Order: process the events of one patient one at a time, or accept the disorder and mark late events?
- Failed events: after how many attempts does an event get a `failed` status, and does it block the next events of that patient?
