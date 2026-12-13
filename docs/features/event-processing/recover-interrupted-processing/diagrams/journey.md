# Diagram — User experience of Recover interrupted processing

> Maintained by the diagramming step (`docs-features-diagramming`). Shows the experience *perceived by the user* in this feature (step by step from their point of view, not the system's process — that is [flow.md](./flow.md)). Do not confuse it with `<journey>/diagrams/journey.md` (the features of a whole journey, among themselves) — this file is about the experience *inside this specific feature*.

A flowchart is used instead of the Mermaid `journey` type: that type needs a satisfaction score for each step, and no user research exists to support one.

```mermaid
flowchart TD
    A["The service stops or crashes"] --> B["I start it again, or the local environment does"]
    B --> C["Interrupted events finish on their own"]
    C --> D{"Was one taken too many times?"}
    D -->|"Yes"| E["It shows as failed and I retry it"]
    D -->|"No"| F["I have nothing to repair"]
```

## Related documents

- [Feature README](../README.md)
- [Flow](./flow.md)
