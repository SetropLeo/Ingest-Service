# Journey: Event processing

## Diagrams

- [Journey diagram](./diagrams/journey.md) — how the features of this journey relate to each other.
- [Interactions with other journeys](./diagrams/interactions.md) — how this journey connects with the rest of the product.

## Objective

Get every accepted event handled by the external system and its answer recorded once, with the events of one patient applied in order, even when the service is stopped or the external system fails.

## Audience

The senders, who rely on their events being processed, and the people who run the service, who act when an event cannot be processed.

## Features

- [Process events in order](./process-events-in-order/user-story.md)
- [Recover interrupted processing](./recover-interrupted-processing/user-story.md)
- [Retry failed events](./retry-failed-events/user-story.md)

## Success indicators

No target is defined and the service collects none of these as metrics. They are what shows the journey working, and the [demonstration](../../../README.md#see-it-hold-up) checks the first three on a local machine.

- Every accepted event ends up processed.
- No two events of one patient are processed at the same time.
- An event processed after a newer one of the same patient is always flagged.
- Few events end up failed and wait for a person.
