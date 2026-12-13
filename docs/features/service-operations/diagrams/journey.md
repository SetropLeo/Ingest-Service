# Diagram — Journey: Service operations

> Maintained by the diagramming step (`docs-features-diagramming`). Shows how the features of this journey relate to each other. For this journey's relationship with the *other* journeys of the product, see [interactions.md](./interactions.md).

```mermaid
flowchart TD
    A(("Person running the service")) --> B{"What do they want to know?"}
    B -->|"Is it alive and ready?"| C["Check service health"]
    B -->|"Is it keeping up?"| D["Monitor the queue"]
    C -->|"ready, so look at the queue"| D
    D -->|"server error, so check health"| C
```

## Related documents

- [Journey overview](../overview.md)
- [Interactions with other journeys](./interactions.md)
