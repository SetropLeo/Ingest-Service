# Service specification — Retry failed events

> Written in business language — no code, no class/file/component names, no technology. See "Writing rules" in `docs-features-conventions.md`.

## Objective

Repeat failed attempts, give up after the maximum without losing the event, and let a person put it back.

## Responsibilities

- Schedule the next attempt with a growing wait and keep the patient busy.
- Mark the event failed after the last attempt and hold its patient.
- Keep only the name of the error.
- Put a failed event back in the queue on request, once.

## Possible outcomes

| Situation | Expected result |
|---|---|
| Attempt fails, attempts left | Retried after the wait |
| Last attempt fails | Event failed; patient held |
| Manual retry of a failed event | Accepted; event waiting again with no attempts |
| Manual retry of an unknown event | Answered as not found |
| Manual retry of an event not failed | Refused as a conflict |
| Storage unavailable on manual retry | General server error |

## Security and privacy

- The manual retry has no authentication: anyone who can reach the service can put a failed event back.
- Processing failures are logged with the event identifier and error name and code, not with patient data.
- A storage failure during a manual retry is logged in full, message included, unlike the other failures. The request carries no event content.

## Expected result

No event is dropped, and no later event of a patient is applied while an earlier one is failed.

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md) · [Rules](./rules.md) · [Scenarios](./scenarios.md)
