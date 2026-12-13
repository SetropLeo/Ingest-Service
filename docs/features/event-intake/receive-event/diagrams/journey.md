# Diagram — User experience of Receive an event

> Maintained by the diagramming step (`docs-features-diagramming`). Shows the experience *perceived by the user* in this feature (step by step from their point of view, not the system's process — that is [flow.md](./flow.md)). Do not confuse it with `<journey>/diagrams/journey.md` (the features of a whole journey, among themselves) — this file is about the experience *inside this specific feature*.

A flowchart is used instead of the Mermaid `journey` type: that type needs a satisfaction score for each step, and no user research exists to support one.

```mermaid
flowchart TD
    A["I send an event"] --> B{"What is the answer?"}
    B -->|"Accepted"| C["I keep the identifier and move on"]
    B -->|"Refused"| D["I correct the event"]
    B -->|"Could not be stored, or no answer"| E["I send it again"]
    D --> A
    E --> A
```

## Related documents

- [Feature README](../README.md)
- [Flow](./flow.md)
