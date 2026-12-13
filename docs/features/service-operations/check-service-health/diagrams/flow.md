# Diagram — Flow of Check service health

> Step-by-step written by `general-writing-user-story`; Mermaid diagram added by the diagramming step (`docs-features-diagramming`) right after, in the same file. For the use case (who takes part, what each actor wants), see [use-case.md](./use-case.md); for the interaction between systems, see [sequence.md](./sequence.md).

## Preconditions

- The service finished starting. While it cannot reach the storage at startup it does not answer at all, and it stops with an error after about half a minute.

## Entry point

The flow can start when:

- A person or the local environment asks one of the two checks.

## Main flow

1. The caller asks whether the service is ready.
2. The service tests the storage, waiting at most 2 seconds.
3. The storage answers and the service reports that it is ready.

## Expected result

The caller knows whether the service is alive and whether it can reach its storage.

## Alternative flows

### FA-01 — Liveness

1. The caller asks whether the service is running.
2. The service answers that it is, without testing anything else, even when the storage is down.

## Error flows

### FE-01 — Storage unavailable

1. The storage does not answer in time.
2. The service reports that it is not ready. It is still alive.

### FE-02 — Service not running

1. The process is stopped or still starting.
2. Neither check gets an answer.

## Diagram

```mermaid
flowchart TD
    A(("Caller asks")) --> B{"Service running?"}
    B -->|"No or still starting"| C["No answer"]
    B -->|"Yes"| D{"Which check?"}
    D -->|"Alive"| E["Reports alive"]
    D -->|"Ready"| F{"Storage answers within 2 seconds?"}
    F -->|"Yes"| G["Reports ready"]
    F -->|"No"| H["Reports not ready"]
```

## Related documents

- [Feature README](../README.md)
- [Rules](../rules.md)
- [Use case](./use-case.md)
- [Sequence](./sequence.md)
