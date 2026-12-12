# Diagram — Interactions of the [Journey name] journey with other journeys

> Maintained by the diagramming step (`docs-features-diagramming`). Shows only this journey's connections with the others — for the complete product diagram, see [system-map.md](../../system-map.md); for this journey's internal diagram, see [journey.md](./journey.md).

```mermaid
flowchart TD
    subgraph This["[Journey name]"]
        F1[Feature of this journey]
    end
    Other[Related journey] -->|real reason for the dependency| F1
```

If this journey has no real dependency yet, documented in `<feature>/diagrams/flow.md`/`overview.md`, with another journey: **do not invent a connection** — describe that explicitly below instead of drawing an empty diagram.

## Identified connections

| Related journey | Direction | Reason (grounded in which document) |
|---|---|---|
| [Related journey name](../../<journey>/overview.md) | Incoming to this / Outgoing from this | Reference to the `diagrams/flow.md`/`overview.md` that evidences the dependency |

## Related documents

- [Journey overview](../overview.md)
- [Journey internal diagram](./journey.md)
- [System map](../../system-map.md)
