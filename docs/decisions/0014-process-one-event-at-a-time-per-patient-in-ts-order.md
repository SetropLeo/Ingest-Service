# 0014 — Process one event at a time per patient, in `ts` order

> Status: Accepted · Date: 2026-12-13

## Context

With the worker of [ADR 0013](0013-queue-in-mongodb-worker-in-the-app.md), events of one patient could run at the same time and finish out of order. For clinical data the order of a patient's events matters. Events can also arrive out of order, because senders retry and networks reorder. The open items "order per patient", "late events" and "ordering tests" of [backend architecture §9](../architecture/c4/backend/architecture.md#9-open-items) asked for a decision.

## Alternatives Considered

How to keep one event at a time per patient, across instances:

| Option | For | Against |
|---|---|---|
| Unique partial index on `patientId` where `status` is `processing` (chosen) | MongoDB refuses a second `processing` event of a patient, even from another instance, in the same write that takes the event | The take can fail with a duplicate key error, which the code must treat as "patient busy" |
| Lock in memory | Simple | Holds in one instance only; two instances would overlap |
| A separate lock collection | Works across instances | A second write per event that can be left behind by a crash, and a second thing to clean up |
| A broker with one partition per patient | Order by design | A second write and a new component, as rejected in [ADR 0013](0013-queue-in-mongodb-worker-in-the-app.md) |

How to treat events that arrive late (`ORDERING_WINDOW_MS`, 2 s by default, counted from `receivedAt`):

| Option | For | Against |
|---|---|---|
| A short window, then process late events anyway and flag them `outOfOrder` (chosen) | Puts in order what arrives within 2 s. Nothing is refused or lost | A late event does not correct what was already processed |
| No window | No wait | Any reordering by the network becomes out-of-order processing |
| A longer window | Fixes more | Every event waits longer, and a delay is still not a guarantee |
| Refuse late events | Order is never broken | The sender gets an error for a valid clinical event, or the event is lost |
| Reprocess after a late event | Final state is right | The external system receives a patient's events again, and it is not known to be safe to repeat a call |

No window is enough: an event can arrive after any chosen time, so a flag is needed whatever the window.

## Decision

The events of a patient are processed one at a time, in the order of `ts` and, when `ts` is equal, `_id`. Patients run in parallel.

- **Guarantee.** The unique partial index `one_processing_event_per_patient`. The take is `findOneAndUpdate` on one event that is still `pending`; a duplicate key error means the patient is busy and the worker moves on.
- **Which event.** The worker takes the patient's earliest pending event, even when only a newer one has waited the window. A later event never goes first because only it finished waiting.
- **Late events.** A late event is processed and saved with `outOfOrder: true` when a newer event of the patient was already processed, `false` otherwise. The flag is computed when the event finishes and written in the same update as `outcome`.
- **Which patient.** `EventSelector` asks the queue for up to 100 ready patients (no event in `processing`, a pending event that waited the window) and uses them one by one. The list is only a hint: each take checks again in the database. The search reads one index entry per patient, not per event.
- **Indexes.** `one_processing_event_per_patient`, `patient_status_ts_id` (`patientId`, `status`, `ts`, `_id`) and `pending_by_patient_and_arrival` (`patientId`, `receivedAt`, partial on `pending`). The `{ status: 1, ts: 1 }` index of [ADR 0013](0013-queue-in-mongodb-worker-in-the-app.md) is gone.

## Evidence

Measured on the real application, MongoDB 8, one machine:

| Test | Result |
|---|---|
| 50,000 pending events of one busy patient, other patients arriving at 17 per second | 765 of 765 events of other patients started; wait p50 2.29 s, max 2.55 s |
| Takes per second per instance | About 400, with the backlog busy or free, against about 40 needed to fill 200 slots |
| Search with 3,000 waiting patients | 6 ms, covered `DISTINCT_SCAN` |
| End-to-end: 90 events, 30 patients, 3 instances | 0 overlaps. With the index not unique, the same test failed in 5 of 5 runs |

## Consequences

- Changes [ADR 0013](0013-queue-in-mongodb-worker-in-the-app.md) in part: the take is no longer "the oldest pending event in the collection", and the `{ status, ts }` index is gone. The rest of it stands.
- At 5 s per call and one event at a time, a patient has a ceiling of 12 events per minute. More instances do not raise it.
- Every event waits at least 2 s before it starts.
- A late event is flagged but does not correct what was processed.
- The cost of the search grows with the number of patients that have waiting events. An operation is cut at 1 second.
- A database with two `processing` events of one patient cannot create the unique index, and the application does not start. The old index is not dropped by the application.
- Ordering tests run against a real MongoDB, because the guarantee is an index that a mock cannot prove. This extends [ADR 0011](0011-test-duplicates-against-a-real-mongodb.md).

## Open Items

- Should events of one patient be grouped in one call to the external system, to pass the 12 per minute ceiling?
- What should be done with an `outOfOrder` event downstream: nothing, or a correction by the external system?
