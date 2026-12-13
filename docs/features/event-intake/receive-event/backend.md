# Service specification — Receive an event

> Written in business language — no code, no class/file/component names, no technology. See "Writing rules" in `docs-features-conventions.md`.

## Objective

Accept each valid event once, keep it safely before confirming it, and answer without waiting for its processing.

## Responsibilities

- Check the event and refuse what is incomplete, wrong or unknown, naming the problem.
- Derive the identifier of the event from its content.
- Keep one copy of each event and count the repeats.
- Confirm acceptance only after the event is durably stored.

## Possible outcomes

| Situation | Expected result |
|---|---|
| New valid event | Stored as waiting; accepted with its identifier |
| Repeat of a stored event | Accepted with the same identifier; only the repeat count grows |
| Invalid or unknown information | Refused; nothing stored |
| Request too large | Refused; nothing stored |
| Storage does not confirm | Answered as temporarily unavailable; the sender sends again |

## Security and privacy

- The data is clinical: it is not echoed in refusals and not written to logs. A request that cannot be read as structured data may have a fragment quoted back.
- Senders are not identified or authenticated.

## Expected result

No event the service confirmed is lost, and none is kept twice.

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md) · [Rules](./rules.md) · [Scenarios](./scenarios.md)
