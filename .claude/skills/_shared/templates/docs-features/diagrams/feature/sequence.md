# Diagram — Sequence of [Feature name]

> Maintained by the diagramming step (`docs-features-diagramming`), based on `diagrams/flow.md`, `backend.md`, `infra.md`. **Non-technical language** — generic role/system names (User, Backend, Database, External service), never a real class/function/file/library name. If you need the real technical name of a system, it lives in the GitHub issue opened when implementation starts, not here.

```mermaid
sequenceDiagram
    participant User as User
    participant Backend
    User->>Backend: Request (in business language)
    Backend-->>User: Response (in business language)
```

## Variant "no interaction between systems"

Use this text in place of the diagram above when the feature does not involve exchanging information between systems (rare):

> This feature does not involve exchanging information between systems — all the interaction happens inside a single platform, with no external call relevant to the business.

## Related documents

- [Flow](./flow.md)
- [Service specification](../backend.md)
- [Operational specification](../infra.md)
