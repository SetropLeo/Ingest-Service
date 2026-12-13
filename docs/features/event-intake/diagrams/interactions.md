# Diagram — Interactions of the Event intake journey with other journeys

> Maintained by the diagramming step (`docs-features-diagramming`). Shows only this journey's connections with the others — for the complete product diagram, see [system-map.md](../../system-map.md); for this journey's internal diagram, see [journey.md](./journey.md).

```mermaid
flowchart TD
    subgraph This["Event intake"]
        F1["Receive an event"]
    end
    P["Event processing"]
    O["Service operations"]
    F1 -->|"accepted events wait to be processed"| P
    F1 -->|"waiting events are counted"| O
    O -.->|"readiness tests the storage that intake needs"| F1
```

## Identified connections

| Related journey | Direction | Reason (grounded in which document) |
|---|---|---|
| [Event processing](../../event-processing/overview.md) | Outgoing from this | [Receive an event, dependencies](../receive-event/dependencies.md) |
| [Service operations](../../service-operations/overview.md) | Outgoing from this | [Receive an event, dependencies](../receive-event/dependencies.md) |
| [Service operations](../../service-operations/overview.md) | Incoming to this | [Check service health, dependencies](../../service-operations/check-service-health/dependencies.md) |

## Related documents

- [Journey overview](../overview.md)
- [Journey internal diagram](./journey.md)
- [System map](../../system-map.md)
