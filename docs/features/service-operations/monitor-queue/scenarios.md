# Scenarios — Monitor the queue

## MONITOR-S01 — The state of the queue is returned

```gherkin
Scenario: MONITOR-S01 — The state of the queue is returned
  Given some events are waiting, being processed and failed
  When a person asks for the state of the queue
  Then the answer has the three counts and the age of the oldest waiting event
  And it has no patient data
```

## MONITOR-S02 (from FA-01) — Nothing is waiting

```gherkin
Scenario: MONITOR-S02 (from FA-01) — Nothing is waiting
  Given no event is waiting
  When a person asks for the state of the queue
  Then the waiting count is zero and the age is empty
```

## MONITOR-S03 (from FE-01) — Storage unavailable

```gherkin
Scenario: MONITOR-S03 (from FE-01) — Storage unavailable
  Given the storage is unavailable
  When a person asks for the state of the queue
  Then the answer is a general server error
```

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
- [Flow](./diagrams/flow.md)
- [Permissions](./permissions.md)
