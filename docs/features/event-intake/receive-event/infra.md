# Operational specification — Receive an event

> Written in business language — no code, no class/file/component names, no technology. See "Writing rules" in `docs-features-conventions.md`.

## Objective

Keep accepted events safe and make a failure to store them visible.

## Availability

- Events can be accepted only while the storage answers. It is a single node with no failover, so its failure stops intake.
- The storage confirms a write only after it reaches the disk.

## Monitoring

The following can be tracked today. Nothing collects it automatically.

- A log line for each event that could not be stored, with the name and code of the error only.
- The readiness check (see [Check service health](../../service-operations/check-service-health/README.md)).

## Alerts

No alert exists: the service runs only on a local machine and has no alerting. Events that senders could not deliver are visible only in those log lines and on the sender side.

## Operational security

- No patient data in the logs.
- No authentication of senders, so the service must not be exposed beyond a local machine as it is.

## Expected result

The team can tell that events are being refused because the storage is unavailable, and senders can resend them once it is back.

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md) · [Rules](./rules.md) · [Scenarios](./scenarios.md)
