# Monitor the queue

> **Current status:** `in-review` · last updated on `2026-12-13` (same value as `status`/`last_updated` in the frontmatter of [user-story.md](./user-story.md), never divergent — see "Status" in `docs-features-conventions.md`)

This capability is implemented and runs only on a local machine; it is not in production, so it is `in-review` (its documentation is being reviewed) rather than `released`.

## Summary

On request, the service tells how many events are waiting, being processed and failed, and the age of the oldest waiting one.

## Objective

Make a backlog or failures visible to whoever runs the service.

## Problem solved

A service that answers senders normally can still be falling behind or holding patients, and nobody would see it.

## Scope

- Counts of waiting, being processed and failed events.
- Age in seconds of the oldest waiting event.
- An answer with no patient data.

## Out of scope

- Counting processed events.
- Going from a count to the individual events behind it: no list exists.
- History, charts, metrics collection and alerts.
- Counts of repeated or out-of-order events.
- Authenticating who asks.

## Actors

- Person running the service: asks for the state of the queue.

See the full matrix in [permissions.md](./permissions.md).

## Preconditions

- The service is running.
- The storage answers.

## Expected result

The person sees the current state of the queue, with no data of any patient.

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
| States diagram (not applicable: no named states of its own) | `docs-features-diagramming` | Done |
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
