# Check service health

> **Current status:** `in-review` · last updated on `2026-12-13` (same value as `status`/`last_updated` in the frontmatter of [user-story.md](./user-story.md), never divergent — see "Status" in `docs-features-conventions.md`)

This capability is implemented and runs only on a local machine; it is not in production, so it is `in-review` (its documentation is being reviewed) rather than `released`.

## Summary

The service offers one check that says it is running and another that says whether its storage answers.

## Objective

Tell a dead service apart from one that cannot reach its storage.

## Problem solved

A single check that depends on the storage would report a healthy process as dead, and a check without it would hide that nothing can be accepted.

## Scope

- A liveness check that depends on nothing.
- A readiness check that tests the storage.

## Out of scope

- Checking the external system.
- Checking that events are being processed (see [Monitor the queue](../monitor-queue/README.md)).
- Alerting anyone.
- Restarting an unready service: the local environment only marks it unhealthy.
- Authenticating who asks.

## Actors

- Person running the service: asks either check.
- Local environment: asks the readiness check regularly.

See the full matrix in [permissions.md](./permissions.md).

## Preconditions

- The service finished starting. While it cannot reach the storage at startup it does not answer at all, and it stops with an error after about half a minute.

## Expected result

The caller knows whether the service is alive and whether it can reach its storage.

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
