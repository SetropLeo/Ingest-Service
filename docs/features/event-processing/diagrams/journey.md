# Diagram — Journey: Event processing

> Maintained by the diagramming step (`docs-features-diagramming`). Shows how the features of this journey relate to each other. For this journey's relationship with the *other* journeys of the product, see [interactions.md](./interactions.md).

```mermaid
flowchart TD
    A(("Accepted event")) --> B["Process events in order"]
    B -->|"processing cut off"| C["Recover interrupted processing"]
    B -->|"attempt failed"| D["Retry failed events"]
    C -->|"taken over, processing goes on"| B
    C -->|"taken too many times"| D
    D -->|"retry due, picked up by take-over"| C
    D -->|"put back by a person"| B
    B -->|"answer recorded"| E["Event processed"]
```

## Related documents

- [Journey overview](../overview.md)
- [Interactions with other journeys](./interactions.md)
