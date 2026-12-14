# 0008 — Process one event at a time per patient, in `ts` order

> Status: Accepted · Date: 2026-12-13

## Context

The result for a patient depends on the order of its events. Senders retry and networks reorder, so arrival order is not creation order, and several instances process at once.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Unique partial index on `patientId` for busy events (chosen) | Holds across instances, in the same write that takes the event | A take can fail with a duplicate key error, to be read as "patient busy" |
| Lock in memory | Simple | One instance only |
| A lock collection | Works across instances | A second write that a crash can leave behind |
| A broker with one partition per patient | Order by design | Rejected in [ADR 0007](0007-queue-in-mongodb-worker-in-the-app.md) |

| For late events | For | Against |
|---|---|---|
| A short window, then process and flag `outOfOrder` (chosen) | Orders what arrives close together. Nothing is lost | A late event corrects nothing |
| A longer window | Orders more | Every event waits longer, still with no guarantee |
| Refuse late events | Order never breaks | A valid clinical event is lost |
| Reprocess the patient | Right final state | Repeats calls that may not be safe to repeat |

## Decision

A patient has at most one event in process. Its pending events are taken by `ts`, then `_id`; patients run in parallel. A patient becomes ready once one of its pending events has waited `ORDERING_WINDOW_MS` (2 s), and then its earliest event goes first. An event processed after a newer one is saved with `outOfOrder: true`, in the same write as the outcome.

## Consequences

- At 5 s per call a patient advances at most 12 events per minute, however many instances run.
- A patient's first event waits at least 2 s.
- A database that already has two busy events of one patient cannot build the index, and the application does not start.

Measured on an earlier version (before leases and retries), one machine: with 50,000 pending events of one patient, 765 of 765 events of other patients started, waiting 2.29 s at p50 and 2.55 s at most; a search over 3,000 waiting patients took 6 ms. The e2e test runs 90 events of 30 patients on 3 instances with no overlap; with the index not unique it failed in 5 of 5 runs.
