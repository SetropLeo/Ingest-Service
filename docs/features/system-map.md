# System map — Ingest Service

> Maintained by the skill `docs-features-diagramming`. Shows how the journeys of `docs/features/` connect to each other — not the internal step-by-step of any of them. For a journey's internal diagram, see `<journey>/diagrams/journey.md`; for the relationship of a specific journey with the others, see `<journey>/diagrams/interactions.md`.

```mermaid
flowchart TD
    subgraph J1["Event intake"]
        F1["Receive an event"]
    end
    subgraph J2["Event processing"]
        F2["Process events in order"]
        F3["Recover interrupted processing"]
        F4["Retry failed events"]
    end
    subgraph J3["Service operations"]
        F5["Monitor the queue"]
        F6["Check service health"]
    end
    F1 -->|"accepted events wait to be processed"| F2
    F1 -->|"waiting events are counted"| F5
    F2 -->|"running events are counted"| F5
    F4 -->|"failed events are counted"| F5
    F5 -->|"failed count leads a person to retry"| F4
    F6 -.->|"tests the storage that intake needs"| F1
```

## Journeys

| Journey | Description | Internal diagram | Interactions |
|---|---|---|---|
| [Event intake](./event-intake/overview.md) | A sender hands over a patient event | [journey.md](./event-intake/diagrams/journey.md) | [interactions.md](./event-intake/diagrams/interactions.md) |
| [Event processing](./event-processing/overview.md) | Accepted events are processed in order | [journey.md](./event-processing/diagrams/journey.md) | [interactions.md](./event-processing/diagrams/interactions.md) |
| [Service operations](./service-operations/overview.md) | State of the queue and health of the service | [journey.md](./service-operations/diagrams/journey.md) | [interactions.md](./service-operations/diagrams/interactions.md) |

## Related documents

- [Journey catalog](./README.md)
