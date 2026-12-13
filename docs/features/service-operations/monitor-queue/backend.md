# Service specification — Monitor the queue

> Written in business language — no code, no class/file/component names, no technology. See "Writing rules" in `docs-features-conventions.md`.

## Objective

Tell the current state of the queue on request, without patient data.

## Responsibilities

- Count the waiting, being processed and failed events.
- Tell the age of the oldest waiting event.
- Do not count processed events.

## Possible outcomes

| Situation | Expected result |
|---|---|
| Events waiting | Counts and the age of the oldest one |
| Nothing waiting | Counts and an empty age |
| Storage unavailable | General server error |

## Security and privacy

- No patient data in the answer.
- No authentication: anyone who can reach the service can read the counts.
- A storage failure here is logged in full, message included, unlike on event intake. The request carries no event content.

## Expected result

A person gets a current answer about the backlog and the failures.

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md) · [Rules](./rules.md) · [Scenarios](./scenarios.md)
