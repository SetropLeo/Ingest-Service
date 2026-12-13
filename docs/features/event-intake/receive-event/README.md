# Receive an event

> **Current status:** `in-review` · last updated on `2026-12-13` (same value as `status`/`last_updated` in the frontmatter of [user-story.md](./user-story.md), never divergent — see "Status" in `docs-features-conventions.md`)

This capability is implemented and runs only on a local machine; it is not in production, so it is `in-review` (its documentation is being reviewed) rather than `released`.

## Summary

A sender hands one patient event to the service and is answered as soon as the event is safely stored. The same event sent again is kept once.

## Objective

Accept patient events without losing any and without counting any twice, and answer the sender at once.

## Problem solved

Processing an event is slow. If the sender had to wait for it, or could not safely send again after a doubt, events would be delayed, lost or counted twice.

## Scope

- Accepting one event per request.
- Refusing an event that is incomplete or wrong, without changing it.
- Confirming acceptance only after the event is durably stored.
- Recognizing a repeated event, keeping one copy and counting the repeats.
- Giving every event an identifier derived from its content.

## Out of scope

- Processing the event (see [Process events in order](../../event-processing/process-events-in-order/README.md)).
- Accepting several events in one request.
- Identifying or authenticating the sender.
- Reading, changing or deleting a stored event: no such action exists.
- Telling the sender the result of the processing: no such action exists.
- Keeping two genuinely identical readings apart: they are one event.

## Actors

- Sender: an external system that sends patient events.

See the full matrix in [permissions.md](./permissions.md).

## Preconditions

- The service is running and reachable by the sender.
- The storage answers.

## Expected result

The event is stored exactly once, waiting to be processed, and the sender holds its identifier.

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
