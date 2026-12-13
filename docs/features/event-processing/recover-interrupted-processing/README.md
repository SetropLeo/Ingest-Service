# Recover interrupted processing

> **Current status:** `in-review` · last updated on `2026-12-13` (same value as `status`/`last_updated` in the frontmatter of [user-story.md](./user-story.md), never divergent — see "Status" in `docs-features-conventions.md`)

This capability is implemented and runs only on a local machine; it is not in production, so it is `in-review` (its documentation is being reviewed) rather than `released`.

## Summary

A worker owns an event only for a limited time. If it does not finish, another takes the event over. A graceful stop first lets running events finish.

## Objective

Finish every accepted event even when the service stops in the middle of it.

## Problem solved

A process killed during processing would leave its events stuck, and with them their patients.

## Scope

- Limiting in time the right of a worker to an event.
- Taking over events whose time ran out.
- Refusing a late result from a worker that lost its event.
- Giving running events a chance to finish on a graceful stop.
- Giving up an event that was taken too many times.

## Out of scope

- Recovering from a loss of the storage itself: it is a single node, with no failover.
- Avoiding a repeated call to the external system: it can happen.
- Restarting a process: that is done by the local environment (see [infra.md](./infra.md)).
- Telling anyone that an event was recovered: no alert or count exists.

## Actors

- The service: notices abandoned events and takes them over.
- Local environment: restarts a process that died and asks a running one to stop.
- External system: may receive the same event again.
- Person running the service: stops and starts the service.

See the full matrix in [permissions.md](./permissions.md).

## Preconditions

- An event is being processed and its worker stops or stalls.
- An instance of the service is running, or is started later, with access to the same storage.

## Expected result

The event ends processed with one recorded result, and no later event of the patient went before it.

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
