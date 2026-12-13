# Diagram — Use case of Recover interrupted processing

> Maintained by the diagramming step (`docs-features-diagramming`), based on `README.md`/`user-story.md`/`permissions.md`. Answers: who takes part, what each actor wants to do, which capabilities are part of this feature. It does not represent the order of steps or detailed rules — those are in [flow.md](./flow.md)/[rules.md](../rules.md).

```mermaid
flowchart TD
    S(("Service")) --> U1["Take over abandoned events"]
    S --> U2["Refuse a late result"]
    P(("Person running the service")) --> U3["Stop and start the service"]
    L(("Local environment")) --> U4["Restart a dead process"]
```

## Related documents

- [Feature README](../README.md)
- [Permissions](../permissions.md)
- [Flow](./flow.md)
