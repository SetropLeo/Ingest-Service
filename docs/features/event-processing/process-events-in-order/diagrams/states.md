# Diagram — States of Process events in order

> Maintained by the diagramming step (`docs-features-diagramming`). It only exists when the feature has an entity or process with relevant named states — if it does not, this file is not created (see `docs-features-diagramming/SKILL.md`).

```mermaid
stateDiagram-v2
    state "Waiting" as Waiting
    state "Being processed" as Processing
    state "Processed" as Processed
    state "Failed" as Failed
    [*] --> Waiting: event accepted
    Waiting --> Processing: patient free and ready
    Processing --> Processed: external system answered
    Processing --> Processing: retry or take-over
    Processing --> Failed: attempts used up
    Failed --> Waiting: put back by a person
    Processed --> [*]
```

Forbidden or irreversible transitions:

- A processed event never changes state again, also when the same event is sent again.
- A waiting event cannot go straight to processed or failed.
- A failed event leaves that state only when a person puts it back.

## Related documents

- [Feature README](../README.md)
- [Rules](../rules.md)
- [Flow](./flow.md)
