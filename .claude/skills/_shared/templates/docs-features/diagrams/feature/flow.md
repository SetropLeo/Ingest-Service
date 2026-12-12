# Diagram — Flow of [Feature name]

> Step-by-step written by `general-writing-user-story`; Mermaid diagram added by the diagramming step (`docs-features-diagramming`) right after, in the same file. For the use case (who takes part, what each actor wants), see [use-case.md](./use-case.md); for the interaction between systems, see [sequence.md](./sequence.md).

## Preconditions

- [Condition required before the flow can start]

## Entry point

The flow can start when:

- [Entry situation 1]

## Main flow

1. [Step 1]
2. [Step 2]

## Expected result

[What must be true at the end of the main flow.]

## Alternative flows

### FA-01 — [Alternative flow name]

1. [Step 1]

## Error flows

### FE-01 — [Error situation name]

1. [Step 1]

## Diagram

```mermaid
flowchart TD
    A[Start] --> B{Decision}
    B -->|Yes| C[Expected result]
    B -->|No| D[Error flow]
```

## Related documents

- [Feature README](../README.md)
- [Rules](../rules.md)
- [Use case](./use-case.md)
- [Sequence](./sequence.md)
