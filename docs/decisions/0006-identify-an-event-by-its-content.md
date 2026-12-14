# 0006 — Identify an event by its content

> Status: Accepted · Date: 2026-12-13

## Context

The payload has no identifier. Senders time out and send the same event again, sometimes at the same moment, and an event must not be counted twice.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| SHA-256 of `patientId`, `type`, `ts` and `data` as `_id` (chosen) | MongoDB refuses a second copy, even for simultaneous sends. No extra index. A resend gets the same `id` | Two events identical in everything become one |
| Check that it exists, then insert | Simple to read | Two simultaneous sends both pass the check |
| A unique index on a separate hash field | `_id` stays an ObjectId | An extra index, and nothing gained |
| An identifier from the sender | The sender decides what is the same event | The contract has none |
| Leave `ts` out, or cut it to milliseconds | Fewer "different" events | Distinct events merge and one is lost |
| Answer `409` to a repeat | Tells the sender | It reads as a failure and it retries more |

## Decision

`_id` is the SHA-256 of the content. Keys of `data` are sorted at any depth and the order of arrays is kept; `ts` is the UTC instant, with the digits below the millisecond kept. A repeat is detected by the duplicate key error: `duplicates` goes up by one and the sender gets `202` with the same `id`. That update is awaited, so its confirmation also proves the first write is durable.

## Consequences

- Two genuine events with identical content are merged. It only shows in `duplicates`.
- A resend with a changed `ts` or `data` is a new event.
- Changing the identity rule would not recognise events stored before the change.
- A hash is not ordered in time, so inserts land at random places in the `_id` index. The cost was not measured.
- 50 simultaneous sends give one document and `duplicates: 49` (e2e test).
- Checked by hand on an earlier version: a send answered `503` with MongoDB frozen was stored afterwards, and two resends left one document with `duplicates: 2`.
- A failure of the `duplicates` update should lead to `503`; no check covers it.

Rules for senders: [README](../../README.md#duplicates).
