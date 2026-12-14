# 0009 — Call the external system at least once and record the outcome once

> Status: Accepted · Date: 2026-12-13

## Context

A process can be killed at any moment. The external call cannot be part of a database write, so a crash between the call and the recording is always possible. Abandoned events must be finished without breaking the order of the patient.

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| A fixed lease with a unique token, taken over after it expires (chosen) | Simple, works across instances, only the current owner records | A patient waits up to the lease after a kill, and machine clocks must roughly agree |
| Lease renewed by heartbeat | Short lease, faster recovery | A renewal loop that can itself stall, and more writes |
| Time of the MongoDB server | One clock | More complex updates |
| Recover every `processing` event at startup | Fast after a restart | Steals events from a live instance |
| MongoDB transactions | Atomic writes | The call cannot join one, and the database is standalone |

## Decision

Taking an event writes a lease of `LEASE_DURATION_MS` (30 s), a new random token and one more attempt. Expired leases are taken over before pending events; the status stays `processing`, so the patient stays busy. A result is recorded only with the current token. The call is cancelled after `EXTERNAL_SYSTEM_TIMEOUT_MS` (15 s), and the lease must be longer than that or the application does not start. Shutdown waits up to 10 s for running events. Every call carries the event `id`.

## Consequences

- A call may repeat, so the external system must ignore a repeated `id`.
- A process paused for longer than its lease has its result refused, but its call already happened.
- Machine clocks must agree within a few seconds.
- Compose gives `api` 15 s to stop and restarts a process that died, not a container stopped or killed by hand.

Measured on an earlier version (before retries), real 5 s delay, one machine: after `docker kill` with 137 to 140 events running, all 160 sent were processed, 140 with `attempts: 2`, and the last affected patient was free 35.3 s later; `docker compose stop` took 5.2 s and left none in `processing`. Out-of-memory kills and a host reboot were not tested.
