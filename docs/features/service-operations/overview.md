# Journey: Service operations

## Diagrams

- [Journey diagram](./diagrams/journey.md) — how the features of this journey relate to each other.
- [Interactions with other journeys](./diagrams/interactions.md) — how this journey connects with the rest of the product.

## Objective

Let whoever runs the service tell whether it is running, whether it can keep events, and whether it is keeping up with what arrives.

## Audience

The people who run the service, and the local environment that starts it and checks its health. There are no roles and no authentication.

## Features

- [Monitor the queue](./monitor-queue/user-story.md)
- [Check service health](./check-service-health/user-story.md)

## Success indicators

No target is defined and nothing collects these over time. They are what shows the journey working.

- A person can tell from one look whether events are waiting, running or failed.
- A service that cannot reach its storage reports that it is not ready.
- A running service is not reported as dead only because its storage is unavailable.
