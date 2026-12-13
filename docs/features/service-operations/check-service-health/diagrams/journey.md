# Diagram — User experience of Check service health

> Maintained by the diagramming step (`docs-features-diagramming`). Shows the experience *perceived by the user* in this feature (step by step from their point of view, not the system's process — that is [flow.md](./flow.md)). Do not confuse it with `<journey>/diagrams/journey.md` (the features of a whole journey, among themselves) — this file is about the experience *inside this specific feature*.

A flowchart is used instead of the Mermaid `journey` type: that type needs a satisfaction score for each step, and no user research exists to support one.

```mermaid
flowchart TD
    A["I doubt the service is working"] --> B{"Is it alive?"}
    B -->|"No answer"| C["I start or restart it"]
    B -->|"Alive"| D{"Is it ready?"}
    D -->|"No"| E["I fix the storage"]
    D -->|"Yes"| F["I look at the queue"]
```

## Related documents

- [Feature README](../README.md)
- [Flow](./flow.md)
