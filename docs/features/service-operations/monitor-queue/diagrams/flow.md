# Diagram — Flow of Monitor the queue

> Step-by-step written by `general-writing-user-story`; Mermaid diagram added by the diagramming step (`docs-features-diagramming`) right after, in the same file. For the use case (who takes part, what each actor wants), see [use-case.md](./use-case.md); for the interaction between systems, see [sequence.md](./sequence.md).

## Preconditions

- The service is running.
- The storage answers.

## Entry point

The flow can start when:

- A person asks the service for the state of the queue.

## Main flow

1. The person asks for the state of the queue.
2. The service counts the waiting, being processed and failed events and finds the oldest waiting one.
3. The service answers with the three counts and the age of the oldest waiting event, in whole seconds.

## Expected result

The person sees the current state of the queue, with no data of any patient.

## Alternative flows

### FA-01 — Nothing is waiting

1. No event is waiting.
2. The waiting count is zero and the age is empty (null).

## Error flows

### FE-01 — Storage unavailable

1. The service cannot read the queue.
2. It answers with a general server error, not with "temporarily unavailable".

## Diagram

```mermaid
flowchart TD
    A(("Person asks for the queue state")) --> B{"Storage answers?"}
    B -->|"No"| C["General server error"]
    B -->|"Yes"| D["Count waiting, being processed and failed events"]
    D --> E{"Any event waiting?"}
    E -->|"Yes"| F["Answer with counts and age of the oldest"]
    E -->|"No"| G["Answer with counts and an empty age"]
```

## Related documents

- [Feature README](../README.md)
- [Rules](../rules.md)
- [Use case](./use-case.md)
- [Sequence](./sequence.md)
