# Dependencies — Check service health

## Required features

- None.

## Domains/journeys involved

- [Service operations](../overview.md)
- [Event intake](../../event-intake/overview.md): depends on the same storage.

## External services

- The database, tested by the readiness check.
- The local environment, which asks readiness.

## Required data

- None.

## Events produced

- None.

## Events consumed

- None.

## Affected features

- None.

## Dependency risks

- Treating liveness as a storage test would report a working process as dead.
- Readiness says nothing about the external system or the processing, so "ready" does not mean events are being processed.

## Related documents

- [Feature README](./README.md)
- [Service specification](./backend.md)
