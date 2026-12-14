# 0003 — Answer `202` only after a durable write

> Status: Accepted · Date: 2026-12-12

## Context

The data is clinical and the sender decides from the answer what to do: after a success it forgets the event, after a failure it sends it again. So the service must not report success for an event it could still lose, and must fail fast when it cannot store.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Answer `202` once the write is in the on-disk journal, `503` when that cannot be confirmed (chosen) | An answered event survives a crash of the process or of MongoDB | Every accept waits for the journal |
| Answer before storing, or queue in memory | Fastest | The event is lost if the process dies |
| Write without waiting for the journal | Faster | A crash can lose the last writes, already answered |
| A broker in front of the database | Takes load off the database | One more component to run |

## Decision

`POST /events` answers `202` only after MongoDB confirmed the write (`w: majority`, `journal: true`). Otherwise it answers `503`. To fail fast, `bufferCommands` is off and `serverSelectionTimeoutMS`, `connectTimeoutMS` and `socketTimeoutMS` are 1 s each. Three limits are needed because each covers a different stage: the installed driver (7.9.1) has no working limit for a whole operation (`timeoutMS` has no effect).

## Consequences

- A `503` does not mean the event was not stored. The retry is safe because of [ADR 0006](0006-identify-an-event-by-its-content.md).
- The 1 s socket limit applies to every operation, so each query needs an index.
- No hard limit per request was added.
- MongoDB unreachable at startup stops the application after about 34 s.

Measured by hand on an earlier version that only stored events, on one machine:

| Test | Result |
|---|---|
| 20 events answered `202`, then MongoDB killed with `SIGKILL` | All 20 present after the restart |
| MongoDB stopped | `503` in about 1 s |
| MongoDB frozen | `503` in about 1 s, 3.5 s at worst |
| Limits of 3 s and 1.5 s instead of 1 s | Worst case 9.5 s (one request not back in 30 s) and 4.9 s |

Lower limits were not tried, and how long a real sender waits is unknown, so 1 s is a measured compromise.
