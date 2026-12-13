# Diagram — User experience of Process events in order

> Maintained by the diagramming step (`docs-features-diagramming`). Shows the experience *perceived by the user* in this feature (step by step from their point of view, not the system's process — that is [flow.md](./flow.md)). Do not confuse it with `<journey>/diagrams/journey.md` (the features of a whole journey, among themselves) — this file is about the experience *inside this specific feature*.

A flowchart is used instead of the Mermaid `journey` type: that type needs a satisfaction score for each step, and no user research exists to support one.

```mermaid
flowchart TD
    A["My event was accepted"] --> B["It is processed in the background, with no news to me"]
    B --> C["Events of my patient are applied one at a time, in order"]
    C --> D{"Did it arrive after a newer one was applied?"}
    D -->|"Yes"| E["It is applied and marked, I am not told"]
    D -->|"No"| F["It is applied in its place"]
```

## Related documents

- [Feature README](../README.md)
- [Flow](./flow.md)
