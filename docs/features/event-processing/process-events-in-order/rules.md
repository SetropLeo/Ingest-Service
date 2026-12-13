# Business rules — Process events in order

| ID | Rule |
|---|---|
| ORDER-R01 | A patient has at most one event being processed, across all instances of the service. |
| ORDER-R02 | A patient with a failed event starts no other event. |
| ORDER-R03 | Events of a patient are taken by the moment they happened; equal moments are ordered by identifier. |
| ORDER-R04 | A patient becomes ready only when at least one of its waiting events arrived at least the ordering window ago (2 seconds by default). The event then taken is the earliest one, even if it has not waited that long itself. |
| ORDER-R05 | A processed event is marked as out of order when a newer event of the same patient was processed before it. A late mark corrects nothing. |
| ORDER-R06 | The answer of the external system and the late mark are recorded together. |
| ORDER-R07 | Each call to the external system carries the event identifier, so that the external system can ignore a repeat. |
| ORDER-R08 | A call that lasts longer than the time limit (15 seconds by default) is cancelled and counts as a failure. |
| ORDER-R09 | Patients do not wait for each other, except for the limit of events running at once in one instance (200 by default). |
| ORDER-R10 | With a call of 5 seconds, one patient advances at most 12 events per minute, however many instances run. |
| ORDER-R11 | Order follows the moment sent by the sender: a wrong sender clock gives a wrong order. |

## Messages

| Situation | Message |
|---|---|
| Event processed | None: nothing is sent to the sender or to any person |
| Queue could not be read | Log: `Failed to take an event: <error name> (code: <code>)` |

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md)
