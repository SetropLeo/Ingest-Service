# Scenarios — [Feature name]

Gherkin scenarios covering the main path, alternative paths, errors, limits, permissions, unavailability, repetition of the same operation, and unstable connection (when relevant). A scenario that originates from an `FA-xx`/`FE-xx` in [diagrams/flow.md](./diagrams/flow.md) references the source ID in its own title — see "ID conventions" in `docs-features-conventions.md`.

## <PREFIX>-S01 — [Scenario name, main path]

```gherkin
Scenario: <PREFIX>-S01 — [Scenario name]
  Given [context/precondition]
  And [additional context, if any]
  When [action]
  Then [expected result]
```

## <PREFIX>-S02 — [Scenario name, from FA-01/FE-01]

```gherkin
Scenario: <PREFIX>-S02 (from FA-01) — [Scenario name]
  Given [context/precondition]
  When [action]
  Then [expected result]
```

## Related documents

- [Feature README](./README.md)
- [Rules](./rules.md)
- [Flow](./diagrams/flow.md)
- [Permissions](./permissions.md)
