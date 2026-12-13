# Journey: Event intake

## Diagrams

- [Journey diagram](./diagrams/journey.md) — how the features of this journey relate to each other.
- [Interactions with other journeys](./diagrams/interactions.md) — how this journey connects with the rest of the product.

## Objective

Let an external system hand over a patient event and know at once, without waiting for it to be processed, that the event is safely kept and will be counted once.

## Audience

External systems that send patient events, such as health record systems and monitoring devices, and the people who integrate them. The service does not identify its callers.

## Features

- [Receive an event](./receive-event/user-story.md)

## Success indicators

No target is defined and the service collects none of these as metrics. They are what shows the journey working, and the [demonstration](../../../README.md#see-it-hold-up) checks the first two on a local machine.

- Every event the service accepted is kept.
- An event sent more than once is kept once.
- A sender gets its answer without waiting for the processing.
