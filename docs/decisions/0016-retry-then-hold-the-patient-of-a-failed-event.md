# 0016 — Retry with growing waits, then hold the patient of an event that failed for good

> Status: Accepted · Date: 2026-12-13

## Context

After [ADR 0015](0015-call-at-least-once-record-the-outcome-once.md) a failed call was taken again when its lease expired, with no backoff, no limit and no `failed` status. An event that always fails would be tried forever, and there was nothing to tell the people who run the service that something was stuck. The result for a patient depends on the sequence of its events, so what happens to the later events of a patient whose event failed is a clinical question and not only a technical one.

## Alternatives Considered

What to do when an event has failed for good:

| Option | For | Against |
|---|---|---|
| Hold the patient: the event becomes `failed` and the patient's later events stay `pending` until someone retries it (chosen) | One stopped patient, visible in the statistics. No silently wrong clinical state | One event can stop a patient until a person acts |
| Skip to the next event | The patient is not stopped | The external system gets a later event without the earlier one, and nobody notices that its state is wrong |
| A separate dead-letter collection | Keeps `events` clean | Moving an event is a second write that can be lost, and the patient's later events still need a rule, so it does not answer the question |

How to retry:

| Option | For | Against |
|---|---|---|
| Reuse the lease: the event stays `processing` and its lease is set to expire when the retry is due (chosen) | The patient stays busy, so order holds. One mechanism for crashes and failures. No new status or index | A retry that is due waits for the next take of an expired lease |
| A `retrying` status with its own time field | Clearer to read | A second status that must also hold the patient, and a second way to take an event |
| Jitter on the waits | Spreads retries | Worker slots already limit how many retries run together, so it adds code for no measured gain |

## Decision

- **Schedule.** The first wait is `RETRY_DELAY_MS` (5 s), doubled at each attempt up to 5 minutes, for `MAX_ATTEMPTS` (10) attempts: about 20 minutes. The length is on purpose: a short outage of the external system must not turn every event into manual work.
- **Crashes count.** Each take is an attempt, crashes included, so an event that kills the process every time ends `failed`. An event taken with more attempts than allowed is marked `failed` without calling the system.
- **Failed events hold the patient.** The unique index now covers `processing` and `failed`, under the new name `one_busy_event_per_patient`. The old name is not reused, because an index with the same name and other options stops the application on an existing database. The old index is not dropped.
- **Only the name of the error** is stored (`lastError`), never its message, because a message can carry clinical data ([ADR 0008](0008-keep-clinical-data-out-of-logs-and-errors.md)).
- **Two routes, only under `/v1`:** `GET /v1/events/stats` (counts of `pending`, `processing` and `failed`, and the age of the oldest pending event) and `POST /v1/events/:id/retry` (a `failed` event goes back to `pending` with no attempts; `404` and `409` otherwise). `processed` is not counted: there are more every day and a count would exceed the 1 s limit. They have no authentication.

## Evidence

Compose, one machine, shortened delays (call 200 ms, first wait 300 ms):

| Test | Result |
|---|---|
| 400 events, 40 patients, 30% of calls failing | All processed in 17 s. Attempts: 1 for 279 events, 2 for 90, 3 for 21, 4 for 7, 5 for 2, 6 for 1. No order violation |
| Failure rate 1, 4 attempts | The first event of each patient `failed`, the later ones stayed `pending`. Then `retry` over HTTP ran events 1, 2 and 3 in order |
| Counting 160,000 pending events | About 107 to 130 ms. A backlog near a million would exceed the 1 s limit |

Not run: the full 20-minute schedule with the default waits.

## Consequences

- Changes [ADR 0014](0014-process-one-event-at-a-time-per-patient-in-ts-order.md) in part: the unique index covers `failed` and has a new name. Changes [ADR 0015](0015-call-at-least-once-record-the-outcome-once.md) in part: a failed call now has a backoff and a limit.
- An outage of the external system longer than about 20 minutes makes the current event of every patient that tried during it `failed`. A failed event holds its patient, so the later events stay `pending`. Each blocked patient needs one `retry`, and then its next events run by themselves.
- If the write that schedules a retry fails, the event keeps its lease and is taken again when it expires, up to 30 s later.
- The routes can be called by anyone who can reach the service. They carry no patient data, but `retry` changes state.
- The statistics route will fail for a backlog near a million pending events.

## Open Items

- Which authentication protects `POST /v1/events/:id/retry`, and who may call it?
- Is one `retry` per blocked patient acceptable after a long outage, or is a retry of all failed events needed?
