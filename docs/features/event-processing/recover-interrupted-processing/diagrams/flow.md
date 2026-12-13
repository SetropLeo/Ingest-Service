# Diagram — Flow of Recover interrupted processing

> Step-by-step written by `general-writing-user-story`; Mermaid diagram added by the diagramming step (`docs-features-diagramming`) right after, in the same file. For the use case (who takes part, what each actor wants), see [use-case.md](./use-case.md); for the interaction between systems, see [sequence.md](./sequence.md).

## Preconditions

- An event is being processed and its worker stops or stalls.
- An instance of the service is running, or is started later, with access to the same storage.

## Entry point

The flow can start when:

- The process is killed, crashes or stalls while an event is being processed.
- The service is asked to stop.

## Main flow

1. A worker takes an event and owns it for a limited time (30 seconds by default).
2. The worker dies before recording a result.
3. The time runs out. The event is still marked as being processed, so its patient stays busy.
4. An instance with room for more work takes the event over, before any waiting event, and adds one to its attempts.
5. It calls the external system again with the same identifier and records the answer.

## Expected result

The event ends processed with one recorded result, and no later event of the patient went before it.

## Alternative flows

### FA-01 — Graceful stop

1. The service is asked to stop.
2. It takes no new event and waits up to 10 seconds for the running ones to finish and record their results.
3. What is still running is left to be taken over when its time runs out.

### FA-02 — Restart by the local environment

1. A process dies on its own.
2. The local environment starts it again and it goes on with the queue, including the abandoned events. A container stopped or killed by hand is not restarted.

## Error flows

### FE-01 — Worker that lost its event answers late

1. A stalled worker comes back after its event was taken over.
2. Its result, or failure, is refused and a warning is logged. Only the current owner records.

### FE-02 — Event taken more times than allowed

1. Workers keep dying on the same event until it was taken more times than the limit (10 by default).
2. The event is marked failed without calling the external system. It holds its patient until someone retries it (see [Retry failed events](../../retry-failed-events/diagrams/flow.md)).

## Diagram

```mermaid
flowchart TD
    A(("Event being processed")) --> B{"What happens to the service?"}
    B -->|"Asked to stop"| C["Take no new event and wait up to 10 seconds"]
    C --> D{"Finished in time?"}
    D -->|"Yes"| E["Result recorded"]
    D -->|"No"| F["Ownership time runs out"]
    B -->|"Dies or stalls"| F
    F --> G["An instance takes the event over and counts an attempt"]
    G --> H{"More attempts than allowed?"}
    H -->|"Yes"| I["Marked failed, patient held"]
    H -->|"No"| J[["Call the external system again"]]
    J --> K["Result recorded by the current owner only"]
```

## Related documents

- [Feature README](../README.md)
- [Rules](../rules.md)
- [Use case](./use-case.md)
- [Sequence](./sequence.md)
