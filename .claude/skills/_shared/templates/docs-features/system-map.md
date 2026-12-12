# System map — [Product name]

> Maintained by the skill `docs-features-diagramming`. Shows how the journeys of `docs/features/` connect to each other — not the internal step-by-step of any of them. For a journey's internal diagram, see `<journey>/diagrams/journey.md`; for the relationship of a specific journey with the others, see `<journey>/diagrams/interactions.md`.

```mermaid
flowchart TD
    subgraph J1["Journey 1"]
        F1["Feature 1"]
    end
    subgraph J2["Journey 2"]
        F2["Feature 2"]
    end
    F1 -->|"real reason for the transition"| F2
```

## Journeys

| Journey | Description | Internal diagram | Interactions |
|---|---|---|---|
| [Journey name](./<journey>/overview.md) | Short description | [journey.md](./<journey>/diagrams/journey.md) | [interactions.md](./<journey>/diagrams/interactions.md) |

## Related documents

- [Journey catalog](./README.md)
