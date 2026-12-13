# Retry failed events

> **Current status:** `in-review` · last updated on `2026-12-13` (same value as `status`/`last_updated` in the frontmatter of [user-story.md](./user-story.md), never divergent — see "Status" in `docs-features-conventions.md`)

This capability is implemented and runs only on a local machine; it is not in production, so it is `in-review` (its documentation is being reviewed) rather than `released`.

## Summary

A failed attempt is repeated after a growing wait. After the last attempt the event is marked failed and holds its patient until a person puts it back.

## Objective

Lose no event to a failure of the external system and keep the order of each patient.

## Problem solved

Without retries a short failure would drop events. Skipping a failing event would apply later events without it.

## Scope

- Trying a failed event again, with a wait that doubles up to 5 minutes.
- Marking the event failed after the maximum number of attempts.
- Holding the patient of a failed event.
- Putting one failed event back in the queue by its identifier.

## Out of scope

- Listing failed events or reading one: no such action exists.
- Putting all failed events back at once.
- Discarding or skipping a failed event.
- Alerting anyone about a failed event.
- Authenticating the person who asks for a retry.

## Actors

- The service: retries and gives up on its own.
- Person running the service: asks for a failed event to be tried again.
- External system: fails or answers.

See the full matrix in [permissions.md](./permissions.md).

## Preconditions

- An attempt to process an event failed.
- For a manual retry: the event is failed and the person knows its identifier.

## Expected result

A temporary failure ends with the event processed. A lasting one ends with the event failed, its patient held, and nothing lost.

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
