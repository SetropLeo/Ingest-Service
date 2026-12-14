# 0010 — Retry with growing waits, then hold the patient of a failed event

> Status: Accepted · Date: 2026-12-13

## Context

The external system can fail. An event that always fails must not be tried forever, and what happens to the later events of its patient is a clinical question: applying them without the earlier one can give a wrong state.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Mark it `failed` and hold the patient until someone retries (chosen) | No silently wrong clinical state | One event stops its patient until a person acts |
| Skip to the next event | The patient goes on | The external system gets a later event without the earlier one, unnoticed |
| A dead-letter collection | Keeps `events` clean | A second write that can be lost, and the later events still need a rule |

| For the retries | For | Against |
|---|---|---|
| Reuse the lease: stay `processing`, expire when the retry is due (chosen) | One mechanism for crashes and failures; order holds | A due retry waits for the next take |
| A `retrying` status | Clearer to read | A second status that also holds the patient |
| Jitter | Spreads retries | Worker slots already bound them |

## Decision

The wait starts at `RETRY_DELAY_MS` (5 s) and doubles up to 5 minutes, for `MAX_ATTEMPTS` (10) attempts, about 20 minutes. Every take counts, crashes included. After the last one the event is `failed`, the unique index keeps its patient held, and only the error name is kept. `POST /events/:id/retry` puts it back as `pending`.

## Consequences

- An outage longer than about 20 minutes leaves each affected patient held, needing one retry each.
- If scheduling the retry fails, the event is taken again when its lease expires.
- The retry route has no authentication: whoever reaches the service can use it.
- No route lists failed events: their `id` comes from the logs or the database.

Measured on an earlier version that could simulate failures, shortened waits: 400 events of 40 patients with 30% of calls failing were all processed in 17 s, at most 6 attempts, no order violation. The full schedule with the default waits was not run.
