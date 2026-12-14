# Retry failed events

**As** a person who runs the service, **I want** failed processing to be tried again on its own, and to put back by hand an event that used up its attempts, **so that** a temporary problem needs no action, and a lasting one loses no event and lets no later event pass it.

## Scope

| It does | It does not |
|---|---|
| Try a failed event again, with a wait that doubles up to 5 minutes | List failed events or read one |
| Mark it failed after the last attempt and hold its patient | Put all failed events back at once |
| Put one failed event back by its identifier | Discard or skip a failed event, or alert anyone |

## Rules

| ID | Rule |
|---|---|
| RETRY-R01 | A failed call, a timeout and a result that cannot be recorded are all failed attempts |
| RETRY-R02 | The wait after the first failure is 5 seconds by default and doubles after each one, up to 5 minutes |
| RETRY-R03 | The maximum is 10 attempts by default, about 20 minutes with the default waits |
| RETRY-R04 | While it waits for a retry the event counts as being processed and holds its patient |
| RETRY-R05 | A failed event holds its patient until it is put back. Later events are never processed without it |
| RETRY-R06 | Only the name of the error is kept, never its message |
| RETRY-R07 | Only a failed event can be put back. It returns to waiting with its attempts at zero and its error cleared; its original arrival moment is kept |
| RETRY-R08 | Two requests to put back the same event do it once; the second is refused |
| RETRY-R09 | No route lists or counts failed events: their identifiers come from the logs, or from the storage itself |

## Flow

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

- **FA-01, manual retry:** the person takes the identifier from the logs. Once the event is back, the earliest waiting event of the patient goes first and the others follow.
- **FE-01, attempts used up:** the event is marked failed and logged. Other patients go on.
- **FE-02, unknown event:** answered as not found.
- **FE-03, event not failed:** refused, nothing changes.
- **FE-04, storage unavailable during a manual retry:** a general server error, not "temporarily unavailable".
- **FE-05, the failure cannot be recorded:** the event keeps its owner until the time runs out and is taken again.

A failed event leaves that state only when a person puts it back. A processed event is never processed again by a manual retry.

## Scenarios

| ID | Given and when | Then |
|---|---|---|
| RETRY-S01 | The external system fails once and then answers | The event is tried again after the wait and ends processed |
| RETRY-S02 (FA-01) | An event is failed, the cause is fixed and a person asks for a retry | It waits again with no attempts and the events of the patient run in order |
| RETRY-S03 (FE-01) | The last allowed attempt fails | Failed, with only the error name; later events of the patient wait; other patients go on |
| RETRY-S04 (FE-02) | A retry is asked for an identifier that matches no event | Not found |
| RETRY-S05 (FE-03) | A retry is asked for a waiting, running or processed event | Refused; the event does not change |
| RETRY-S06 (FE-04) | The storage is unavailable when a retry is asked | General server error |
| RETRY-S07 (FE-05) | The storage does not confirm the record of a failure | The event is taken again when the ownership time runs out |

## Messages

| Situation | Message |
|---|---|
| Attempt failed | Log: `Failed to process event <identifier>: <error name> (code: <code>)` |
| Last attempt failed | Log: `Event <identifier> failed permanently after <number> attempts` |
| Failure not recorded | Log: `Failed to record the failure of event <identifier>: <error name> (code: <code>)` |
| Manual retry | `202` with `{"id":"<identifier>"}`; `404` `Event not found`; `409` `Only a failed event can be retried`; `500` when the storage is unavailable |

## Limits

- After an outage of the external system longer than about 20 minutes, each held patient needs one manual retry.
- The manual retry has no authentication. This is not acceptable outside local use.
- A storage failure during a manual retry is logged in full, message included. The request carries no event content.
- Without the logs, failed events can be found only by querying the database.
- The full schedule with the default waits was not run.
