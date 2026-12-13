# Dependencies — Receive an event

## Required features

- None.

## Domains/journeys involved

- [Event processing](../../event-processing/overview.md): takes the stored events.
- [Service operations](../../service-operations/overview.md): counts the waiting events.

## External services

- A database that stores the events.
- The senders, which must resend an event that was not confirmed.

## Required data

- None beyond the event itself.

## Events produced

- A stored event waiting to be processed. It is picked up from the storage; nothing is sent to another system.

## Events consumed

- None.

## Affected features

- [Process events in order](../../event-processing/process-events-in-order/README.md)
- [Monitor the queue](../../service-operations/monitor-queue/README.md)

## Dependency risks

- Changing which information identifies an event would make earlier events and their resends count as different.
- A sender that changes the moment or the data when resending creates a second event.
- Two genuine identical readings are counted as one.
- Data nested about 250 levels deep cannot be stored and is answered as temporarily unavailable, so the sender would resend forever.

## Related documents

- [Feature README](./README.md)
- [Service specification](./backend.md)
