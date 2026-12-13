# Scenarios — Receive an event

## RECEIVE-S01 — A valid event is accepted

```gherkin
Scenario: RECEIVE-S01 — A valid event is accepted
  Given the storage answers
  When a sender sends a complete, well-formed event
  Then the event is stored as waiting to be processed
  And the sender is answered that it was accepted, with its identifier
  And the answer does not wait for the processing
```

## RECEIVE-S02 (from FA-01) — The same event is sent again

```gherkin
Scenario: RECEIVE-S02 (from FA-01) — The same event is sent again
  Given an event was already accepted
  When the sender sends it again with the data fields in another order and the moment written in another time zone
  Then no second event is stored
  And the sender gets the same identifier
  And the count of repeats grows by one
```

## RECEIVE-S03 (from FA-02) — The same event arrives many times at once

```gherkin
Scenario: RECEIVE-S03 (from FA-02) — The same event arrives many times at once
  Given the event is not stored yet
  When 50 identical requests arrive together
  Then exactly one event is stored
  And all 50 requests are accepted with the same identifier
  And the count of repeats is 49
```

## RECEIVE-S04 (from FE-01) — A wrong event is refused

```gherkin
Scenario: RECEIVE-S04 (from FE-01) — A wrong event is refused
  Given a sender
  When it sends an event without a time zone in the moment, or with an extra field
  Then the request is refused and the problem is named
  And nothing is stored
```

## RECEIVE-S05 (from FE-02) — A request that is too large

```gherkin
Scenario: RECEIVE-S05 (from FE-02) — A request that is too large
  Given a sender
  When it sends a request over 100 kB
  Then the request is refused
  And nothing is stored
```

## RECEIVE-S06 (from FE-03) — The storage does not confirm

```gherkin
Scenario: RECEIVE-S06 (from FE-03) — The storage does not confirm
  Given the storage is unavailable
  When a sender sends a valid event
  Then the sender is answered that the event could not be stored
  And sending it again later is safe
```

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
- [Flow](./diagrams/flow.md)
- [Permissions](./permissions.md)
