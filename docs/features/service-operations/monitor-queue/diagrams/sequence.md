# Diagram — Sequence of Monitor the queue

> Maintained by the diagramming step (`docs-features-diagramming`), based on `diagrams/flow.md`, `backend.md`, `infra.md`. **Non-technical language** — generic role/system names (User, Backend, Database, External service), never a real class/function/file/library name. If you need the real technical name of a system, it lives in the GitHub issue opened when implementation starts, not here.

```mermaid
sequenceDiagram
    participant Person as Person running the service
    participant Service
    participant Storage
    Person->>Service: How is the queue?
    Service->>Storage: Count events and find the oldest waiting one
    alt Storage answers
        Storage-->>Service: Counts and arrival moment
        Service-->>Person: Counts and age
    else Storage unavailable
        Service-->>Person: General server error
    end
```

## Related documents

- [Flow](./flow.md)
- [Service specification](../backend.md)
- [Operational specification](../infra.md)
