# Diagram — Sequence of Retry failed events

> Maintained by the diagramming step (`docs-features-diagramming`), based on `diagrams/flow.md`, `backend.md`, `infra.md`. **Non-technical language** — generic role/system names (User, Backend, Database, External service), never a real class/function/file/library name. If you need the real technical name of a system, it lives in the GitHub issue opened when implementation starts, not here.

```mermaid
sequenceDiagram
    participant Person as Person running the service
    participant Service
    participant Storage
    participant External as External system
    Service->>External: Handle this event
    External-->>Service: Failure
    Service->>Storage: Record the error name and the next attempt
    Note over Service,Storage: Repeated with growing waits
    Service->>External: Last attempt
    External-->>Service: Failure
    Service->>Storage: Mark the event failed
    Note over Person,Service: The person reads the identifier in the logs
    Person->>Service: Try this event again
    Service->>Storage: Put the failed event back
    Storage-->>Service: Done
    Service-->>Person: Accepted
```

## Related documents

- [Flow](./flow.md)
- [Service specification](../backend.md)
- [Operational specification](../infra.md)
