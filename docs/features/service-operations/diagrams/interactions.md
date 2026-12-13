# Diagram — Interactions of the Service operations journey with other journeys

> Maintained by the diagramming step (`docs-features-diagramming`). Shows only this journey's connections with the others — for the complete product diagram, see [system-map.md](../../system-map.md); for this journey's internal diagram, see [journey.md](./journey.md).

```mermaid
flowchart TD
    subgraph This["Service operations"]
        F1["Monitor the queue"]
        F2["Check service health"]
    end
    I["Event intake"]
    P["Event processing"]
    I -->|"waiting events are counted"| F1
    P -->|"running and failed events are counted"| F1
    F1 -->|"failed count leads a person to retry"| P
    F2 -.->|"tests the storage that intake needs"| I
```

## Identified connections

| Related journey | Direction | Reason (grounded in which document) |
|---|---|---|
| [Event intake](../../event-intake/overview.md) | Incoming to this | [Monitor the queue, dependencies](../monitor-queue/dependencies.md) |
| [Event intake](../../event-intake/overview.md) | Outgoing from this | [Check service health, dependencies](../check-service-health/dependencies.md) |
| [Event processing](../../event-processing/overview.md) | Incoming to this | [Monitor the queue, dependencies](../monitor-queue/dependencies.md) |
| [Event processing](../../event-processing/overview.md) | Outgoing from this | [Retry failed events, user story](../../event-processing/retry-failed-events/user-story.md) |

## Related documents

- [Journey overview](../overview.md)
- [Journey internal diagram](./journey.md)
- [System map](../../system-map.md)
