# Overview — Ingest Service

> Living document. Entry point of the documentation — see [README.md](README.md) for the full navigation map.

## 1. Purpose

The Ingest Service is the entry point for patient events sent by external systems (such as health record systems and monitoring devices). It accepts them over HTTP, processes them and stores the result in MongoDB so that the rest of a platform can rely on it. The data is clinical: an event must not be silently lost or counted twice, which is what the design has to guarantee.

**Current state:** an empty NestJS application that runs in Docker. It has no modules, no routes, no tests and no database.

## 2. Areas/Modules

There is one area.

| Area | Responsibility | Document |
|---|---|---|
| Backend | The whole service: HTTP entry point, processing and storage | [architecture/c4/backend/architecture.md](architecture/c4/backend/architecture.md) |

Infrastructure decisions that apply to the whole service:

| Decision | Record |
|---|---|
| Code organization: `infrastructure/` separate from `modules/` | [ADR 0001](decisions/0001-modular-monolith-infrastructure-and-modules.md) |
| Runtime: Node.js 24 | [ADR 0002](decisions/0002-use-nodejs-24.md) |

## 3. Roles and Permissions

There are no roles. Authentication and authorization are out of scope: callers are external systems and the service does not identify them.

## 4. Timeline

| Date | Event |
|---|---|
| 2026-12-12 | Project initialised: empty NestJS application on Node 24, run with Docker. ADRs 0001 and 0002 accepted |

## 5. Relationship Between Areas

The backend is the only area. Dashed elements are planned, not implemented.

```mermaid
flowchart TD
    Senders((External senders)) -.->|HTTP, no routes yet| Backend[Backend]
    Backend -.-> Mongo[[MongoDB, not set up yet]]

    classDef planned stroke-dasharray: 5 5
    class Mongo planned
```

## 6. Next Documents

| Document | When |
|---|---|
| `architecture/c4/backend/practice/` | With the first code that sets patterns worth recording. Not created yet |
| `architecture/c4/c1-system-context.md`, `c2-containers.md` and the other levels listed in [architecture/README.md §2](architecture/README.md#2-the-levels) | Not created. They become useful once the system has more than one container |

## 7. Open Items

- The open design questions (queue, duplicates, late events, failed events, logging) are in [backend architecture §9](architecture/c4/backend/architecture.md#9-open-items). They were not duplicated here.
