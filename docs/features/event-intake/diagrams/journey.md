# Diagram — Journey: Event intake

> Maintained by the diagramming step (`docs-features-diagramming`). Shows how the features of this journey relate to each other. For this journey's relationship with the *other* journeys of the product, see [interactions.md](./interactions.md).

```mermaid
flowchart TD
    A(("Sender has an event")) --> B["Receive an event"]
    B -->|"refused or not stored"| A
    B -->|"accepted"| C["Event waits to be processed"]
```

The journey has a single feature.

## Related documents

- [Journey overview](../overview.md)
- [Interactions with other journeys](./interactions.md)
