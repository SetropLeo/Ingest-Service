# 0001 — A modular monolith where modules never import each other

> Status: Accepted · Date: 2026-12-13

## Context

One NestJS application receives events and processes them, and both sides read and change the same document. NestJS allows any layout: modules may import each other freely, and a `@Global()` module reaches everything without an import. The code needs a rule for where things go and what may depend on what.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| `src/infrastructure/` (technology) and `src/modules/` (behaviour), one module per business subject, folders inside it (chosen) | The rules of an event live in one place. "A module never imports a module" has no exception. Only `storage/` knows Mongoose | The `events` module grows, and running the worker apart from the API needs a split first |
| Separate `ingest` and `processing` modules over a shared `events` module | Small modules | A module has to import another, or the shared one becomes a module imported by all |
| Repository in `infrastructure/`, two modules on top | Both reach the data without importing each other | Rules of the event (which event is next, what a status means) would live in technology code |
| One global module with every technology provider | Nothing to import | Real dependencies become invisible |
| Full hexagonal layering | Strongest isolation | Too much ceremony for this size |

## Decision

- Dependencies go only from `modules/` to `infrastructure/`. A module never imports another module; only `AppModule` composes them.
- A module of `src/modules/` is one business subject. Receiving, processing and operating events are one subject, `events`, with the folders `ingestion/`, `processing/`, `operations/` and `storage/`. `health` is a module of its own.
- Imports are explicit. Only configuration is global.
- A folder of `infrastructure/` has a Nest module only when it has a provider to inject.

## Consequences

- `npm run lint` fails on a module importing a module, on `infrastructure/` importing a module and on a folder of a module importing a sibling other than `storage/`. A dynamic `import()` is not checked.
- Explicit imports document dependencies but do not enforce them: a library may register a global module of its own, as `@nestjs/mongoose` does ([source](https://github.com/nestjs/mongoose/blob/master/lib/mongoose-core.module.ts)).
- A new capability is a new module only if it is a new subject.

The rules as applied: [backend architecture §3](../architecture/c4/backend/architecture.md#3-modules--internal-organization).
