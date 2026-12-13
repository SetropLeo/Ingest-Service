# Diagram — Flow of Process events in order

> Step-by-step written by `general-writing-user-story`; Mermaid diagram added by the diagramming step (`docs-features-diagramming`) right after, in the same file. For the use case (who takes part, what each actor wants), see [use-case.md](./use-case.md); for the interaction between systems, see [sequence.md](./sequence.md).

## Preconditions

- The event was accepted.
- The patient has no event being processed and no failed event.

## Entry point

The flow can start when:

- An accepted event is waiting and its patient is free.

## Main flow

1. The patient becomes ready when it is free and at least one of its waiting events has waited the ordering window (2 seconds by default) since it arrived.
2. The service takes the earliest waiting event of that patient, by the moment it happened, and marks it as being processed.
3. The service calls the external system with the identifier, patient, type, data and moment of the event.
4. The external system answers.
5. The service checks whether a newer event of the same patient was already processed.
6. The service records the event as processed, with the answer and the late mark.
7. The patient is free again and its next waiting event can start.

## Expected result

Every accepted event is processed, the events of one patient one after another in order, and each processed event says whether it was applied out of order.

## Alternative flows

### FA-01 — Late event

1. An event arrives after a newer event of the same patient was already processed.
2. It is processed like any other.
3. It is recorded with the late mark. What was already applied is not changed.

### FA-02 — Many patients at once

1. Several patients are ready.
2. Their events run in parallel, up to the limit of one instance (200 by default), the patient waiting longest first.
3. Events of one patient still run one at a time.

### FA-03 — Earlier event that has not waited the window

1. A later event of a patient has waited the ordering window, but an earlier one has just arrived.
2. The earlier one is taken first, without waiting the window itself.

## Error flows

### FE-01 — Another instance took the patient first

1. Two instances try to start an event of the same patient.
2. The storage lets only one succeed.
3. The other moves on to another patient.

### FE-02 — Storage unavailable while looking for work

1. The service cannot read the queue.
2. It logs the failure, waits and tries again. Events stay waiting.

### FE-03 — External system fails or takes too long

1. The call fails or passes the time limit (15 seconds by default).
2. The event follows [Retry failed events](../../retry-failed-events/diagrams/flow.md). Its patient stays busy meanwhile.

## Diagram

```mermaid
flowchart TD
    A(("Accepted event waiting")) --> B{"Patient free and an event waited the window?"}
    B -->|"No"| A
    B -->|"Yes"| C{"Did this instance get the patient?"}
    C -->|"No, another did"| A
    C -->|"Yes"| D["Take the earliest event of the patient"]
    D --> E[["Call the external system"]]
    E --> F{"Answered in time and without error?"}
    F -->|"No"| G["Retry failed events"]
    F -->|"Yes"| H{"Newer event of the patient already processed?"}
    H -->|"Yes"| I["Record the answer, marked out of order"]
    H -->|"No"| J["Record the answer"]
    I --> K["Patient free again"]
    J --> K
```

## Related documents

- [Feature README](../README.md)
- [Rules](../rules.md)
- [Use case](./use-case.md)
- [Sequence](./sequence.md)
