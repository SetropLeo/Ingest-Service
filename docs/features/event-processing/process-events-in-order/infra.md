# Operational specification — Process events in order

> Written in business language — no code, no class/file/component names, no technology. See "Writing rules" in `docs-features-conventions.md`.

## Objective

Keep processing going and in order, with one or several instances.

## Availability

- Processing runs inside each instance of the service; more instances share the same queue.
- One instance runs up to 200 events at once by default, about 2400 per minute with a 5-second external call.
- Processing needs the storage and the external system.

## Monitoring

The following can be tracked today. Nothing collects it automatically.

- The waiting count and the age of the oldest waiting event (see [Monitor the queue](../../service-operations/monitor-queue/README.md)).
- Log lines when the queue cannot be read.

## Alerts

No alert exists: the service runs only on a local machine and has no alerting. A growing backlog is noticed only if someone looks.

## Operational security

- No patient data in the logs.
- The external system is simulated; a real one would receive clinical data and must be protected then.

## Expected result

The team can tell whether the service keeps up with what arrives.

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md) · [Rules](./rules.md) · [Scenarios](./scenarios.md)
