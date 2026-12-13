# Scenarios — Check service health

## HEALTH-S01 — Ready when the storage answers

```gherkin
Scenario: HEALTH-S01 — Ready when the storage answers
  Given the service is running and the storage answers
  When the caller asks whether it is ready
  Then it reports that it is ready
```

## HEALTH-S02 (from FA-01) — Alive without the storage

```gherkin
Scenario: HEALTH-S02 (from FA-01) — Alive without the storage
  Given the service is running and the storage is down
  When the caller asks whether it is alive
  Then it reports that it is alive
```

## HEALTH-S03 (from FE-01) — Not ready when the storage is down

```gherkin
Scenario: HEALTH-S03 (from FE-01) — Not ready when the storage is down
  Given the service is running and the storage is down
  When the caller asks whether it is ready
  Then it reports that it is not ready
```

## HEALTH-S04 (from FE-02) — No answer while not running

```gherkin
Scenario: HEALTH-S04 (from FE-02) — No answer while not running
  Given the service is stopped or still starting
  When the caller asks either check
  Then there is no answer
```

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
- [Flow](./diagrams/flow.md)
- [Permissions](./permissions.md)
