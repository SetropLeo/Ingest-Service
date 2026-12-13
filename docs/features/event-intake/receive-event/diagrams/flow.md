# Diagram — Flow of Receive an event

> Step-by-step written by `general-writing-user-story`; Mermaid diagram added by the diagramming step (`docs-features-diagramming`) right after, in the same file. For the use case (who takes part, what each actor wants), see [use-case.md](./use-case.md); for the interaction between systems, see [sequence.md](./sequence.md).

## Preconditions

- The service is running and reachable by the sender.
- The storage answers.

## Entry point

The flow can start when:

- A sender sends one event.

## Main flow

1. The sender sends an event with the patient, the type, the data and the moment it happened.
2. The service checks that the four fields are present and well formed and that nothing else was sent.
3. The service derives the identifier of the event from its content.
4. The service stores the event as waiting to be processed, and waits until the storage confirms it is durably written.
5. The service answers that the event was accepted, with its identifier.

## Expected result

The event is stored exactly once, waiting to be processed, and the sender holds its identifier.

## Alternative flows

### FA-01 — Same event sent again

1. The sender sends an event that is already stored, at once or much later, possibly written in another way (fields of the data in another order, the same moment in another time zone).
2. The service recognizes it and adds one to the count of repeats. The stored event and its progress do not change.
3. The service answers that the event was accepted, with the same identifier.

### FA-02 — Same event sent several times at once

1. Several requests carry the same event at the same moment.
2. Only one copy is stored; the others are counted as repeats.
3. Every request is answered with the same identifier.

## Error flows

### FE-01 — Event missing information, wrong or with unknown fields

1. The service refuses the request and names what is wrong.
2. Nothing is stored. The sender has to correct the event and send it again.

### FE-02 — Request too large

1. The request body is over 100 kB.
2. The service refuses it and nothing is stored.

### FE-03 — Storage does not confirm the write

1. The storage is unavailable or does not confirm in time.
2. The service answers that the event could not be stored.
3. The event may or may not have been stored. The sender sends it again, which is safe because a repeat is recognized.

## Diagram

```mermaid
flowchart TD
    A(("Sender sends an event")) --> B{"Request within 100 kB?"}
    B -->|"No"| C["Refused, nothing stored"]
    B -->|"Yes"| D{"Complete and well formed, no unknown field?"}
    D -->|"No"| E["Refused with the problem named, nothing stored"]
    D -->|"Yes"| F["Derive the identifier from the content"]
    F --> G{"Storage confirms the write?"}
    G -->|"No"| H["Answered as could not be stored, sender sends again"]
    H -.-> A
    G -->|"Already stored"| I["Count one more repeat"]
    G -->|"New"| J["Stored as waiting to be processed"]
    I --> K["Accepted, with the identifier"]
    J --> K
```

## Related documents

- [Feature README](../README.md)
- [Rules](../rules.md)
- [Use case](./use-case.md)
- [Sequence](./sequence.md)
