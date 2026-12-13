# Service specification — Process events in order

> Written in business language — no code, no class/file/component names, no technology. See "Writing rules" in `docs-features-conventions.md`.

## Objective

Process every accepted event, one at a time per patient and in order, and record each answer once.

## Responsibilities

- Choose the next event of a free patient, the earliest by the moment it happened.
- Wait the ordering window before starting a patient, so close arrivals can be ordered.
- Call the external system once per attempt, with the event identifier and a time limit.
- Mark an event processed after a newer one of the same patient.
- Record the answer together with that mark.

## Possible outcomes

| Situation | Expected result |
|---|---|
| Patient free and an event has waited the window | Its earliest waiting event starts |
| Patient busy or holding a failed event | No other event of that patient starts |
| External system answers | Event recorded as processed with the answer |
| Event arrives after a newer one was processed | Processed and marked as out of order |
| External system fails or takes too long | The event is retried |

## Security and privacy

- The clinical data of the event is sent to the external system and is not written to logs.
- No action of the service lets a caller reorder or start processing.

## Expected result

Every accepted event ends processed or waiting for a person, and no patient ever has two events being processed.

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md) · [Rules](./rules.md) · [Scenarios](./scenarios.md)
