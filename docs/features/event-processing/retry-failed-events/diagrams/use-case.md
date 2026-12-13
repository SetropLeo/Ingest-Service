# Diagram — Use case of Retry failed events

> Maintained by the diagramming step (`docs-features-diagramming`), based on `README.md`/`user-story.md`/`permissions.md`. Answers: who takes part, what each actor wants to do, which capabilities are part of this feature. It does not represent the order of steps or detailed rules — those are in [flow.md](./flow.md)/[rules.md](../rules.md).

```mermaid
flowchart TD
    S(("Service")) --> U1["Retry a failed attempt"]
    S --> U2["Give an event up and hold its patient"]
    P(("Person running the service")) --> U3["Put a failed event back"]
    X(("External system")) --> U1
```

No role is enforced: any caller who can reach the service can put a failed event back.

## Related documents

- [Feature README](../README.md)
- [Permissions](../permissions.md)
- [Flow](./flow.md)
