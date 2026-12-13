# 0015 — Call the external system at least once and record the outcome once

> Status: Accepted · Date: 2026-12-13

## Context

[ADR 0013](0013-queue-in-mongodb-worker-in-the-app.md) left two limits: an event stayed in `processing` forever when the process stopped or a call failed, and shutdown did not wait for running events. The external call cannot be made atomic with a database write, so a crash between the call and the recording is always possible. The question was what to promise, and how to recover without breaking the order of [ADR 0014](0014-process-one-event-at-a-time-per-patient-in-ts-order.md).

## Alternatives Considered

| Option | For | Against |
|---|---|---|
| Fixed lease of 30 s with a unique token, taken over after it expires (chosen) | Simple, no background work in the worker. Works across instances. The token lets only the current owner record a result | A patient waits up to 30 s after a hard kill. Clocks of the machines must agree within a few seconds |
| Lease renewed by a heartbeat | Short lease, fast recovery | A renewal loop that can itself fail or stall, and more writes per event |
| Time from the MongoDB server instead of each machine | One clock for all | More complex updates for a gain that a few seconds of margin already gives. Not measured |
| Recover every `processing` event at startup | Fast after a restart | Steals events from another live instance |
| MongoDB transactions | Atomic writes | The external call cannot be part of one, and the database is standalone ([ADR 0003](0003-mongodb-standalone-without-replica-set.md)) |

## Decision

The external call happens at least once. The outcome is recorded once.

- **Lease.** Taking an event writes `leaseExpiresAt` (now plus `LEASE_DURATION_MS`, 30 s), a new `leaseToken` (a random UUID) and one more `attempts`. The lease is not renewed.
- **Recovery.** A worker first looks for an event in `processing` whose lease expired, and takes it over in one atomic update that replaces the token. This is tried before pending events. The status stays `processing`, so the patient stays busy and no later event goes first.
- **Fencing.** The result is recorded only with a filter that includes the event's current token. A worker that lost its lease is refused, and a warning with the event id is logged.
- **Timeout.** The call is cancelled after `EXTERNAL_SYSTEM_TIMEOUT_MS` (15 s). The application refuses to start unless the lease is longer than the timeout.
- **Shutdown.** `beforeApplicationShutdown` waits up to 10 s for running events, before Mongoose closes in `onApplicationShutdown`. What is still running is left to its lease.
- **Compose.** `stop_grace_period: 15s` and `restart: unless-stopped` on `api`.
- **Idempotence.** Every call carries the event `id`, so the external system can ignore a repeat.

## Evidence

Real 5 s delay, Compose, one machine:

| Test | Result |
|---|---|
| `docker kill` with 137 to 140 events running, 160 sent | All processed; 140 with `attempts: 2`; one outcome each; the last affected patient freed 35.3 s after the kill; order kept |
| `docker compose stop api` with 140 running | 5.2 s; 0 left in `processing` |
| Process killed inside the container | Restarted by Compose |
| End-to-end: the token removed from the recording filter | The fencing test fails |

Not tested: out of memory and a host reboot. `docker kill` is a manual stop and Compose does not restart it.

## Consequences

- Changes [ADR 0013](0013-queue-in-mongodb-worker-in-the-app.md) in part: its limits about stuck events and about shutdown no longer hold. The rest stands.
- After a hard kill a patient waits up to 30 s, 35.3 s measured.
- The clocks of the machines must agree within a few seconds, or a lease can look expired early or late.
- The call may be repeated, so the external system must tolerate it.
- A failed call has no backoff and no attempt limit: it is taken again when its lease expires, forever, and there is no `failed` status.
- A process paused for longer than the lease can wake up after another worker took over. The token refuses its result, but its call has already happened, so the external system sees a repeat.

## Open Items

- After how many attempts does an event get a `failed` status, and should the retry wait longer each time?
- Does a permanently failed event block the next events of its patient, or are they skipped?
- Is a clock check between machines needed before a shared environment?
