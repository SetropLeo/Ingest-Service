# 0011 — NestJS feature modules with controller, service and repository layers

> Status: Accepted · Date: 2026-12-14

## Context

This supersedes [0001](0001-modular-monolith-with-module-boundaries.md), whose layout had three problems:

- "Module" meant two things: a Nest module and a business subject under `src/modules/`.
- `infrastructure/` mixed unrelated things, and held a contract written in business vocabulary (`ExternalSystem`).
- `ingestion/`, `processing/`, `operations/` and `storage/` mixed slicing by flow with slicing by technical layer.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Standard NestJS feature modules, with controller -> service -> repository layers (chosen) | The layout a NestJS developer expects, with one meaning for each folder | The `Event` type stays coupled to Mongoose |
| Keep the layout of 0001 | No code to move | Keeps the three problems above |
| Ports and adapters with a `domain/` layer (rejected for now) | The rules of an event would not depend on Mongoose | Needs mapping in both directions, and most rules depend on atomic MongoDB updates |

## Decision

Use standard NestJS feature modules with controller -> service -> repository layers. Configuration, shared helpers, the database connection and the integrations sit beside `src/modules/`, in folders of their own.

Kept from 0001:

- A feature module never imports another. NestJS would allow it through `exports`; nothing needs it today.
- `health` is a module of its own, and `events` is one module.
- Only configuration is global.

## Consequences

- The `Event` type stays coupled to Mongoose. This is the accepted cost.
- `npm run lint` checks the direction of the dependencies through relative import paths. It catches a literal dynamic `import()`, which 0001 said was not checked, but not a path computed at runtime.

The rules as applied, with what lint does not cover: [backend architecture §3](../architecture/c4/backend/architecture.md#3-modules--internal-organization).
