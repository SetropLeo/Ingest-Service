# Recover interrupted processing

**As** a person who runs the service, **I want** events whose processing was cut off to be picked up again without anyone acting, **so that** stopping, crashing or restarting loses no event and does not break the order of a patient.

## Scope

| It does | It does not |
|---|---|
| Limit in time the right of a worker to an event, and take it over afterwards | Recover from a loss of the storage, which is a single node |
| Refuse a late result from a worker that lost its event | Avoid a repeated call to the external system |
| Let running events finish on a graceful stop | Restart processes: the local environment does that |
| Give up an event taken too many times | Report or count recovered events |

## Rules

| ID | Rule |
|---|---|
| RECOVER-R01 | A worker owns a taken event for 30 seconds by default. This time must be longer than the time limit of the call, or the service does not start |
| RECOVER-R02 | Each take gets a new ownership mark, and only the holder of the current one can record a result or a failure |
| RECOVER-R03 | An abandoned event stays "being processed", so no other event of its patient starts before it |
| RECOVER-R04 | Abandoned events are taken before waiting ones, the longest expired first |
| RECOVER-R05 | Each take counts as an attempt, including takes after a crash |
| RECOVER-R06 | An event taken more times than the maximum (10 by default) is marked failed without another call |
| RECOVER-R07 | The external system is called at least once per event and may be called again; the outcome is recorded once |
| RECOVER-R08 | On a graceful stop the service waits at most 10 seconds for running events |
| RECOVER-R09 | Recovery compares clocks of the machines, which must agree within a few seconds |

## Flow

```mermaid
flowchart TD
    A(("Event being processed")) --> B{"What happens to the service?"}
    B -->|"Asked to stop"| C["Take no new event and wait up to 10 seconds"]
    C --> D{"Finished in time?"}
    D -->|"Yes"| E["Result recorded"]
    D -->|"No"| F["Ownership time runs out"]
    B -->|"Dies or stalls"| F
    F --> G["An instance with room takes the event over and counts an attempt"]
    G --> H{"More attempts than allowed?"}
    H -->|"Yes"| I["Marked failed, patient held"]
    H -->|"No"| J[["Call the external system again"]]
    J --> K["Result recorded by the current owner only"]
```

- **FA-01, graceful stop:** what is still running after 10 seconds is left to be taken over.
- **FA-02, restart by the local environment:** a process that died is started again and goes on with the queue. A container stopped or killed by hand is not restarted.
- **FE-01, late answer of a worker that lost its event:** its result or failure is refused and a warning is logged.
- **FE-02, event taken more times than allowed:** marked failed without a call, holding its patient until [retried](retry-failed-events.md).

## Scenarios

| ID | Given and when | Then |
|---|---|---|
| RECOVER-S01 | A worker dies with an event and its ownership time runs out | An instance takes it over, counts one more attempt and it ends processed, before any later event of the patient |
| RECOVER-S02 (FA-01) | The service is asked to stop while events run | It takes no new event and waits up to 10 seconds for the running ones |
| RECOVER-S03 (FA-02) | The process dies on its own in the local environment | It is started again and goes on with the queue |
| RECOVER-S04 (FE-01) | The previous owner of a taken-over event tries to record a result | Refused and logged; the result of the current owner stands |
| RECOVER-S05 (FE-02) | An event already taken the maximum number of times is taken again | Marked failed without a call; its patient is held |

## Messages

| Situation | Log |
|---|---|
| Result refused | `Result of event <identifier> not recorded: its lease was lost` |
| Failure refused | `Failure of event <identifier> not recorded: its lease was lost` |
| Stop limit reached | `<number> events still running at shutdown, left to their leases` |
| Event given up | `Event <identifier> failed permanently after <number> attempts` |

## Limits

- An external system that does not ignore repeats would apply an event twice.
- Clocks that disagree make take-overs happen too early or too late.
- A service that stays down is noticed only by someone looking.
- Out-of-memory kills and a reboot of the machine were not tested.
