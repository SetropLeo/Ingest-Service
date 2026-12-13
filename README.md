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
```

| Field | Meaning |
|---|---|
| `status` | `pending` when stored, `processing` once a worker took it, `processed` when the answer is saved. A repeated send never changes it |
| `startedAt` | When a worker took the event. After a recovery, when it was taken the last time |
| `attempts` | Times a worker took the event. `2` or more means an earlier worker did not finish |
| `leaseExpiresAt` | Until when the worker that took the event owns it |
| `leaseToken` | Unique code of that ownership. Only the worker that holds it can record the result |
| `processedAt` | When the processing finished |
| `outcome` | What the external system answered |
| `outOfOrder` | Saved with the outcome: `true` when a newer event (larger `ts`) of the same patient had already been processed, `false` otherwise. Events not yet processed do not have it |

A worker takes an event with one atomic MongoDB update that finds it still `pending` and marks it `processing`, so two workers, even in different instances, never take the same event. The application creates its indexes at startup and waits for them before the worker starts. If one cannot be created, the application does not start.

Indexes of the `events` collection, all created by the application:

| Name | Keys | Used for |
|---|---|---|
| `one_processing_event_per_patient` | `patientId`, unique, only where `status` is `processing` | One event at a time per patient |
| `patient_status_ts_id` | `patientId`, `status`, `ts`, `_id` | The earliest pending event of a patient, and the latest processed one |
| `pending_by_patient_and_arrival` | `patientId`, `receivedAt`, only where `status` is `pending` | Listing the patients that have waited long enough |
| `processing_by_lease_expiry` | `leaseExpiresAt`, only where `status` is `processing` | Finding events whose worker died |

An index of an earlier version, `status_1_ts_1`, is no longer used and is not dropped by the application. To remove it from an existing database, run `db.events.dropIndex('status_1_ts_1')`, or `docker compose down -v` to clear local data. A database that already has two events of one patient in `processing` cannot get the unique index, and the application does not start.

The worker keeps up to `WORKER_CONCURRENCY` events running at once and takes the next one as soon as a slot is free, without waiting for the others. With nothing pending it waits `WORKER_POLL_INTERVAL_MS` before looking again. The external system is simulated: it waits `EXTERNAL_SYSTEM_DELAY_MS` (5 s) and answers `{"result":"ok"}`. Each call carries the id of the event.

With 5 s per event, 200 at once is a capacity of `200 * 60 / 5 = 2400` events per minute, against the 1000 per minute expected. The 5 s is waiting, not computing, so one Node process holds 200 of them easily. To run more, raise `WORKER_CONCURRENCY` or start more instances.

Logs name the event `id` and the name and code of an error, never `patientId`, `data` or an error message.

Why the queue is in MongoDB and not in a broker: a broker needs a second write per event, which can be lost or doubled if the process stops between the two, and one more service to run. The cost is that workers ask MongoDB at intervals. At this volume that is far below what MongoDB handles. With a much higher volume, a broker partitioned by `patientId` would pay off.

#### Order per patient

The events of one patient are processed one at a time, in the order of `ts` (ties are broken by the event `id`). Different patients run in parallel.

- One at a time: the unique index above lets MongoDB refuse a second event of the same patient in `processing` (duplicate key error 11000). A worker treats that error as "patient busy" and moves on to another patient. No lock lives in memory, so it holds across instances.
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
| The external call fails or takes longer than `EXTERNAL_SYSTEM_TIMEOUT_MS` (15 s, cancelled with an abort signal) | There is no retry yet: the event stays in `processing`, and is taken again when its lease expires, with no limit on attempts and no `failed` status |
| `SIGTERM` (deploy, `docker compose stop`) | The worker stops taking events and waits up to 10 s for the running ones to record their results, before the database connection closes. Events still running after 10 s are left to their lease. Compose gives the container 15 s (`stop_grace_period`) |
| The process dies inside the container | `restart: unless-stopped` starts the container again. It does not restart a container stopped by hand, including `docker kill` and `docker compose stop` |

What is guaranteed: the external call happens at least once, and the result is recorded once. If a worker dies after the call and before recording, the call is repeated by the next worker. Every call carries the event `id`, so a real external system can ignore the repeat. A lease is always longer than the call timeout, and the application does not start otherwise.

Current limitations:

- A failed call to the external system is not retried on purpose and there is no `failed` status. It waits for its lease, up to 30 s, and runs again.
- A patient whose worker died waits up to 30 s. A shorter lease makes it more likely to take an event from a worker that is only slow.
- Data stored by an earlier version has no `status`, or no lease while `processing`, so it is never processed or recovered. To clear local data, run `docker compose down -v`.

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

## Configuration

The application reads these variables from the environment and from a `.env` file. `.env.example` has values that work against the MongoDB started above.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `PORT` | No | `3000` | HTTP port of the API |
| `MONGODB_URI` | Yes | none | MongoDB connection string. The application does not start without it |
| `WORKER_CONCURRENCY` | No | `200` | Events processed at the same time, per instance |
| `WORKER_POLL_INTERVAL_MS` | No | `500` | Wait before looking again when no event is pending |
| `EXTERNAL_SYSTEM_DELAY_MS` | No | `5000` | Duration of the simulated call to the external system |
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
| `npm run lint` | Lint `src/` with oxlint. It also fails when a module imports another module, when `infrastructure/` imports a module, or when `ingestion`, `processing` or `storage` imports a sibling folder other than `storage` |
| `npm run format` | Format `src/` with Prettier |
