# 0010 — Identify an event by its content

> Status: Accepted · Date: 2026-12-13

## Context

The payload has no identifier. Third-party senders time out and send the same event again, sometimes at the same moment. An event must not be counted twice, and a `503` can hide an event that was stored ([ADR 0004](0004-acknowledge-events-after-durable-write.md)). The question was open in [backend architecture §9](../architecture/c4/backend/architecture.md#9-open-items). The behaviour for senders is in the [README](../../README.md#duplicates).

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| SHA-256 of `patientId`, `type`, `ts` and `data` as the document `_id` (chosen) | MongoDB refuses a second copy, even for simultaneous sends. No extra index. A retry gets the same `id` | Two events identical in everything become one (see Consequences). A hash is not ordered in time |
| Check if the event exists, then insert | Simple to read | Two simultaneous sends can both pass the check and both insert |
| A separate unique index on a hash field | The `_id` stays an ObjectId | An extra index to keep, and nothing gained over using the hash as `_id` |
| An identifier supplied by the sender | The sender decides what is the same event | The contract has none. Senders would have to change |
| Hash without `ts`, or with `ts` cut to milliseconds | Fewer different events | Distinct events would be merged and one would be lost |
| Answer `409` for a repeat | Tells the sender it is a repeat | The sender sees a failure and retries more |

## Decision

The document `_id` is the SHA-256 of `patientId`, `type`, `ts` and `data`. In `data`, keys are sorted at any depth and the order of arrays is kept. `ts` is normalised to the UTC instant, with all digits below the millisecond kept.

When MongoDB refuses the insert with error 11000, the repository adds 1 to `duplicates` and the sender gets `202` with the same `id`. That update is awaited, so it is confirmed only after the journal. This makes the first insert durable too, even if its own answer was lost.

## Consequences

- Two distinct events that are identical in everything, including the full `ts`, become one. The repeat shows in `duplicates`.
- A resend with a changed `ts` is a new event. There is no way to tell.
- Changing the identity rule later will not recognise events stored before the change.
- Documents stored before this change have an ObjectId as `_id`.
- The `id` is derived from clinical data. It does not reveal the content, but someone who can guess the content can confirm the guess by comparing hashes.
- JSON numbers beyond the safe precision of JavaScript are rounded when the body is parsed. Checked: `12345678901234567890` is stored as `12345678901234567000`. Two such numbers can become the same one, and so can two events that differ only in them. This is one more exception to "stored as sent", in addition to the two listed in [ADR 0007](0007-refuse-input-instead-of-changing-it.md).
- A hash is not ordered in time, unlike an ObjectId. Inserts land at random places in the `_id` index. The cost was not measured.
- This answers the open item of [ADR 0004](0004-acknowledge-events-after-durable-write.md), whether a retried event can be recognised: the retry after a `503` no longer creates a second document.

Evidence, all against a real MongoDB in Docker:

- 50 simultaneous sends gave 50 `202`, one `id`, one document and `duplicates: 49`. This is automated (`npm run test:e2e`, see [ADR 0011](0011-test-duplicates-against-a-real-mongodb.md)).
- By hand: with MongoDB frozen, a send got `503` in 1.0 s. The event was stored after MongoDB was unfrozen, and two resends left one document with `duplicates: 2`.
- Not covered by any check: the path where the `duplicates` update itself fails and should lead to `503`.

## Open Items

- Whether a failure of the `duplicates` update leads to `503` as intended. It is not tested yet; it needs a way to make that update fail against a real MongoDB.
