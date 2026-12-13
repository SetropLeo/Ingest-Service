# Diagram — Use case of Check service health

> Maintained by the diagramming step (`docs-features-diagramming`), based on `README.md`/`user-story.md`/`permissions.md`. Answers: who takes part, what each actor wants to do, which capabilities are part of this feature. It does not represent the order of steps or detailed rules — those are in [flow.md](./flow.md)/[rules.md](../rules.md).

```mermaid
flowchart TD
    P(("Person running the service")) --> U1["Ask whether it is alive"]
    P --> U2["Ask whether it is ready"]
    L(("Local environment")) --> U2
```

No role is enforced: any caller who can reach the service can ask.

## Related documents

- [Feature README](../README.md)
- [Permissions](../permissions.md)
- [Flow](./flow.md)
