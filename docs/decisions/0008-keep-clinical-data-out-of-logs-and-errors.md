# 0008 — Keep clinical data out of logs and error answers

> Status: Accepted · Date: 2026-12-13

## Context

Events carry `patientId` and `data`, which are clinical. Logs are usually kept longer and read by more people than the database, and an error answer goes back to a sender that may log it. Driver and Mongoose error messages can contain values of the document that failed.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Log only the error name and code; a `400` names the fields, not the values (chosen) | No clinical value reaches a log or an answer through the code the service controls | Harder debugging: the log does not say which event failed or why in detail |
| Log everything | Easiest to debug | Clinical data ends up in logs |
| Log the message with fields masked | More detail | A mask has to know every field and every message format, and a missed case leaks silently |

## Decision

When storing fails, `IngestService` logs only the error name and code, and answers `503` with a fixed message. A `400` lists the invalid fields and never repeats the values sent. Request bodies are limited to 100 kB, the Express default.

## Consequences

- Debugging a failed event needs the sender's own record of what it sent. The log gives the kind of failure only.
- A test checks that the failure log has no `patientId` or `data`, and that a `400` does not echo values.
- Limit: for malformed JSON, the `400` message comes from the body parser and may quote a fragment of the body sent. It goes back to the sender, not to a log, and it is not controlled by this code ([README](../../README.md#events)). Nothing was added to remove it.
- Only the code of this service is covered. A logger or proxy placed in front of it can still record request bodies.

## Open Items

- Whether the malformed JSON message should be replaced by a fixed text. It needs a custom exception filter; not done because the fragment goes only to the sender.
