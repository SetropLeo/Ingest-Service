# Operational specification — Check service health

> Written in business language — no code, no class/file/component names, no technology. See "Writing rules" in `docs-features-conventions.md`.

## Objective

Let the local environment know when the service is ready.

## Availability

- The local environment asks readiness every 2 seconds during the first 30 seconds and every 30 seconds afterwards.
- After 3 failures in a row it marks the service unhealthy, which can take about 90 seconds. It does not restart it.
- The storage has its own check, and the service is started only after the storage is healthy.

## Monitoring

The following can be tracked today. Nothing collects it automatically.

- The health state shown by the local environment.

## Alerts

No alert exists: the service runs only on a local machine and has no alerting. An unhealthy state is noticed only by someone looking.

## Operational security

- The checks are open to anyone who can reach the service.
- The local storage has no authentication and is reachable from the local machine only.

## Expected result

The team can tell a service that is down from one that cannot reach its storage.

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md) · [Rules](./rules.md) · [Scenarios](./scenarios.md)
