# Scenarios — Recover interrupted processing

## RECOVER-S01 — An abandoned event is finished

```gherkin
Scenario: RECOVER-S01 — An abandoned event is finished
  Given an event is being processed
  And its worker died
  When the ownership time runs out
  Then an instance takes the event over and counts one more attempt
  And the event ends processed
  And no later event of the patient was processed before it
```

## RECOVER-S02 (from FA-01) — Graceful stop

```gherkin
Scenario: RECOVER-S02 (from FA-01) — Graceful stop
  Given events are being processed
  When the service is asked to stop
  Then no new event is taken
  And the service waits up to 10 seconds for the running ones
```

## RECOVER-S03 (from FA-02) — A dead process is started again

```gherkin
Scenario: RECOVER-S03 (from FA-02) — A dead process is started again
  Given the service runs in the local environment
  When its process dies on its own
  Then it is started again and goes on with the queue
```

## RECOVER-S04 (from FE-01) — A late result is refused

```gherkin
Scenario: RECOVER-S04 (from FE-01) — A late result is refused
  Given an event was taken over
  When the previous owner tries to record a result
  Then it is refused and a warning is logged
  And the result of the current owner stands
```

## RECOVER-S05 (from FE-02) — An event taken too many times

```gherkin
Scenario: RECOVER-S05 (from FE-02) — An event taken too many times
  Given an event was taken as many times as the maximum without finishing
  When it is taken once more
  Then it is marked failed without calling the external system
  And its patient is held
```

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
- [Flow](./diagrams/flow.md)
- [Permissions](./permissions.md)
