# Dependencies — Retry failed events

## Required features

- [Process events in order](../process-events-in-order/README.md)
- [Recover interrupted processing](../recover-interrupted-processing/README.md): runs a retry when it is due.

## Domains/journeys involved

- [Service operations](../../service-operations/overview.md): shows the failed count.

## External services

- The external system.
- The database that stores the events.

## Required data

- The identifier of the failed event, taken from the logs.

## Events produced

- A failed event, or an event put back as waiting.

## Events consumed

- A failed attempt.
- A request from a person to try again.

## Affected features

- [Process events in order](../process-events-in-order/README.md): a failed event stops its patient.
- [Monitor the queue](../../service-operations/monitor-queue/README.md): waiting events of a held patient make the oldest age grow.

## Dependency risks

- A long outage of the external system leaves many patients held.
- Without the logs there is no way through the service to find which events failed.

## Related documents

- [Feature README](./README.md)
- [Service specification](./backend.md)
