# Business rules — Recover interrupted processing

| ID | Rule |
|---|---|
| RECOVER-R01 | A worker owns a taken event for 30 seconds by default. That time must be longer than the time limit of the call to the external system, or the service does not start. |
| RECOVER-R02 | Each time an event is taken gets a new ownership mark, and only the holder of the current one can record a result or a failure. |
| RECOVER-R03 | An abandoned event stays "being processed", so no other event of its patient starts before it. |
| RECOVER-R04 | Abandoned events are taken before waiting ones, the longest expired first. |
| RECOVER-R05 | Each take counts as an attempt, including takes after a crash. |
| RECOVER-R06 | An event taken more times than the maximum (10 by default) is marked failed without another call. |
| RECOVER-R07 | The external system is called at least once per event and may be called again; the outcome is recorded once. |
| RECOVER-R08 | On a graceful stop the service waits at most 10 seconds for running events. |
| RECOVER-R09 | Recovery compares clocks of the machines, which must agree within a few seconds. |

## Messages

| Situation | Message |
|---|---|
| Result refused because the event was taken over | Log: `Result of event <identifier> not recorded: its lease was lost` |
| Failure refused because the event was taken over | Log: `Failure of event <identifier> not recorded: its lease was lost` |
| Events still running when the stop limit ran out | Log: `<number> events still running at shutdown, left to their leases` |
| Event given up after too many takes | Log: `Event <identifier> failed permanently after <number> attempts` |

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md)
