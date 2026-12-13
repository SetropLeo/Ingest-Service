# Scenarios — Retry failed events

## RETRY-S01 — A temporary failure heals on its own

```gherkin
Scenario: RETRY-S01 — A temporary failure heals on its own
  Given an event is being processed
  When the external system fails once and then answers
  Then the event is tried again after the wait
  And it ends processed
```

## RETRY-S02 (from FA-01) — A failed event is put back

```gherkin
Scenario: RETRY-S02 (from FA-01) — A failed event is put back
  Given an event is failed and the cause is fixed
  When a person asks for it to be tried again
  Then it is accepted and the event waits again with no attempts
  And the events of the patient run in order
```

## RETRY-S03 (from FE-01) — Attempts used up

```gherkin
Scenario: RETRY-S03 (from FE-01) — Attempts used up
  Given the external system keeps failing for an event
  When the last allowed attempt fails
  Then the event is marked failed with only the name of the error
  And later events of the patient wait
  And other patients go on
```

## RETRY-S04 (from FE-02) — Retry of an unknown event

```gherkin
Scenario: RETRY-S04 (from FE-02) — Retry of an unknown event
  Given no event has the given identifier
  When a person asks to try it again
  Then the answer is that the event was not found
```

## RETRY-S05 (from FE-03) — Retry of an event that is not failed

```gherkin
Scenario: RETRY-S05 (from FE-03) — Retry of an event that is not failed
  Given an event is waiting, being processed or processed
  When a person asks to try it again
  Then the request is refused
  And the event does not change
```

## RETRY-S06 (from FE-04) — Storage unavailable during a manual retry

```gherkin
Scenario: RETRY-S06 (from FE-04) — Storage unavailable during a manual retry
  Given the storage is unavailable
  When a person asks to try an event again
  Then the answer is a general server error
```

## RETRY-S07 (from FE-05) — The failure cannot be recorded

```gherkin
Scenario: RETRY-S07 (from FE-05) — The failure cannot be recorded
  Given an attempt failed
  And the storage does not confirm the record of the failure
  When the ownership time runs out
  Then the event is taken again
```

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
- [Flow](./diagrams/flow.md)
- [Permissions](./permissions.md)
