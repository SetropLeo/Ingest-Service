# Diagram — Sequence of Receive an event

> Maintained by the diagramming step (`docs-features-diagramming`), based on `diagrams/flow.md`, `backend.md`, `infra.md`. **Non-technical language** — generic role/system names (User, Backend, Database, External service), never a real class/function/file/library name. If you need the real technical name of a system, it lives in the GitHub issue opened when implementation starts, not here.

```mermaid
sequenceDiagram
    participant Sender
    participant Service
    participant Storage
    Sender->>Service: Send an event
    alt Event wrong or too large
        Service-->>Sender: Refused, with the reason
    else Event well formed
        Service->>Storage: Keep the event once
        alt Storage confirms a new event
            Storage-->>Service: Kept
            Service-->>Sender: Accepted, with the identifier
        else Event already kept
            Storage-->>Service: Already there
            Service->>Storage: Count one more repeat
            Storage-->>Service: Counted
            Service-->>Sender: Accepted, with the same identifier
        else Storage does not confirm
            Service-->>Sender: Could not be stored, send again
        end
    end
```

## Related documents

- [Flow](./flow.md)
- [Service specification](../backend.md)
- [Operational specification](../infra.md)
