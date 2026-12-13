# Service specification — Check service health

> Written in business language — no code, no class/file/component names, no technology. See "Writing rules" in `docs-features-conventions.md`.

## Objective

Answer separately whether the service is running and whether it can reach its storage.

## Responsibilities

- Answer the liveness check without testing anything.
- Answer the readiness check after testing the storage, waiting at most 2 seconds.

## Possible outcomes

| Situation | Expected result |
|---|---|
| Running, storage answers | Alive and ready |
| Running, storage down | Alive, not ready |
| Not running or still starting | No answer |

## Security and privacy

- No patient data.
- No authentication.

## Expected result

A storage problem is reported as "not ready" and never as "not alive".

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md) · [Rules](./rules.md) · [Scenarios](./scenarios.md)
