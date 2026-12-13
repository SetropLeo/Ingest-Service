# Diagram — Interactions of the Event processing journey with other journeys

> Maintained by the diagramming step (`docs-features-diagramming`). Shows only this journey's connections with the others — for the complete product diagram, see [system-map.md](../../system-map.md); for this journey's internal diagram, see [journey.md](./journey.md).

```mermaid
flowchart TD
    subgraph This["Event processing"]
        F1["Process events in order"]
        F3["Retry failed events"]
    end
    I["Event intake"]
    O["Service operations"]
    I -->|"accepted events"| F1
    F1 -->|"waiting and running events are counted"| O
    F3 -->|"failed events are counted"| O
    O -->|"failed count leads a person to retry"| F3
```

## Identified connections

| Related journey | Direction | Reason (grounded in which document) |
|---|---|---|
| [Event intake](../../event-intake/overview.md) | Incoming to this | [Process events in order, dependencies](../process-events-in-order/dependencies.md) |
| [Service operations](../../service-operations/overview.md) | Outgoing from this | [Process events in order](../process-events-in-order/dependencies.md) and [Retry failed events](../retry-failed-events/dependencies.md), dependencies |
| [Service operations](../../service-operations/overview.md) | Incoming to this | [Retry failed events, user story](../retry-failed-events/user-story.md) |

## Related documents

- [Journey overview](../overview.md)
- [Journey internal diagram](./journey.md)
- [System map](../../system-map.md)
