# Operational specification — Monitor the queue

> Written in business language — no code, no class/file/component names, no technology. See "Writing rules" in `docs-features-conventions.md`.

## Applicability

This feature does not require new operational conditions.

## Justification

The state is computed from the stored events when asked. Nothing extra has to run, and no metrics, dashboard or alert exists for it.

## Future impacts

Counting waiting events takes about 100 ms per 160,000 and would pass the 1-second limit of the storage near a million, when the request would fail. Collecting the values over time, alerting on them and protecting the request would add operational conditions.

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md) · [Rules](./rules.md) · [Scenarios](./scenarios.md)
