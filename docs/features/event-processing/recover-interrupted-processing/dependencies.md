# Dependencies — Recover interrupted processing

## Required features

- [Process events in order](../process-events-in-order/README.md): the processing being recovered.

## Domains/journeys involved

- [Event processing](../overview.md)

## External services

- The database that stores the events and their ownership.
- The external system, which may receive an event again.
- The local environment, for restarting and stopping the service.

## Required data

- Events marked as being processed, with their owner and time limit.

## Events produced

- An event taken over and later processed, or marked failed.

## Events consumed

- A request to stop the service.

## Affected features

- [Retry failed events](../retry-failed-events/README.md): uses the same take-over to run a due retry.

## Dependency risks

- A time limit shorter than the external call would let two workers call at once; the service refuses to start with such values.
- An external system that does not ignore repeats would apply an event twice.
- Clocks that disagree make take-overs happen too early or too late.

## Related documents

- [Feature README](./README.md)
- [Service specification](./backend.md)
