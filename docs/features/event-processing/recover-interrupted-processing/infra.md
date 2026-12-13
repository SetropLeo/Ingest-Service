# Operational specification — Recover interrupted processing

> Written in business language — no code, no class/file/component names, no technology. See "Writing rules" in `docs-features-conventions.md`.

## Objective

Make sure a stopped or dead service comes back and can finish what it left.

## Availability

- The local environment starts again a service process that died; one stopped or killed by hand stays stopped.
- It gives a stopping service 15 seconds, longer than the 10 seconds used to finish running events.
- The events survive a restart of the service because they are stored outside it.

## Monitoring

The following can be tracked today. Nothing collects it automatically.

- Log lines for events left running at a stop, refused late results and events given up.

## Alerts

No alert exists: the service runs only on a local machine and has no alerting. A service that stays down is noticed only by someone looking.

## Operational security

- The clocks of the machines running the service must agree within a few seconds.

## Expected result

After a crash or restart the queue drains again without manual work. Out-of-memory kills and a reboot of the machine were not tested.

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md) · [Rules](./rules.md) · [Scenarios](./scenarios.md)
