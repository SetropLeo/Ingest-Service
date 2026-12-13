# Diagram — Use case of Process events in order

> Maintained by the diagramming step (`docs-features-diagramming`), based on `README.md`/`user-story.md`/`permissions.md`. Answers: who takes part, what each actor wants to do, which capabilities are part of this feature. It does not represent the order of steps or detailed rules — those are in [flow.md](./flow.md)/[rules.md](../rules.md).

```mermaid
flowchart TD
    S(("Service")) --> U1["Process waiting events"]
    S --> U2["Keep the order of each patient"]
    S --> U3["Mark an event applied too late"]
    X(("External system")) --> U1
```

The sender takes no action in this feature.

## Related documents

- [Feature README](../README.md)
- [Permissions](../permissions.md)
- [Flow](./flow.md)
