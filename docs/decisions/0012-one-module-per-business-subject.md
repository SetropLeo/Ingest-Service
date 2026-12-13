# 0012 — One module per business subject, and modules never import each other

> Status: Accepted · Date: 2026-12-13

## Context

[ADR 0001](0001-modular-monolith-infrastructure-and-modules.md) wrote one direction only: `modules/` may depend on `infrastructure/`. It said nothing about modules depending on each other, and left an open item: how to enforce the rule. The service now has to receive events and process them. Both change the same document, the event, and both need to read and write it. Without a rule, one of them would import the other, or both would reach into a third.

This is the rule for [backend architecture §3](../architecture/c4/backend/architecture.md#3-modules--internal-organization).

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| One module per business subject, with a folder per responsibility inside. Receiving and processing are one subject, `events`, with `ingestion/`, `processing/` and `storage/`. `health` stays a module because the app offers it, with its own routes (chosen) | The rules of the event live in one place. The rule "modules never import modules" has no exception. Only `storage` knows Mongoose | The module will grow. Running the worker apart from the API would need a split |
| `ingest` and `processing` as two modules sharing a third `events` module | Small modules | A module would import another, which breaks the rule, or the shared one would become a module imported by all |
| Two modules, with the repository in `infrastructure/` | Both reach the repository without importing each other | Rules of the event (what a status is, which event is next) would live in `infrastructure/`, which must know no business rules |
| No `modules/` folder at all | Less structure | Nothing tells a reader where technology ends and behaviour begins, which [ADR 0001](0001-modular-monolith-infrastructure-and-modules.md) wanted |
| Full hexagonal layering | Strongest isolation | Too much ceremony for this size, as in [ADR 0001](0001-modular-monolith-infrastructure-and-modules.md) |

## Decision

A module of `src/modules/` is one business subject. It never imports another module, nor its files; only `AppModule` composes modules. Inside `events`, `ingestion/`, `processing/` and `storage/` hold one responsibility each: `ingestion` and `processing` use `storage` and do not know each other. `infrastructure/` never imports `modules/`.

The rule is checked by oxlint `no-restricted-imports` patterns in `.oxlintrc.json`, so `npm run lint` fails on a violation. This closes the open item of [ADR 0001](0001-modular-monolith-infrastructure-and-modules.md).

## Consequences

- A new capability is a new module only if it is a new subject. Otherwise it is a folder in `events`.
- The lint patterns match relative import paths. A dynamic `import()` is not checked, so that gap stays with review.
- The `events` module will grow, and the worker cannot run in a separate process without splitting it first.
- Shared code that is not technology has no home outside a module. It goes to `infrastructure/` only when it is technology.
- Completes [ADR 0001](0001-modular-monolith-infrastructure-and-modules.md); it does not replace it.

## Open Items

- When `events` has a fourth responsibility, does it still read as one subject, or should it be split along the line that a second module would need?
