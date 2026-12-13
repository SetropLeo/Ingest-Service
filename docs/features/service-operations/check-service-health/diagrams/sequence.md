# Diagram — Sequence of Check service health

> Maintained by the diagramming step (`docs-features-diagramming`), based on `diagrams/flow.md`, `backend.md`, `infra.md`. **Non-technical language** — generic role/system names (User, Backend, Database, External service), never a real class/function/file/library name. If you need the real technical name of a system, it lives in the GitHub issue opened when implementation starts, not here.

```mermaid
sequenceDiagram
    participant Caller as Person or local environment
    participant Service
    participant Storage
    Caller->>Service: Are you alive?
    Service-->>Caller: Alive
    Caller->>Service: Are you ready?
    Service->>Storage: Are you there?
    alt Storage answers in time
        Storage-->>Service: Yes
        Service-->>Caller: Ready
    else No answer in time
        Service-->>Caller: Not ready
    end
```

## Related documents

- [Flow](./flow.md)
- [Service specification](../backend.md)
- [Operational specification](../infra.md)
