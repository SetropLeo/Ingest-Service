# 0017 — Give an infrastructure folder a Nest module only when it has a provider to share

> Status: Accepted · Date: 2026-12-13

## Context

[ADR 0001](0001-modular-monolith-infrastructure-and-modules.md) decided that `src/infrastructure/` holds "one Nest module per technology". The code does not do that for every folder. `database/` and `external-system/` have a module. `config/` (the class of the environment variables and `validateEnvironment`) and `logging/` (`describeError`, `getErrorName`) are plain files with exports that other code imports directly. Neither holds a provider: the validation is a function handed to `ConfigModule.forRoot`, and the two logging functions have no state and no dependency. This ADR records the practice after the fact.

## Alternatives Considered

The alternatives were assessed when this record was written. No earlier record shows that they were compared.

| Option | For | Against |
|---|---|---|
| A Nest module only where there is a provider to inject; stateless helpers are plain files (chosen) | No module that exports nothing to inject. A pure function is imported and tested without Nest | A module's `imports` no longer lists every part of `infrastructure/` it uses; the file imports have to be read too |
| A Nest module for every folder, as ADR 0001 says | One rule with no exception | `config/` and `logging/` would need providers that wrap plain functions, only to have something to export |
| Move the plain functions next to the code that uses them | `infrastructure/` holds modules only | The log helpers are used by several classes of `events`, and error description is technology, not a rule of the event |

## Decision

A folder of `src/infrastructure/` has a Nest module when it provides something to inject. A folder of stateless functions and classes has none, and is imported by path.

## Consequences

- Changes [ADR 0001](0001-modular-monolith-infrastructure-and-modules.md) in part: "one Nest module per technology" now applies only to a technology with a provider. The rest stands, including the direction of dependencies and the absence of a module that groups technologies.
- The rule that `infrastructure/` never imports `modules/` covers plain files too, since the lint pattern is on the folder ([ADR 0012](0012-one-module-per-business-subject.md)).
- A helper that later needs configuration or a dependency needs a module at that point, and its callers change.

## Open Items

- None.
