# Process events in order

> **Current status:** `in-review` · last updated on `2026-12-13` (same value as `status`/`last_updated` in the frontmatter of [user-story.md](./user-story.md), never divergent — see "Status" in `docs-features-conventions.md`)

This capability is implemented and runs only on a local machine; it is not in production, so it is `in-review` (its documentation is being reviewed) rather than `released`.

## Summary

Accepted events are processed in the background: one at a time per patient, in the order of the moment they happened, many patients in parallel. The answer of the external system is recorded once.

## Objective

Process every accepted event and keep the sequence of each patient.

## Problem solved

Events arrive in any order and processing is slow. Without control, two events of a patient would run together or a newer one would be applied before an older one.

## Scope

- Choosing which event runs next.
- One event at a time per patient, also with several instances of the service.
- Order by the moment of the event, then by identifier when the moment is equal.
- A short wait after arrival so that events arriving close together can be put in order.
- Recording the answer of the external system.
- Marking an event that was applied after a newer one of the same patient.

## Out of scope

- Correcting what was already applied when a late event arrives: it is only marked.
- Showing the answer, the late mark or the state of a single event: no action of the service returns them.
- Grouping several events of a patient in one call to the external system.
- The external system itself, which is simulated.
- What happens after a stop or a failure (the two other features of this journey).

## Actors

- The service: chooses, processes and records on its own, with no person involved.
- External system: handles one event per call and answers.
- Sender: benefits from the result and takes no action.

See the full matrix in [permissions.md](./permissions.md).

## Preconditions

- The event was accepted.
- The patient has no event being processed and no failed event.

## Expected result

Every accepted event is processed, the events of one patient one after another in order, and each processed event says whether it was applied out of order.

## Documentation status

Progress table — each row becomes `Done` when the responsible step writes the file (even if the content is the "not applicable" variant for that area; this is recorded inside the document itself, not in this table). See "Progress table" in `docs-features-conventions.md` for who updates what, and when.

| Document | Responsible step | Status |
|---|---|---|
| [User story](./user-story.md) | `general-writing-user-story` | Done |
| [Rules](./rules.md) | `general-writing-user-story` | Done |
| [Permissions](./permissions.md) | `general-writing-user-story` | Done |
| [Analytics](./analytics.md) | `general-writing-user-story` | Done |
| [Flow diagram](./diagrams/flow.md) | `general-writing-user-story` + `docs-features-diagramming` | Done |
| [Use case diagram](./diagrams/use-case.md) | `docs-features-diagramming` | Done |
| [Sequence diagram](./diagrams/sequence.md) | `docs-features-diagramming` | Done |
| [States diagram](./diagrams/states.md) | `docs-features-diagramming` | Done |
| [Experience diagram](./diagrams/journey.md) | `docs-features-diagramming` | Done |
| [Service specification](./backend.md) | Backend | Done |
| [Operational specification](./infra.md) | Infrastructure | Done |
| [Dependencies](./dependencies.md) | Cross-area review | Done |
| [Scenarios](./scenarios.md) | QA and validation | Done |

## Index

- [User story](./user-story.md)
- [Rules](./rules.md)
- [Permissions](./permissions.md)
- [Analytics](./analytics.md)
- [Dependencies](./dependencies.md)
- [Scenarios](./scenarios.md)
- [Diagrams](./diagrams/)
- [Backend](./backend.md) · [Infra](./infra.md)
