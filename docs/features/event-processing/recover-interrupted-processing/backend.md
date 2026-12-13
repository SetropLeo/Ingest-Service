# Service specification — Recover interrupted processing

> Written in business language — no code, no class/file/component names, no technology. See "Writing rules" in `docs-features-conventions.md`.

## Objective

Finish events whose processing was cut off, without recording a result twice or breaking the order of a patient.

## Responsibilities

- Give each worker a time-limited ownership of the event it takes.
- Take over events whose ownership ran out, before waiting events.
- Accept a result only from the current owner.
- On a stop, take no new work and give running events a short time to finish.
- Give up an event taken too many times.

## Possible outcomes

| Situation | Expected result |
|---|---|
| Worker dies | The event is taken over after its time runs out |
| Old owner answers late | Refused and logged |
| Graceful stop with quick events | They finish and are recorded |
| Graceful stop with slow events | Left to be taken over later |
| Event taken more than the maximum | Marked failed without another call |

## Security and privacy

- Log lines identify the event and never include patient data.

## Expected result

No event stays stuck while an instance of the service is running with room for work, and each has at most one recorded outcome.

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md) · [Rules](./rules.md) · [Scenarios](./scenarios.md)
