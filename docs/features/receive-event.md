# Receive an event

**As** a system that sends patient events, **I want** to hand over an event and get an answer at once, **so that** I know it is safely kept, without waiting for it to be processed, and can send it again without it being counted twice.

## Scope

| It does | It does not |
|---|---|
| Accept one event per request | Accept several events in one request |
| Refuse an incomplete or wrong event without changing it | Identify or authenticate the sender |
| Confirm only after the event is durably stored | Tell the sender the result of the processing |
| Keep one copy of a repeated event and count the repeats | Keep two genuinely identical readings apart |

## Rules

| ID | Rule |
|---|---|
| RECEIVE-R01 | An event has exactly four fields: patient identifier, type, data and the moment it happened. All are required and any other field is refused |
| RECEIVE-R02 | The patient identifier and the type are non-empty text |
| RECEIVE-R03 | The data is a set of named values. An empty set is accepted; a list or null is not |
| RECEIVE-R04 | The moment is a date and time with a time zone, and the date must exist |
| RECEIVE-R05 | Invalid input is refused, never corrected. Exceptions to "stored as sent": the moment is kept to the millisecond, very large numbers are rounded, and the field names `__proto__` and `constructor` are removed from the data |
| RECEIVE-R06 | An event is accepted only after the storage confirms it is durably written |
| RECEIVE-R07 | Two sends are the same event when patient, type, moment and data are the same. The order of named values and the way the moment is written do not matter; the order of a list and digits below the millisecond do |
| RECEIVE-R08 | A repeat is stored once. It gets the same answer and identifier, raises the count of repeats and changes nothing else. No route reads the count |
| RECEIVE-R09 | The acceptance answer says nothing about the processing, which starts later |
| RECEIVE-R10 | Patient data is not echoed in a refusal nor logged. A request that is not readable as structured data may have a fragment quoted back |
| RECEIVE-R11 | A request body is limited to 100 kB |

Answers and their codes: [README](../../README.md#events).

## Flow

```mermaid
flowchart TD
    A(("Sender sends an event")) --> B{"Within 100 kB?"}
    B -->|"No"| C["Refused, nothing stored"]
    B -->|"Yes"| D{"Complete, well formed, no unknown field?"}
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

- **FA-01, same event sent again:** at once or much later, possibly written another way. The repeat is counted; the stored event and its progress do not change.
- **FA-02, same event several times at once:** one copy is stored, the others are counted, and every request gets the same identifier.
- **FE-01, wrong event:** refused with the problem named. The sender has to correct it.
- **FE-02, request too large:** refused.
- **FE-03, storage does not confirm:** answered as could not be stored. The event may have been stored, so sending it again is the safe action.

## Scenarios

| ID | Given and when | Then |
|---|---|---|
| RECEIVE-S01 | The storage answers and a complete, well-formed event is sent | Stored as waiting; accepted with its identifier, without waiting for the processing |
| RECEIVE-S02 (FA-01) | An accepted event is sent again with its fields in another order and another time zone | No second event; same identifier; repeat count grows by one |
| RECEIVE-S03 (FA-02) | 50 identical requests of a new event arrive together | One event stored; 50 acceptances with one identifier; repeat count 49 |
| RECEIVE-S04 (FE-01) | An event has no time zone in the moment, or an extra field | Refused with the problem named; nothing stored |
| RECEIVE-S05 (FE-02) | A request over 100 kB is sent | Refused; nothing stored |
| RECEIVE-S06 (FE-03) | The storage is unavailable and a valid event is sent | Answered as could not be stored; sending again later is safe |

## Limits

- Events are accepted only while the storage answers. It is a single node with no failover.
- A sender that changes the moment or the data when resending creates a second event.
- Two genuine identical readings are counted as one.
- Data nested about 250 levels deep cannot be stored and is answered as temporarily unavailable, so the sender would resend forever.
- Changing what identifies an event would make earlier events and their resends count as different.
- Senders are not authenticated, so the service must not be exposed beyond a local machine as it is.
- A refused write shows only in a log line (error name and code) and on the sender side.
