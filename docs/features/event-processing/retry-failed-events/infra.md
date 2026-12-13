# Operational specification — Retry failed events

> Written in business language — no code, no class/file/component names, no technology. See "Writing rules" in `docs-features-conventions.md`.

## Objective

Keep failed events visible so that a person can act.

## Availability

- Automatic retries need the service and its storage running.
- Manual retry is available while the service runs and the storage answers.

## Monitoring

The following can be tracked today. Nothing collects it automatically.

- The failed count (see [Monitor the queue](../../service-operations/monitor-queue/README.md)).
- Log lines for each failed attempt and each event given up. The service shows the identifier of a failed event nowhere else, so losing them means looking in the storage.

## Alerts

No alert exists: the service runs only on a local machine and has no alerting. A failed event waits until someone looks.

## Operational security

- The manual retry is open to anyone who can reach the service; this is not acceptable outside local use.

## Expected result

The person running the service can learn which event failed, fix the cause and put it back. After an outage of the external system longer than about 20 minutes, each held patient needs one manual retry.

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md) · [Rules](./rules.md) · [Scenarios](./scenarios.md)
