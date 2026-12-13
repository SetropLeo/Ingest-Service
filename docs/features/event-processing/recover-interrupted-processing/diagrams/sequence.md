# Diagram — Sequence of Recover interrupted processing

> Maintained by the diagramming step (`docs-features-diagramming`), based on `diagrams/flow.md`, `backend.md`, `infra.md`. **Non-technical language** — generic role/system names (User, Backend, Database, External service), never a real class/function/file/library name. If you need the real technical name of a system, it lives in the GitHub issue opened when implementation starts, not here.

```mermaid
sequenceDiagram
    participant First as First service instance
    participant Storage
    participant Second as Second service instance
    participant External as External system
    First->>Storage: Take the event for a limited time
    Note over First: Dies or stalls
    Second->>Storage: Take over events whose time ran out
    Storage-->>Second: The event, with one more attempt
    Second->>External: Handle this event again
    External-->>Second: Answer
    Second->>Storage: Record the answer
    opt The first instance comes back
        First->>Storage: Record a late answer
        Storage-->>First: Refused
    end
```

## Related documents

- [Flow](./flow.md)
- [Service specification](../backend.md)
- [Operational specification](../infra.md)
