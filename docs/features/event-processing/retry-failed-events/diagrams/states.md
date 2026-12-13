# Diagram — States of Retry failed events

> Maintained by the diagramming step (`docs-features-diagramming`). It only exists when the feature has an entity or process with relevant named states — if it does not, this file is not created (see `docs-features-diagramming/SKILL.md`).

```mermaid
stateDiagram-v2
    state "Being processed" as Processing
    state "Failed" as Failed
    state "Waiting" as Waiting
    state "Processed" as Processed
    [*] --> Processing: attempt
    Processing --> Processing: failed attempt, attempts left
    Processing --> Processed: success
    Processing --> Failed: no attempts left
    Failed --> Waiting: put back by a person
    Waiting --> Processing: patient free and ready
    Processed --> [*]
```

Forbidden or irreversible transitions:

- A failed event cannot be discarded or skipped.
- Only a failed event can be put back. A waiting, running or processed event is refused.
- A processed event is never processed again by a manual retry.

## Related documents

- [Feature README](../README.md)
- [Rules](../rules.md)
- [Flow](./flow.md)
