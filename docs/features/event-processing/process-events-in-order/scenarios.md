# Scenarios — Process events in order

## ORDER-S01 — Events of a patient are processed in order

```gherkin
Scenario: ORDER-S01 — Events of a patient are processed in order
  Given several events of one patient arrived shuffled within the ordering window
  When the service processes them
  Then they run one at a time, in the order of the moment they happened
  And each is recorded as processed with the answer of the external system
```

## ORDER-S02 (from FA-01) — A late event is processed and marked

```gherkin
Scenario: ORDER-S02 (from FA-01) — A late event is processed and marked
  Given a newer event of a patient was already processed
  When an older event of that patient arrives
  Then it is processed
  And it is marked as out of order
  And what was processed before is not changed
```

## ORDER-S03 (from FA-02) — Patients do not wait for each other

```gherkin
Scenario: ORDER-S03 (from FA-02) — Patients do not wait for each other
  Given one patient has a backlog of events
  When an event of another patient is ready
  Then it starts without waiting for that backlog, while the instance has room
```

## ORDER-S04 (from FA-03) — An earlier event that just arrived goes first

```gherkin
Scenario: ORDER-S04 (from FA-03) — An earlier event that just arrived goes first
  Given a later event of a patient has waited the ordering window
  And an earlier event of that patient has just arrived
  When the patient is taken
  Then the earlier event is processed first
```

## ORDER-S05 (from FE-01) — Two instances try the same patient

```gherkin
Scenario: ORDER-S05 (from FE-01) — Two instances try the same patient
  Given two instances of the service share the storage
  When both try to start an event of the same patient
  Then only one event of that patient is being processed
```

## ORDER-S06 (from FE-02) — The queue cannot be read

```gherkin
Scenario: ORDER-S06 (from FE-02) — The queue cannot be read
  Given the storage is unavailable
  When the service looks for work
  Then the failure is logged
  And the service tries again later
```

## ORDER-S07 (from FE-03) — The external system takes too long

```gherkin
Scenario: ORDER-S07 (from FE-03) — The external system takes too long
  Given an event is being processed
  When the call exceeds the time limit
  Then the call is cancelled and counts as a failed attempt
  And the patient stays busy until the retry
```

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
- [Flow](./diagrams/flow.md)
- [Permissions](./permissions.md)
