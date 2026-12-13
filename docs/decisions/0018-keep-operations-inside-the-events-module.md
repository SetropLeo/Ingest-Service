# 0018 — Keep the operations routes inside the `events` module, as a fourth folder

> Status: Accepted · Date: 2026-12-13

## Context

[ADR 0012](0012-one-module-per-business-subject.md) named three folders inside `events` (`ingestion/`, `processing/`, `storage/`) and left a question open: when `events` has a fourth responsibility, does it still read as one subject, or should it be split? [ADR 0016](0016-retry-then-hold-the-patient-of-a-failed-event.md) added two routes for the people who run the service (queue statistics and retry of a failed event). The code puts them in `src/modules/events/operations/`, which answers that question; this ADR records the answer.

## Alternatives Considered

The alternatives were assessed when this record was written. No earlier record shows that they were compared.

| Option | For | Against |
|---|---|---|
| A folder `operations/` inside `events` (chosen) | The routes read and change events, so they use `storage/` without crossing a module boundary | The module is larger |
| A module of its own for operations | A separate place for routes that will need their own access control | It would have to import `events` or its storage, which [ADR 0012](0012-one-module-per-business-subject.md) forbids, or the event queries would move to `infrastructure/`, which holds no business rule |
| The two routes in `ingestion/` | No new folder | Accepting events from senders and running the service are different responsibilities, with different callers |

## Decision

The operations routes are part of the subject "events" and live in `src/modules/events/operations/`. Like `ingestion/` and `processing/`, it uses `storage/` and imports neither of the other two.

## Consequences

- Completes [ADR 0012](0012-one-module-per-business-subject.md): `events` has four folders and stays one module.
- `npm run lint` fails when a folder of a module imports `ingestion/`, `processing/` or `operations/`.
- Protecting these routes has to be done inside `events`, at the controller, not by composing a separate module.

## Open Items

- Which further responsibility, or which need to run part of `events` apart, would justify splitting it?
