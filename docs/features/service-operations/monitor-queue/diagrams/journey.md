# Diagram — User experience of Monitor the queue

> Maintained by the diagramming step (`docs-features-diagramming`). Shows the experience *perceived by the user* in this feature (step by step from their point of view, not the system's process — that is [flow.md](./flow.md)). Do not confuse it with `<journey>/diagrams/journey.md` (the features of a whole journey, among themselves) — this file is about the experience *inside this specific feature*.

A flowchart is used instead of the Mermaid `journey` type: that type needs a satisfaction score for each step, and no user research exists to support one.

```mermaid
flowchart TD
    A["I ask how the queue is"] --> B{"What do I see?"}
    B -->|"Age keeps growing"| C["I check whether the service is behind or a patient is held"]
    B -->|"Failed above zero"| D["I look into retrying"]
    B -->|"Nothing unusual"| E["I do nothing"]
    B -->|"Server error"| F["I check the service health"]
```

## Related documents

- [Feature README](../README.md)
- [Flow](./flow.md)
