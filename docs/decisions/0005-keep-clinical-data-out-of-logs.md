# 0005 — Keep clinical data out of logs and error answers

> Status: Accepted · Date: 2026-12-13

## Context

`patientId` and `data` are clinical. Logs are usually kept longer and read by more people than the database, and error messages from the driver or Mongoose can contain values of the document that failed. The background processing has no sender to answer, so its log is the only trace of a failure.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Log error name and code, plus the event `id` in background processing (chosen) | No clinical value is logged, and a failed event can be found and retried | Harder debugging. The `id` is a hash of the content: whoever can guess the content can confirm the guess |
| Log error name and code only | Nothing derived from the event is logged | A failed event can only be found by querying the database |
| Log `patientId` | Shows which patient is held | A clinical identifier in the logs |
| Log messages with fields masked | More detail | A missed case leaks silently |
| A random correlation id | Reveals nothing | One more field, and a lookup before a retry |

## Decision

- `patientId`, `data` and error messages are never logged. Only the name of an error is stored in the database.
- A failed acceptance logs error name and code, and answers `503` with a fixed message.
- The background processing may identify an event by its `id`.
- A `400` names the invalid fields and never repeats the values.

## Consequences

- Access to the logs is access to identifiers derived from patient data.
- For malformed JSON, the `400` message comes from the body parser and may quote a fragment of the body back to the sender.
- The retry route does not handle database failures, so Nest's default handler logs the whole error, message included. Its queries carry no event content.
- A proxy or logger placed in front of the service can still record request bodies.
