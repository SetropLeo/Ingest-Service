# Process events in order

**As** a system that sends patient events, **I want** each accepted event handled by the external system, with the events of one patient applied in the order they happened, **so that** the result for a patient is not distorted by the order in which they arrived.

## Scope

| It does | It does not |
|---|---|
| Choose which event runs next, one at a time per patient, across instances | Correct what was applied when a late event arrives: it is only marked |
| Order by the moment of the event, then by identifier | Show the answer, the late mark or the state of an event: no route returns them |
| Wait shortly after arrival, so close events can be ordered | Group several events of a patient in one call |
| Record the answer of the external system and mark late events | Implement the external system, which is simulated |

## Rules

| ID | Rule |
|---|---|
| ORDER-R01 | A patient has at most one event being processed, across all instances |
| ORDER-R02 | A patient with a failed event starts no other event |
| ORDER-R03 | Events of a patient are taken by the moment they happened; equal moments are ordered by identifier |
| ORDER-R04 | A patient is ready only when one of its waiting events arrived at least the ordering window ago (2 seconds by default). The event then taken is the earliest one, even if it has not waited that long itself |
| ORDER-R05 | A processed event is marked as out of order when a newer event of the patient was processed before it. The mark corrects nothing |
| ORDER-R06 | The answer of the external system and the late mark are recorded together |
| ORDER-R07 | Each call carries the event identifier, so that the external system can ignore a repeat |
| ORDER-R08 | A call longer than the time limit (15 seconds by default) is cancelled and counts as a failure |
| ORDER-R09 | Patients do not wait for each other, except for the limit of events running at once in one instance (200 by default) |
| ORDER-R10 | With a call of 5 seconds, one patient advances at most 12 events per minute, however many instances run |
| ORDER-R11 | Order follows the moment sent by the sender: a wrong sender clock gives a wrong order |

## Flow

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

- **FA-01, late event:** processed like any other and recorded with the mark.
- **FA-02, many patients at once:** they run in parallel up to the limit of the instance, the one waiting longest first.
- **FA-03, earlier event that has not waited the window:** it still goes before a later one that has.
- **FE-01, another instance took the patient first:** the storage lets only one succeed; the other moves to the next patient.
- **FE-02, storage unavailable while looking for work:** logged, then tried again. Events stay waiting.
- **FE-03, external system fails or takes too long:** see [Retry failed events](retry-failed-events.md). The patient stays busy.

States: waiting, being processed, processed, failed ([diagram](../architecture/c4/backend/architecture.md#53-event-states)). A processed event never changes state again, also when it is sent again. A waiting event cannot go straight to processed or failed.

## Scenarios

| ID | Given and when | Then |
|---|---|---|
| ORDER-S01 | Events of one patient arrive shuffled within the ordering window | They run one at a time, in the order of their moments, and each is recorded with its answer |
| ORDER-S02 (FA-01) | An older event arrives after a newer one of the patient was processed | It is processed and marked; what was processed before does not change |
| ORDER-S03 (FA-02) | One patient has a backlog and an event of another is ready | It starts without waiting for the backlog, while the instance has room |
| ORDER-S04 (FA-03) | A later event waited the window and an earlier one has just arrived | The earlier one is processed first |
| ORDER-S05 (FE-01) | Two instances try to start an event of the same patient | Only one event of the patient is being processed |
| ORDER-S06 (FE-02) | The storage is unavailable when the service looks for work | The failure is logged and the service tries later |
| ORDER-S07 (FE-03) | A call exceeds the time limit | It is cancelled and counts as a failed attempt; the patient stays busy until the retry |

## Limits

- One instance runs about 2400 events per minute with a 5-second call. A slower external system lowers this and the rate per patient.
- A call over the time limit counts as a failure even if the external system went on to apply it.
- A real external system must ignore a repeated identifier, and must protect the clinical data it receives.
- Whether the service keeps up is visible only in the database: no route or metric shows the queue.
