# Diagram — States of [Feature name]

> Maintained by the diagramming step (`docs-features-diagramming`). It only exists when the feature has an entity or process with relevant named states — if it does not, this file is not created (see `docs-features-diagramming/SKILL.md`).

```mermaid
stateDiagram-v2
    [*] --> InitialState
    InitialState --> NextState: event that causes the transition
    NextState --> [*]
```

Forbidden or irreversible transitions (when they exist, explain them in text — the diagram alone does not make this clear):

- [Forbidden/irreversible transition and why]

## Related documents

- [Feature README](../README.md)
- [Rules](../rules.md)
- [Flow](./flow.md)
