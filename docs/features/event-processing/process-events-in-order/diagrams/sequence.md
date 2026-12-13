# Diagram — Sequence of Process events in order

> Maintained by the diagramming step (`docs-features-diagramming`), based on `diagrams/flow.md`, `backend.md`, `infra.md`. **Non-technical language** — generic role/system names (User, Backend, Database, External service), never a real class/function/file/library name. If you need the real technical name of a system, it lives in the GitHub issue opened when implementation starts, not here.

```mermaid
sequenceDiagram
    participant Service
    participant Storage
    participant External as External system
    Service->>Storage: Which patient is ready?
    Storage-->>Service: A free patient
    Service->>Storage: Take the earliest event of the patient
    Storage-->>Service: Event taken
    Service->>External: Handle this event
    External-->>Service: Answer
    Service->>Storage: Was a newer event of the patient processed?
    Storage-->>Service: Yes or no
    Service->>Storage: Record answer and out-of-order mark
```

## Related documents

- [Flow](./flow.md)
- [Service specification](../backend.md)
- [Operational specification](../infra.md)
