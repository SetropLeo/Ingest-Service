# Diagram — Use case of Monitor the queue

> Maintained by the diagramming step (`docs-features-diagramming`), based on `README.md`/`user-story.md`/`permissions.md`. Answers: who takes part, what each actor wants to do, which capabilities are part of this feature. It does not represent the order of steps or detailed rules — those are in [flow.md](./flow.md)/[rules.md](../rules.md).

```mermaid
flowchart TD
    P(("Person running the service")) --> U1["See the state of the queue"]
```

No role is enforced: any caller who can reach the service can see it.

## Related documents

- [Feature README](../README.md)
- [Permissions](../permissions.md)
- [Flow](./flow.md)
