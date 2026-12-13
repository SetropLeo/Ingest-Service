# 0019 — Identify the event by its id in the logs of the background processing

> Status: Accepted · Date: 2026-12-13

## Context

[ADR 0008](0008-keep-clinical-data-out-of-logs-and-errors.md) was written for the acceptance of an event: when storing fails, only the error name and code are logged, and one of its consequences is that the log gives the kind of failure only. The worker added later has no sender to answer. Its log lines about a failed attempt, a permanent failure and a lost lease carry the event `id` (`EventProcessor`, `FailureHandler`). The `id` is the SHA-256 of the content of the event ([ADR 0010](0010-identify-an-event-by-its-content.md)). This ADR records that practice after the fact.

## Alternatives Considered

The alternatives were assessed when this record was written. No earlier record shows that they were compared.

| Option | For | Against |
|---|---|---|
| Log the event `id` with the error name and code (chosen) | A failure can be traced to one document. `POST /v1/events/:id/retry` needs the `id`, and the statistics route gives counts only | The `id` is derived from clinical data: someone who reads the logs and can guess the content can confirm the guess by comparing hashes |
| Log the error name and code only, as on acceptance | Nothing derived from the event reaches a log | A failed event can be found only by querying the database |
| Log `patientId` | Shows directly which patient is held | A clinical identifier in the logs, which ADR 0008 exists to prevent |
| Log a random correlation id kept in the document | Reveals nothing about the content | One more field, and a lookup to get the `id` that the retry route needs |

## Decision

A log line of the background processing may identify the event by its `id`. `patientId`, `data` and error messages are never logged.

## Consequences

- Changes [ADR 0008](0008-keep-clinical-data-out-of-logs-and-errors.md) in part: the log of a processing failure says which event failed, not only the kind of failure. The log of a failed acceptance carries no `id`, as before.
- Access to the logs has to be treated as access to identifiers derived from patient data.

## Open Items

- Is an identifier derived from the content acceptable in logs that leave the machine, or must it be replaced before logs are shipped to a shared store?
