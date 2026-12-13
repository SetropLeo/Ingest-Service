# Dependencies — Process events in order

## Required features

- [Receive an event](../../event-intake/receive-event/README.md): creates the events to process.

## Domains/journeys involved

- [Event intake](../../event-intake/overview.md)
- [Service operations](../../service-operations/overview.md)

## External services

- The external system that handles each event (simulated, 5 seconds per call).
- A database that stores the events and works as the queue.

## Required data

- Stored events with patient, moment and arrival time.

## Events produced

- A processed event with the recorded answer and the out-of-order mark. It stays in the storage; nothing is sent to another system.

## Events consumed

- Accepted events.

## Affected features

- [Recover interrupted processing](../recover-interrupted-processing/README.md)
- [Retry failed events](../retry-failed-events/README.md)
- [Monitor the queue](../../service-operations/monitor-queue/README.md)

## Dependency risks

- A slower external system lowers how many events one patient and one instance can advance.
- A call that exceeds the time limit counts as a failure even if the external system went on to apply it.
- A real external system must ignore a repeated event identifier.
- Wrong sender clocks give a wrong order.

## Related documents

- [Feature README](./README.md)
- [Service specification](./backend.md)
