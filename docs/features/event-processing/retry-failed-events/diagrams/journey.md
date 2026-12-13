# Diagram — User experience of Retry failed events

> Maintained by the diagramming step (`docs-features-diagramming`). Shows the experience *perceived by the user* in this feature (step by step from their point of view, not the system's process — that is [flow.md](./flow.md)). Do not confuse it with `<journey>/diagrams/journey.md` (the features of a whole journey, among themselves) — this file is about the experience *inside this specific feature*.

A flowchart is used instead of the Mermaid `journey` type: that type needs a satisfaction score for each step, and no user research exists to support one.

```mermaid
flowchart TD
    A["The failed count is above zero"] --> B["I look for the identifier in the logs"]
    B --> C["I fix the cause"]
    C --> D["I ask for the event to be tried again"]
    D --> E{"Answer"}
    E -->|"Accepted"| F["The patient moves again"]
    E -->|"Not found or not failed"| B
    E -->|"Server error"| G["I try again later"]
```

## Related documents

- [Feature README](../README.md)
- [Flow](./flow.md)
