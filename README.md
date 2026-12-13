# Ingest Service

Data ingestion service built with NestJS and MongoDB.

## Prerequisites

- Docker with Docker Compose, to run in a container.
- Node.js 24 and npm, to run without Docker.

## Run with Docker

```bash
docker compose up --build
```

This starts MongoDB and the API. The API waits for MongoDB to be healthy, then listens on `http://localhost:3000`. Add `--wait` to make the command return only once both containers are healthy.

Stop it with `docker compose down`. Add `-v` to also delete the MongoDB data volume.

## Run without Docker

Start only MongoDB, which is published on `127.0.0.1:27017`:

```bash
docker compose up -d mongo
```

Then run the API on your machine:

```bash
cp .env.example .env
npm ci
npm run start:dev
```

## See it hold up

```bash
npm ci
npm run demo
```

One command, about 3 minutes plus the first image build, needs Docker and Node.js 24. It starts its own environment, in a Compose project called `ingest-demo` (`docker-compose.demo.yml`): MongoDB and **two** instances of the API, on ports 3101, 3102 and 27117, so it does not touch the normal environment. The external system takes the real 5 seconds per event. Then it:

1. Sends 1,000 unique events per minute for 2 minutes, from 200 patients. Each patient sends its events in small bursts, so the events of one patient wait for each other and the two instances compete for them.
2. Sends about 10% of the events again: some at the same moment, some later, some written another way (other key order and time zone).
3. Sends the events of a patient out of order, inside the ordering window, and 10 of them very late, long after newer events of their patient.
4. Kills one instance with `SIGKILL` in the middle of the load, while it runs events, and starts it again 10 seconds later. The sender behaves like a real one: it spreads the requests over both instances, has a timeout, and resends what got no `202` to the other instance.
5. Waits for the queue to empty and compares the database with what the sender knows. Each check prints what was expected and what was seen. Any failure makes the command exit with code 1.

It prints a line every 5 seconds while it runs, and removes the containers, the volume, the network and the image at the end, also when a check fails, when something throws and when you press Ctrl+C. The events are generated from a seed, so a run can be repeated.

Output of a run:

```text
Checks
  Check                                       Expected      Observed  Result
  Sends the sender gave up on                 0             0     PASS
  Events answered with different ids          0             0     PASS
  Events stored, one document each            2000          2000  PASS
  Events processed                            2000          2000  PASS
  Events failed                               0             0     PASS
  Duplicates absorbed                         at least 236  236   PASS
  Two events of one patient at the same time  0             0     PASS
  Out of order without the flag               0             0     PASS
  Flagged out of order without reason         0             0     PASS
  Very late events flagged                    10            10    PASS
  Events recovered after the crash            more than 0   40    PASS

Numbers
  Unique events accepted     2000 in 120 s (1000 per minute)
  Requests sent              2236 (96 without a 202, resent)
  Response time p95 / max    4 ms / 63 ms
  Largest backlog            435 events waiting or running
  Everything processed after 147 s

All checks passed.
```

"Duplicates absorbed" is a lower bound: a request that got no answer may also have been stored and counted. The overlap check compares `startedAt` and `processedAt` of consecutive events of a patient. To show that the checks can fail, the demo was also run against a build with the unique index made non-unique (139 overlaps) and against one that never flags `outOfOrder` (10 unflagged events, 0 of 10 late events flagged). Both failed as they should.

Options, on the command line or as `DEMO_*` variables: `--minutes` (2), `--rate` events per minute (1000), `--patients` (200), `--seed` (42) and `--keep`, which leaves the environment running to look at it (remove it with `docker compose -f docker-compose.demo.yml down --volumes`).

## Events

`POST /events` accepts one event and answers `202` only after it is written to disk in MongoDB. `POST /v1/events` is the same route with the version in the URL.

```bash
curl -i -X POST http://localhost:3000/events \
  -H 'Content-Type: application/json' \
  -d '{"patientId":"p1","type":"heart-rate","data":{"bpm":72},"ts":"2026-12-12T10:00:00Z"}'
```

```text
HTTP/1.1 202 Accepted
{"id":"9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"}
```

| Field | Rule |
|---|---|
| `patientId` | Non-empty string |
| `type` | Non-empty string |
| `data` | JSON object, stored as sent, including keys that contain `$` or `.`, except that keys named `__proto__` or `constructor` are removed by NestJS. `{}` is valid; an array or `null` is not |
| `ts` | RFC 3339 date and time with a time zone, e.g. `2026-12-12T10:00:00Z` or `2026-12-12T07:00:00-03:00`. Dates that do not exist, such as 30 February, are refused. MongoDB keeps milliseconds, so finer precision is truncated |

Any other field is refused.

| Response | When |
|---|---|
| `202` with `{"id":"..."}` | The event is stored, or was already stored. The `id` identifies the event by its content (see Duplicates) |
| `400` | A field is missing, invalid or unknown. The body names the fields and never repeats the values sent. Malformed JSON also gets `400`, and that message may quote a fragment of the body |
| `413` | The body is larger than 100 kB, the Express default |
| `503` | MongoDB is stopped or does not answer. The API answers within a few seconds so the sender can retry. The event may still have been stored if the failure happened while the write was being confirmed |

### Processing

Every accepted event is then processed in the background. The `events` collection is also the queue, so accepting an event is one write and nothing else has to run.

```text
pending ──► processing ──► processed
 (stored)   (a worker took it)  (answer saved)
               │
               └─ after the last failed attempt ──► failed
```

| Field | Meaning |
|---|---|
| `status` | `pending` when stored, `processing` once a worker took it, `processed` when the answer is saved, `failed` when every attempt failed. A repeated send never changes it |
| `startedAt` | When a worker took the event. After a recovery, when it was taken the last time |
| `attempts` | Times a worker took the event, including attempts that failed and workers that died. Back to `0` by a retry |
| `leaseExpiresAt` | Until when the worker that took the event owns it |
| `leaseToken` | Unique code of that ownership. Only the worker that holds it can record the result |
| `lastError` | Name of the error of the last failed attempt, never its message. Cleared by a retry |
| `failedAt` | When the event was marked `failed` |
| `processedAt` | When the processing finished |
| `outcome` | What the external system answered |
| `outOfOrder` | Saved with the outcome: `true` when a newer event (larger `ts`) of the same patient had already been processed, `false` otherwise. Events not yet processed do not have it |

A worker takes an event with one atomic MongoDB update that finds it still `pending` and marks it `processing`, so two workers, even in different instances, never take the same event. The application creates its indexes at startup and waits for them before the worker starts. If one cannot be created, the application does not start.

Indexes of the `events` collection, all created by the application:

| Name | Keys | Used for |
|---|---|---|
| `one_busy_event_per_patient` | `patientId`, unique, only where `status` is `processing` or `failed` | One event at a time per patient, and a failed event holds its patient |
| `patient_status_ts_id` | `patientId`, `status`, `ts`, `_id` | The earliest pending event of a patient, and the latest processed one |
| `pending_by_patient_and_arrival` | `patientId`, `receivedAt`, only where `status` is `pending` | Listing the patients that have waited long enough |
| `processing_by_lease_expiry` | `leaseExpiresAt`, only where `status` is `processing` | Finding events whose worker died, or whose retry is due |
| `pending_by_arrival` | `receivedAt`, only where `status` is `pending` | The statistics: counting the pending events and finding the oldest |

Indexes of earlier versions, `status_1_ts_1` and `one_processing_event_per_patient`, are no longer used and are not dropped by the application. To remove them from an existing database, run `db.events.dropIndex('status_1_ts_1')` and `db.events.dropIndex('one_processing_event_per_patient')`, or `docker compose down -v` to clear local data. A database that already has two events of one patient in `processing` cannot get the unique index, and the application does not start.

The worker keeps up to `WORKER_CONCURRENCY` events running at once and takes the next one as soon as a slot is free, without waiting for the others. With nothing pending it waits `WORKER_POLL_INTERVAL_MS` before looking again. The external system is simulated: it waits `EXTERNAL_SYSTEM_DELAY_MS` (5 s) and answers `{"result":"ok"}`. With `EXTERNAL_SYSTEM_FAILURE_RATE` above `0` (a number from `0` to `1`), that share of the calls fails after the delay, to provoke failures. Each call carries the id of the event.

With 5 s per event, 200 at once is a capacity of `200 * 60 / 5 = 2400` events per minute, against the 1000 per minute expected. The 5 s is waiting, not computing, so one Node process holds 200 of them easily. To run more, raise `WORKER_CONCURRENCY` or start more instances.

Logs name the event `id` and the name and code of an error, never `patientId`, `data` or an error message.

Why the queue is in MongoDB and not in a broker: a broker needs a second write per event, which can be lost or doubled if the process stops between the two, and one more service to run. The cost is that workers ask MongoDB at intervals. At this volume that is far below what MongoDB handles. With a much higher volume, a broker partitioned by `patientId` would pay off.

#### Order per patient

The events of one patient are processed one at a time, in the order of `ts` (ties are broken by the event `id`). Different patients run in parallel.

- One at a time: the unique index above lets MongoDB refuse a second event of the same patient in `processing` or `failed` (duplicate key error 11000). A worker treats that error as "patient busy" and moves on to another patient. No lock lives in memory, so it holds across instances.
- In order: a worker lists patients that are free and have a pending event that arrived at least `ORDERING_WINDOW_MS` ago, then takes the earliest pending event (`ts`, then `id`) of one of them. It takes the earliest even if that one has not waited the full window, as long as another event of the patient has. A later event never goes first because only it finished waiting. One search lists up to 100 patients, which are used one by one before searching again, and each take checks again in the database. Taking is therefore fast with a very large backlog: with 50,000 pending events of one patient, measured at about 400 takes per second per instance.
- Late events: an event waits `ORDERING_WINDOW_MS` (default 2 seconds) after it is received before it can start. An event that arrives later than its predecessors by less than the window is put in order. An event that arrives after a newer one of the same patient was processed is still processed, right away, and saved with `outOfOrder: true`. The flag is computed when the event finishes and saved in the same write as the outcome, so it cannot be lost between two writes.

Limits of this ordering:

- Cost of 5 seconds per event and one event at a time per patient: at most 12 events per minute per patient. A sender that sends more builds a delay for that patient, and more instances do not help. Grouping the events of a patient in one call would be the way out.
- Every event waits at least `ORDERING_WINDOW_MS` before it starts.
- A late event is flagged but does not correct what was already processed.
- Listing the ready patients reads one index entry per patient with pending events, not per event. With 3,000 such patients it took about 6 ms; with many more it takes proportionally longer, and an operation is cut at 1 second.

#### Crashes and shutdown

A worker owns an event through a lease: taking it writes `leaseExpiresAt` (now plus `LEASE_DURATION_MS`), a new `leaseToken` and one more `attempts`. The lease is fixed, not renewed, and uses the clock of each machine.

| What happens | What the service does |
|---|---|
| A worker dies (`SIGKILL`, out of memory, power loss) | Its events stay in `processing`, so the patient stays busy and no later event of the patient goes first. When the lease expires, any worker takes the event over in one atomic update that replaces the token. Expired leases are tried before pending events. After a hard kill, the affected patients wait up to `LEASE_DURATION_MS` (30 s) |
| A worker comes back after its lease was taken over | Its result is refused: the update matches the event only with its own token. The warning log names the event id. The event is not changed |
| Two workers try to take over the same event | One update wins. The other gets nothing |
| The external call fails or takes longer than `EXTERNAL_SYSTEM_TIMEOUT_MS` (15 s, cancelled with an abort signal) | The event is retried later, see Failures and retries |
| `SIGTERM` (deploy, `docker compose stop`) | The worker stops taking events and waits up to 10 s for the running ones to record their results, before the database connection closes. Events still running after 10 s are left to their lease. Compose gives the container 15 s (`stop_grace_period`) |
| The process dies inside the container | `restart: unless-stopped` starts the container again. It does not restart a container stopped by hand, including `docker kill` and `docker compose stop` |

What is guaranteed: the external call happens at least once, and the result is recorded once. If a worker dies after the call and before recording, the call is repeated by the next worker. Every call carries the event `id`, so a real external system can ignore the repeat. A lease is always longer than the call timeout, and the application does not start otherwise.

Current limitations:

- A patient whose worker died waits up to 30 s. A shorter lease makes it more likely to take an event from a worker that is only slow.
- Data stored by an earlier version has no `status`, or no lease while `processing`, so it is never processed or recovered. To clear local data, run `docker compose down -v`.

#### Failures and retries

When the call to the external system fails, times out, or its answer cannot be recorded, the event stays `processing`, so its patient stays busy and the order holds. The worker saves the error name in `lastError` and sets the lease to expire when the next attempt is due, then frees its slot. The same recovery that handles dead workers takes the event again then. There is no second mechanism.

The wait is `RETRY_DELAY_MS` (5 s), doubled at each attempt, up to 5 minutes: 5 s, 10 s, 20 s, 40 s, 80 s, 160 s, then 300 s. After `MAX_ATTEMPTS` (10) attempts, about 20 minutes in all, the event becomes `failed`, with `failedAt`, and an error is logged with its id. There is no random jitter, because the worker slots already limit how many retries run together.

A `failed` event holds its patient: the unique index covers `failed` as well, so the later events of that patient stay `pending` until someone acts. This is on purpose. The result for a patient depends on the sequence, and skipping an event would leave a wrong state without anyone noticing, while a stopped patient is visible. Other patients are not affected.

Two routes are for the people who run the service. They exist only under `/v1`.

`GET /v1/events/stats` counts the events and gives the age of the oldest pending one, in seconds (`null` when none is pending). If that age only grows, the service is not keeping up. The answer has no patient data.

```bash
curl http://localhost:3000/v1/events/stats
```

```text
{"pending":12,"processing":3,"failed":1,"oldestPendingAgeSeconds":4}
```

`processed` events are not counted, because there are more every day and counting them would take longer than the 1 s the database operations are allowed. Each count reads one small partial index. Counting `pending` takes about 100 ms per 160,000 pending events, so a backlog of more than about a million would break the route.

`POST /v1/events/:id/retry` puts a `failed` event back to `pending` in one atomic update, with `attempts` back to `0` and the error cleared. The patient is free again and its earliest pending event goes first.

```bash
curl -i -X POST http://localhost:3000/v1/events/9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08/retry
```

| Response | When |
|---|---|
| `202` with `{"id":"..."}` | The event was `failed` and is `pending` again |
| `404` | There is no event with that id |
| `409` | The event is not `failed` |

Limits:

- A crash counts as an attempt, so an event that kills the process every time ends `failed` instead of killing it forever. An event taken again with more attempts than `MAX_ATTEMPTS` is marked `failed` without calling the external system.
- An outage of the external system longer than about 20 minutes makes the current event of every patient that tried during it `failed`. A failed event holds its patient, so the later events stay `pending`. Each blocked patient needs one `retry`, and then its next events run by themselves.
- The routes have no authentication. Anyone who can reach the service can call them.
- If the write that schedules a retry fails, the event keeps its lease and is taken again when it expires, up to `LEASE_DURATION_MS` later.

### Duplicates

Senders resend events that time out, sometimes at the same moment, and an event has no identifier of its own. The service derives one from the content: the SHA-256 of `patientId`, `type`, `ts` and `data`. It is the `id` and the `_id` of the document, so MongoDB refuses a second copy, even when the sends are simultaneous. The same event sent any number of times is one document, and every send gets `202` with the same `id`. The document counts the repeats in `duplicates` (0 for an event sent once), and `receivedAt` stays that of the first arrival.

Two sends are the same event when they differ only in:

- the order of the keys in `data`, at any depth. The order of an array is part of the event.
- the time zone of `ts`, for example `10:00:00Z` and `07:00:00-03:00`, or trailing zeros, such as `.1Z` and `.100Z`.

Digits of `ts` below the millisecond count, although MongoDB keeps only milliseconds: `.1231Z` and `.1239Z` are two events.

Accepted downsides:

- Two distinct events that are identical in everything, including `ts`, become one. The repeat shows in `duplicates`.
- A resend with a changed `ts` is a new event. There is no way to tell.
- Documents stored before this change have an `ObjectId` as `_id`, not this hash. To clear local data, run `docker compose down -v`.

## Health checks

| Route | Answers | Used for |
|---|---|---|
| `GET /v1/livez` | `200` with `{"status":"ok"}` while the process runs. It checks no dependency | Telling whether the process is alive. Restarting the API does not fix a database that is down, so it ignores MongoDB |
| `GET /v1/healthz` | `200` when MongoDB is reachable, `503` when it is not. The body lists the MongoDB check and never includes the connection string | Telling whether the API can do its work. Docker Compose uses it as the health check of the `api` service |

```bash
curl -i http://localhost:3000/v1/livez
curl -i http://localhost:3000/v1/healthz
```

## Tests

```bash
npm test
```

`npm test` uses mocks and needs neither Docker nor a database. It covers:

| Subject | What the tests check |
|---|---|
| Routes | `GET /v1/livez` answers `200` even when MongoDB is down, without calling the check. `GET /v1/healthz` answers `200` and `503`. `POST /events` and `POST /v1/events` answer `202`, give a `400` for each invalid input and `503` when storing fails, and log that failure without clinical data |
| Identity and environment | How the identity of an event is derived, and the validation of the environment |
| External system | The simulated system: it answers after the delay and is cancelled by its signal |
| Worker | The concurrency limit, waiting for the running events at shutdown up to a limit, taking the next event without waiting, surviving a database error or a failing event, stopping at shutdown |
| Leases and timeout | A recovered event is tried first, a result is refused after a lost lease, the call timeout is told from other failures |
| Failures | The wait between attempts (doubling, capped at 5 minutes), the choice between a retry and `failed`, an event taken too many times after crashes, the error name saved without its message, and the simulated failure rate |
| Operations routes | `GET /v1/events/stats` and `POST /v1/events/:id/retry` answer `200`, `202`, `404` and `409`, only under `/v1` and without patient data |
| Ordering | The next patient is chosen from a list used one by one, with a check at every take, moving on when a patient is busy. A take handles a busy patient. When an event counts as out of order |

```bash
docker compose up -d mongo
npm run test:e2e
```

These tests run the application against a real MongoDB, in a database of their own that is created for the run and dropped at the end, never `ingest`. They read the address from `E2E_MONGODB_URL` (default `mongodb://127.0.0.1:27017`) and fail with an error if it is not reachable.

| Subject | What the tests check |
|---|---|
| Duplicate events | 50 simultaneous sends, other notation of the same event, and events that differ |
| Processing, with a fake external system | The indexes exist once the application is up. An event goes from `pending` to `processed` with `outcome`, `startedAt` and `processedAt`. `POST` answers fast while every slot is busy. Two instances on one database call the external system once per event |
| Ordering, with a small `ORDERING_WINDOW_MS` | Shuffled events of one patient are processed in `ts` order. Three instances never run two events of a patient together. Different patients run together while one has a backlog. A late event is processed and flagged. A tie of `ts` is broken by the id. The earliest event goes first even when only a newer one finished waiting |
| Recovery | An abandoned event is processed with `attempts: 2`. A valid lease is not taken. A worker that lost its lease cannot record its result. Two instances racing for an abandoned event call the system once. A later event does not pass an abandoned one. Closing the application leaves no event in `processing` |
| Failures, with a small `RETRY_DELAY_MS` and `MAX_ATTEMPTS` | A temporary failure ends `processed` after a retry. A permanent one ends `failed` with only the error name, the next events of that patient wait and another patient goes on. `retry` puts it back and the queue of the patient runs in order. `404` and `409`. An event taken too many times after crashes is failed without a call. The unique index refuses a `processing` event next to a `failed` one |

## Configuration

The application reads these variables from the environment and from a `.env` file. `.env.example` has values that work against the MongoDB started above.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `PORT` | No | `3000` | HTTP port of the API |
| `MONGODB_URI` | Yes | none | MongoDB connection string. The application does not start without it |
| `WORKER_CONCURRENCY` | No | `200` | Events processed at the same time, per instance |
| `WORKER_POLL_INTERVAL_MS` | No | `500` | Wait before looking again when no event is pending |
| `EXTERNAL_SYSTEM_DELAY_MS` | No | `5000` | Duration of the simulated call to the external system |
| `RETRY_DELAY_MS` | No | `5000` | Wait before the second attempt of a failed event. It doubles at each attempt, up to 5 minutes |
| `MAX_ATTEMPTS` | No | `10` | Attempts before an event is `failed`. Each time a worker takes it counts, crashes included |
| `EXTERNAL_SYSTEM_FAILURE_RATE` | No | `0` | Share of the simulated calls that fail, from `0` to `1`, to provoke failures |
| `ORDERING_WINDOW_MS` | No | `2000` | Time an event waits after it is received, so one that arrives late can still be put in order. `0` or more |
| `LEASE_DURATION_MS` | No | `30000` | How long a worker owns an event it took. Must be longer than `EXTERNAL_SYSTEM_TIMEOUT_MS` |
| `EXTERNAL_SYSTEM_TIMEOUT_MS` | No | `15000` | Longest wait for the external system before the call is cancelled |

All variables are validated at startup. A `LEASE_DURATION_MS` that is not longer than `EXTERNAL_SYSTEM_TIMEOUT_MS` is also refused, with a message naming both. A missing or invalid one stops the application with a message that names the variable and never prints its value.

## Scripts

| Command | Purpose |
|---|---|
| `npm run build` | Compile to `dist/` |
| `npm run start:dev` | Start in watch mode |
| `npm run start:prod` | Run the compiled build |
| `npm test` | Run the tests, without Docker |
| `npm run test:e2e` | Run the tests that need a real MongoDB |
| `npm run demo` | Run the demonstration above |
| `npm run typecheck` | Check the types of `src/` and `scripts/` without building |
| `npm run lint` | Lint `src/` and `scripts/` with oxlint. It also fails when a module imports another module, when `infrastructure/` imports a module, or when `ingestion`, `processing` or `storage` imports a sibling folder other than `storage` |
| `npm run format` | Format `src/` and `scripts/` with Prettier |
