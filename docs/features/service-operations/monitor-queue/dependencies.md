# Dependencies — Monitor the queue

## Required features

- [Receive an event](../../event-intake/receive-event/README.md)
- [Process events in order](../../event-processing/process-events-in-order/README.md)

## Domains/journeys involved

- [Event intake](../../event-intake/overview.md)
- [Event processing](../../event-processing/overview.md)

## External services

- The database that stores the events.

## Required data

- Stored events with their progress and arrival time.

## Events produced

- None.

## Events consumed

- None: the state is read from the stored events when asked.

## Affected features

- None.

## Dependency risks

- A new progress state of an event would not be counted until added here.
- A very large number of waiting events makes the request fail.

## Related documents

- [Feature README](./README.md)
- [Service specification](./backend.md)
