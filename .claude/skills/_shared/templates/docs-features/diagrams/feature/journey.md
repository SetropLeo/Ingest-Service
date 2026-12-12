# Diagram — User experience of [Feature name]

> Maintained by the diagramming step (`docs-features-diagramming`). Shows the experience *perceived by the user* in this feature (step by step from their point of view, not the system's process — that is [flow.md](./flow.md)). Do not confuse it with `<journey>/diagrams/journey.md` (the features of a whole journey, among themselves) — this file is about the experience *inside this specific feature*.

```mermaid
journey
    title Experience in [Feature name]
    section [Step 1]
      User action: 5: User
    section [Step 2]
      Another action: 3: User
```

If the Mermaid `journey` type does not represent this feature's experience well (few steps, more decision than sequence), use `flowchart TD` instead — same rule as "Why each diagram type" in `docs-features-diagramming/SKILL.md`.

## Related documents

- [Feature README](../README.md)
- [Flow](./flow.md)
