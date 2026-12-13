# Diagram — Flow of Retry failed events

> Step-by-step written by `general-writing-user-story`; Mermaid diagram added by the diagramming step (`docs-features-diagramming`) right after, in the same file. For the use case (who takes part, what each actor wants), see [use-case.md](./use-case.md); for the interaction between systems, see [sequence.md](./sequence.md).

## Preconditions

- An attempt to process an event failed.
- For a manual retry: the event is failed and the person knows its identifier.

## Entry point

The flow can start when:

- A call to the external system fails, times out, or its result cannot be recorded.
- A person asks for a failed event to be tried again.

## Main flow

1. An attempt fails.
2. The service records the name of the error, never its message, and sets the moment of the next attempt. The event stays being processed and its patient stays busy.
3. When the moment comes, the event is taken and the external system is called again.
4. The call succeeds and the event is recorded as processed.

## Expected result

A temporary failure ends with the event processed. A lasting one ends with the event failed, its patient held, and nothing lost.

## Alternative flows

### FA-01 — Manual retry of a failed event

1. A person finds the identifier of the failed event in the logs.
2. The person asks for it to be tried again.
3. The service puts it back as waiting, with no attempts and no error, and confirms.
4. The patient is free: its earliest waiting event goes first, and the others follow in order.

## Error flows

### FE-01 — Attempts used up

1. The last allowed attempt fails (10 by default).
2. The event is marked failed and a log line names it.
3. Later events of the patient wait. Other patients go on.

### FE-02 — Retry of an unknown event

1. The identifier matches no event.
2. The service answers that the event was not found.

### FE-03 — Retry of an event that is not failed

1. The event is waiting, being processed or processed.
2. The service refuses and changes nothing.

### FE-04 — Storage unavailable during a manual retry

1. The service cannot read or change the event.
2. It answers with a general server error, not with "temporarily unavailable". The person tries again later.

### FE-05 — The failure cannot be recorded

1. The storage does not confirm the retry or the failed mark.
2. The event keeps its current owner until the time runs out and is then taken again.

## Diagram

```mermaid
flowchart TD
    A(("Attempt failed")) --> B{"Failure recorded by storage?"}
    B -->|"No"| C["Taken again when the ownership time runs out"]
    B -->|"Yes"| D{"Attempts left?"}
    D -->|"Yes"| E["Wait, patient held"]
    E --> F[["Call the external system again"]]
    C --> F
    F --> G{"Succeeded?"}
    G -->|"No"| A
    G -->|"Yes"| H["Processed"]
    D -->|"No"| I["Failed, patient held"]
    I --> J["Person asks to try it again"]
    J --> K{"What is the event?"}
    K -->|"Unknown"| L["Not found"]
    K -->|"Not failed"| M["Refused"]
    K -->|"Failed"| N["Waiting again with no attempts"]
    K -->|"Storage down"| O["General server error"]
```

## Related documents

- [Feature README](../README.md)
- [Rules](../rules.md)
- [Use case](./use-case.md)
- [Sequence](./sequence.md)
