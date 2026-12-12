# 0001 — Organize the code as a modular monolith with `infrastructure/` separate from `modules/`

> Status: Accepted · Date: 2026-12-12

## Context

The service is a single NestJS application. Its code needs a rule for where things go and which part may depend on which, so that boundaries stay clear as modules are added. NestJS allows any layout: modules can import each other freely, and a `@Global()` module makes its providers available everywhere without an import.

This is the rule for [backend architecture §3](../architecture/c4/backend/architecture.md#3-modules--internal-organization). `src/infrastructure/` exists with the database module; `src/modules/` does not exist yet and appears with the first module that needs it.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Two folders: `src/infrastructure/` (technology) and `src/modules/` (behaviour), one Nest module per technology, explicit imports (chosen) | Each module lists what it depends on in its `imports`. A technology can be replaced inside one module. The folder tells a reader whether code is about a technology or about behaviour | More import lines. The dependency rule is a convention, not something the compiler checks |
| One global module that groups every technology provider | Convenient: nothing to import | Hides dependencies, so a module's real needs are not visible. Everything can reach everything, which weakens the boundaries |
| All modules side by side in one folder | No structure to learn | Technology and behaviour mix, and nothing tells a reader which direction dependencies should go |
| Full Clean or Hexagonal layering (domain, application, ports, adapters) | Strongest isolation | Too much ceremony for a service of this size |

## Decision

The application is a modular monolith. `src/infrastructure/` holds what the application works with (technology): one Nest module per technology, with no module that groups them. `src/modules/` holds what the application does. Dependencies go only from `modules/` to `infrastructure/`, never the reverse.

- Imports are explicit. The project defines no `@Global()` module of its own; only configuration is global.
- Each module exports the minimum it needs to share.
- `AppModule` only composes modules.
- A folder, dependency or file is created when something uses it.

The folder is named `infrastructure/` and not `providers/` because in NestJS "provider" means any injectable class, so `providers/` would suggest the wrong thing.

## Consequences

- Reading a module's `imports` shows its dependencies. A module that needs the database imports the database module.
- More import lines than with a global module. This is the price of visible dependencies.
- The dependency rule is a convention. No lint rule enforces it yet.
- Explicit imports only document and expose dependencies; they do not enforce them. A third-party library that registers its own global module (`@nestjs/mongoose` registers its core module as `@Global()`, [source](https://github.com/nestjs/mongoose/blob/master/lib/mongoose-core.module.ts)) can be injected without an import, so for such a technology the import documents the dependency rather than enforcing it.
- `src/infrastructure/` exists (`database/`). `src/modules/` does not exist yet, and no application module exists.

## Open Items

- Enforcing the rule "`infrastructure/` never imports from `modules/`": decide between a lint rule and an automated test, and check what the chosen linter supports. Until then it relies on review.
